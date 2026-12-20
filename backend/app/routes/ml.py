"""AI / Machine Learning Prediction & Evaluation blueprint."""

from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from app.models import Personnel, Prediction, User, db
from app.services.ml_service import (
    derive_features_for_personnel,
    load_metrics,
    predict_risk,
    run_and_store_prediction,
    sync_active_model_version,
    train_and_save,
)
from app.utils.security import log_activity, roles_required

ml_bp = Blueprint("ml", __name__, url_prefix="/api")


@ml_bp.get("/ml/metrics")
@roles_required("admin", "welfare_officer")
def get_ml_metrics():
    metrics = load_metrics()
    if not metrics:
        return jsonify({"error": "No trained model metrics found. Trigger training first."}), 404
    return jsonify(metrics)


@ml_bp.post("/ml/retrain")
@roles_required("admin")
def retrain_model():
    summary = train_and_save()
    sync_active_model_version()
    log_activity(
        "RETRAIN_MODEL",
        "model_version",
        summary["version_tag"],
        f"Retrained and selected {summary['selected_model']} (F1={summary['selected_metrics']['f1_weighted']:.4f})",
    )
    return jsonify(summary)


@ml_bp.get("/predictions")
@roles_required("admin", "welfare_officer")
def list_predictions():
    user: User = g.current_user
    risk = request.args.get("risk_category", "").strip()
    q = Prediction.query.join(Personnel)
    if user.role == "welfare_officer":
        q = q.filter(Personnel.assigned_officer_id == user.id)
    if risk:
        q = q.filter(Prediction.risk_category == risk)
    rows = q.order_by(Prediction.predicted_at.desc()).limit(100).all()
    return jsonify({"items": [r.to_dict() for r in rows]})


@ml_bp.get("/predictions/features/<int:personnel_id>")
@roles_required("admin", "welfare_officer")
def get_derived_features(personnel_id: int):
    user: User = g.current_user
    p = db.session.get(Personnel, personnel_id)
    if not p:
        return jsonify({"error": "Personnel record not found."}), 404
    if user.role == "welfare_officer" and p.assigned_officer_id != user.id:
        return jsonify({"error": "Access denied."}), 403
    return jsonify({"personnel": p.to_dict(), "features": derive_features_for_personnel(p)})


@ml_bp.post("/predict")
@roles_required("admin", "welfare_officer")
def run_prediction():
    """POST /api/predict — validate features, run trained model, optionally persist & raise welfare alert."""
    user: User = g.current_user
    data = request.get_json(silent=True) or {}

    personnel_id = data.get("personnel_id")
    save_to_db = bool(data.get("save_to_db", True)) and bool(personnel_id)
    create_alert = bool(data.get("create_alert", True))

    features_payload = data.get("features") if isinstance(data.get("features"), dict) else data

    personnel = None
    if personnel_id:
        personnel = db.session.get(Personnel, int(personnel_id))
        if not personnel:
            return jsonify({"error": "Referenced personnel_id not found."}), 404
        if user.role == "welfare_officer" and personnel.assigned_officer_id != user.id:
            return jsonify({"error": "Access denied for this personnel record."}), 403
        # If no manual features supplied, auto-derive from DB operational & survey records
        if "avg_daily_duty_hours" not in features_payload:
            features_payload = derive_features_for_personnel(personnel)

    try:
        if save_to_db and personnel is not None:
            pred, result, alert = run_and_store_prediction(
                personnel=personnel,
                features=features_payload,
                predicted_by_user_id=user.id,
                create_alert_if_concerning=create_alert,
                is_demo_data=False,
            )
            log_activity(
                "RUN_PREDICTION",
                "prediction",
                pred.id,
                f"Predicted {result['risk_category']} for {personnel.personnel_code}",
            )
            return jsonify(
                {
                    **result,
                    "saved": True,
                    "prediction_id": pred.id,
                    "personnel_code": personnel.personnel_code,
                    "personnel_name": personnel.full_name,
                    "predicted_at": pred.predicted_at.isoformat(),
                    "alert_created": alert.to_dict() if alert else None,
                }
            )
        else:
            result = predict_risk(features_payload)
            return jsonify({**result, "saved": False})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503
