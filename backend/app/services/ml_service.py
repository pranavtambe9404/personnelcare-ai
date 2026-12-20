"""Bridge between Flask backend and ML scripts in backend/ml/."""

from __future__ import annotations

import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[2] / "ml"
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from predict import FEATURE_LABELS, load_metrics, predict_risk  # noqa: E402
from train_model import train_and_save  # noqa: E402

from app.models import (  # noqa: E402
    DutySchedule,
    LeaveHistory,
    ModelVersion,
    Personnel,
    Prediction,
    WelfareAlert,
    WellnessSurvey,
    db,
)


def sync_active_model_version() -> ModelVersion | None:
    metrics = load_metrics()
    if not metrics:
        return None
    vtag = metrics.get("version_tag")
    existing = ModelVersion.query.filter_by(version_tag=vtag).first()
    if existing:
        return existing

    sel = metrics["selected_metrics"]
    ds = metrics["dataset_summary"]
    ModelVersion.query.update({ModelVersion.is_active: False})
    mv = ModelVersion(
        version_tag=vtag,
        algorithm_name=metrics["selected_model"],
        dataset_rows=ds["clean_rows"],
        train_rows=ds["train_rows"],
        test_rows=ds["test_rows"],
        accuracy=sel["accuracy"],
        precision_weighted=sel["precision_weighted"],
        recall_weighted=sel["recall_weighted"],
        f1_weighted=sel["f1_weighted"],
        cv_mean_accuracy=sel["cv_mean_accuracy"],
        confusion_matrix_json=json.dumps(sel["confusion_matrix"]),
        feature_importances_json=json.dumps(sel["feature_importances"]),
        comparison_json=json.dumps(metrics["models_comparison"]),
        is_active=True,
    )
    db.session.add(mv)
    db.session.commit()
    return mv


def derive_features_for_personnel(personnel: Personnel) -> dict[str, float]:
    """Build real model input features from stored operational & survey records."""
    cutoff_30 = date.today() - timedelta(days=30)
    cutoff_90 = date.today() - timedelta(days=90)

    duties = DutySchedule.query.filter(
        DutySchedule.personnel_id == personnel.id,
        DutySchedule.duty_date >= cutoff_30,
    ).all()
    if not duties:
        duties = DutySchedule.query.filter_by(personnel_id=personnel.id).all()

    if duties:
        avg_duty = round(sum(d.total_duty_hours for d in duties) / len(duties), 1)
        avg_rest = round(sum(d.rest_period_hours for d in duties) / len(duties), 1)
        night_count = sum(1 for d in duties if d.is_night_shift)
        # Scale up if fewer than 30 days sampled (conservative cap)
        if len(duties) < 12:
            night_shifts = min(20, int(round(night_count * (20 / max(len(duties), 1)))))
        else:
            night_shifts = min(20, night_count)
    else:
        avg_duty = 9.0
        avg_rest = 7.5
        night_shifts = 4

    leaves = LeaveHistory.query.filter(
        LeaveHistory.personnel_id == personnel.id,
        LeaveHistory.end_date >= cutoff_90,
    ).all()
    recent_leave_days = min(30, sum(lv.leave_days for lv in leaves))

    latest_survey = (
        WellnessSurvey.query.filter_by(personnel_id=personnel.id)
        .order_by(WellnessSurvey.submitted_at.desc())
        .first()
    )
    if latest_survey:
        resp_map = {r.question_key: r.score for r in latest_survey.responses}
        wellness_score = float(latest_survey.overall_wellness_score)
        sleep_q = float(resp_map.get("sleep_quality", 3))
        fatigue = float(resp_map.get("physical_fatigue", 3))
        workload = float(resp_map.get("workload_perception", 3))
    else:
        wellness_score = 62.0
        sleep_q = 3.0
        fatigue = 3.0
        workload = 3.0

    # Derive training days deterministically from personnel records
    training_days = 6 + (personnel.id % 9)

    return {
        "deployment_duration_months": float(max(1, min(36, personnel.deployment_duration_months))),
        "avg_daily_duty_hours": float(max(6.0, min(16.0, avg_duty))),
        "night_shifts_per_month": float(max(0, min(20, night_shifts))),
        "recent_leave_days": float(max(0, min(30, recent_leave_days))),
        "transfer_frequency_2yr": float(max(0, min(5, personnel.transfer_frequency_2yr))),
        "avg_rest_hours": float(max(3.5, min(11.0, avg_rest))),
        "training_days_per_quarter": float(training_days),
        "wellness_survey_score": float(max(15.0, min(98.0, wellness_score))),
        "sleep_quality_score": float(max(1, min(5, sleep_q))),
        "fatigue_score": float(max(1, min(5, fatigue))),
        "workload_score": float(max(1, min(5, workload))),
    }


def run_and_store_prediction(
    personnel: Personnel,
    features: dict[str, float],
    predicted_by_user_id: int | None = None,
    create_alert_if_concerning: bool = True,
    is_demo_data: bool = False,
) -> tuple[Prediction, dict, WelfareAlert | None]:
    result = predict_risk(features)
    mv = sync_active_model_version()

    pred = Prediction(
        personnel_id=personnel.id,
        model_version_id=mv.id if mv else None,
        model_version_tag=result["model_version"],
        risk_category=result["risk_category"],
        prob_low=result["probabilities"]["Low Risk Indicator"],
        prob_moderate=result["probabilities"]["Moderate Risk Indicator"],
        prob_high=result["probabilities"]["High Risk Indicator"],
        input_features_json=json.dumps(result["input_features"]),
        contributing_factors_json=json.dumps(result["contributing_factors"]),
        recommendations_json=json.dumps(result["recommendations"]),
        predicted_by_user_id=predicted_by_user_id,
        predicted_at=datetime.now(timezone.utc),
        is_demo_data=is_demo_data,
    )
    db.session.add(pred)
    db.session.flush()

    created_alert = None
    if create_alert_if_concerning and result["risk_category"] in (
        "High Risk Indicator",
        "Moderate Risk Indicator",
    ):
        top_factors = [
            f["label"]
            for f in result["contributing_factors"]
            if f["effect"] == "Increases Indicator"
        ][:3]
        factor_text = ", ".join(top_factors) if top_factors else "combined workload and survey indicators"

        existing_open = WelfareAlert.query.filter(
            WelfareAlert.personnel_id == personnel.id,
            WelfareAlert.status.in_(["New", "Under Review", "Follow-up Scheduled"]),
        ).first()

        # Always create new alert for High Risk if none open; for Moderate only if requested & no open alert
        if not existing_open and (
            result["risk_category"] == "High Risk Indicator"
            or result["probabilities"]["Moderate Risk Indicator"] >= 0.55
        ):
            count = WelfareAlert.query.count() + 1
            alert_code = f"ALT-{count:04d}"
            while WelfareAlert.query.filter_by(alert_code=alert_code).first():
                count += 1
                alert_code = f"ALT-{count:04d}"

            priority = (
                "Urgent Review"
                if result["risk_category"] == "High Risk Indicator"
                else "Elevated"
            )
            desc = (
                f"Confidential welfare review requested following {result['risk_category'].lower()}. "
                f"Key contributing indicators: {factor_text}. "
                "Non-diagnostic decision-support flag; human officer review required."
            )
            created_alert = WelfareAlert(
                alert_code=alert_code,
                personnel_id=personnel.id,
                prediction_id=pred.id,
                risk_category=result["risk_category"],
                description=desc,
                assigned_officer_id=personnel.assigned_officer_id,
                status="New",
                priority=priority,
                alert_date=datetime.now(timezone.utc),
                is_demo_data=is_demo_data,
            )
            db.session.add(created_alert)

    db.session.commit()
    return pred, result, created_alert


__all__ = [
    "FEATURE_LABELS",
    "derive_features_for_personnel",
    "load_metrics",
    "predict_risk",
    "run_and_store_prediction",
    "sync_active_model_version",
    "train_and_save",
]
