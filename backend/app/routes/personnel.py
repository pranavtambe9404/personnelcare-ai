"""Personnel Management blueprint."""

from __future__ import annotations

from datetime import date
from flask import Blueprint, g, jsonify, request
from sqlalchemy import or_

from app.models import (
    Deployment,
    DutySchedule,
    LeaveHistory,
    Personnel,
    Prediction,
    User,
    WelfareAlert,
    WellnessSurvey,
    db,
)
from app.utils.security import log_activity, parse_iso_date, roles_required, safe_str, token_required

personnel_bp = Blueprint("personnel", __name__, url_prefix="/api/personnel")


@personnel_bp.get("")
@roles_required("admin", "welfare_officer")
def list_personnel():
    user: User = g.current_user
    search = safe_str(request.args.get("search"), 100)
    department = safe_str(request.args.get("department"), 80)
    status = safe_str(request.args.get("status"), 32)
    page = max(1, int(request.args.get("page", 1)))
    per_page = min(100, max(5, int(request.args.get("per_page", 12))))

    q = Personnel.query
    if user.role == "welfare_officer":
        q = q.filter(Personnel.assigned_officer_id == user.id)
    if search:
        like = f"%{search}%"
        q = q.filter(
            or_(
                Personnel.full_name.ilike(like),
                Personnel.personnel_code.ilike(like),
                Personnel.current_location.ilike(like),
                Personnel.designation.ilike(like),
            )
        )
    if department:
        q = q.filter(Personnel.department == department)
    if status:
        q = q.filter(Personnel.employment_status == status)

    pagination = q.order_by(Personnel.id.desc()).paginate(page=page, per_page=per_page, error_out=False)

    items = []
    include_contact = user.role == "admin"
    for p in pagination.items:
        d = p.to_dict(include_contact=include_contact)
        latest_pred = (
            Prediction.query.filter_by(personnel_id=p.id)
            .order_by(Prediction.predicted_at.desc())
            .first()
        )
        d["latest_risk_category"] = latest_pred.risk_category if latest_pred else "Not Assessed"
        d["latest_prediction_date"] = latest_pred.predicted_at.isoformat() if latest_pred else None
        latest_survey = (
            WellnessSurvey.query.filter_by(personnel_id=p.id)
            .order_by(WellnessSurvey.submitted_at.desc())
            .first()
        )
        d["latest_wellness_score"] = (
            round(float(latest_survey.overall_wellness_score), 1) if latest_survey else None
        )
        items.append(d)

    all_depts = sorted({row[0] for row in db.session.query(Personnel.department).distinct().all()})

    return jsonify(
        {
            "items": items,
            "total": pagination.total,
            "page": pagination.page,
            "pages": pagination.pages,
            "per_page": pagination.per_page,
            "departments": all_depts,
        }
    )


@personnel_bp.get("/me")
@token_required
def get_my_profile():
    user: User = g.current_user
    if not user.personnel_profile:
        return jsonify({"personnel": None, "user": user.to_dict()})
    p = user.personnel_profile
    return jsonify({"personnel": p.to_dict(include_contact=True), "user": user.to_dict()})


@personnel_bp.put("/me")
@token_required
def update_my_profile():
    user: User = g.current_user
    p = user.personnel_profile
    if not p:
        return jsonify({"error": "No personnel profile linked to this account."}), 404
    data = request.get_json(silent=True) or {}
    if "contact_phone" in data:
        p.contact_phone = safe_str(data["contact_phone"], 32)
    if "contact_email" in data:
        p.contact_email = safe_str(data["contact_email"], 120)
    db.session.commit()
    log_activity("UPDATE_SELF_PROFILE", "personnel", p.personnel_code, "Updated permitted contact details")
    return jsonify({"personnel": p.to_dict(include_contact=True)})


@personnel_bp.get("/<int:personnel_id>")
@roles_required("admin", "welfare_officer")
def get_personnel(personnel_id: int):
    user: User = g.current_user
    p = db.session.get(Personnel, personnel_id)
    if not p:
        return jsonify({"error": "Personnel record not found."}), 404
    if user.role == "welfare_officer" and p.assigned_officer_id != user.id:
        return jsonify({"error": "Access denied. This record is not assigned to you."}), 403

    deployments = (
        Deployment.query.filter_by(personnel_id=p.id).order_by(Deployment.start_date.desc()).all()
    )
    duties = (
        DutySchedule.query.filter_by(personnel_id=p.id).order_by(DutySchedule.duty_date.desc()).limit(15).all()
    )
    leaves = (
        LeaveHistory.query.filter_by(personnel_id=p.id).order_by(LeaveHistory.start_date.desc()).all()
    )
    predictions = (
        Prediction.query.filter_by(personnel_id=p.id).order_by(Prediction.predicted_at.desc()).limit(5).all()
    )
    alerts = (
        WelfareAlert.query.filter_by(personnel_id=p.id).order_by(WelfareAlert.alert_date.desc()).all()
    )
    surveys = (
        WellnessSurvey.query.filter_by(personnel_id=p.id)
        .order_by(WellnessSurvey.submitted_at.desc())
        .limit(5)
        .all()
    )

    return jsonify(
        {
            "personnel": p.to_dict(include_contact=(user.role == "admin")),
            "deployments": [d.to_dict() for d in deployments],
            "duty_schedules": [d.to_dict() for d in duties],
            "leave_history": [lv.to_dict() for lv in leaves],
            "predictions": [pr.to_dict() for pr in predictions],
            "alerts": [al.to_dict() for al in alerts],
            "surveys": [s.to_dict(include_responses=True, mask_comment=(user.role == "admin")) for s in surveys],
        }
    )


@personnel_bp.post("")
@roles_required("admin")
def create_personnel():
    data = request.get_json(silent=True) or {}
    full_name = safe_str(data.get("full_name"), 120)
    department = safe_str(data.get("department"), 80)
    designation = safe_str(data.get("designation"), 80)
    location = safe_str(data.get("current_location"), 120)

    if not full_name or not department or not designation or not location:
        return jsonify({"error": "Full name, department, designation, and location are required."}), 400

    next_num = Personnel.query.count() + 1
    code = safe_str(data.get("personnel_code"), 32) or f"PC-{1000 + next_num}"
    while Personnel.query.filter_by(personnel_code=code).first():
        next_num += 1
        code = f"PC-{1000 + next_num}"

    joining_date = parse_iso_date(data.get("joining_date")) or date.today()
    officer_id = data.get("assigned_officer_id")
    officer_id = int(officer_id) if officer_id not in (None, "", 0) else None

    p = Personnel(
        personnel_code=code,
        full_name=full_name,
        department=department,
        designation=designation,
        age_range=safe_str(data.get("age_range") or "26-35", 20),
        gender=safe_str(data.get("gender"), 24) or None,
        joining_date=joining_date,
        current_location=location,
        deployment_duration_months=max(0, int(data.get("deployment_duration_months") or 1)),
        duty_schedule_pattern=safe_str(data.get("duty_schedule_pattern") or "Rotating Day/Night", 60),
        transfer_frequency_2yr=max(0, int(data.get("transfer_frequency_2yr") or 0)),
        contact_email=safe_str(data.get("contact_email"), 120) or None,
        contact_phone=safe_str(data.get("contact_phone"), 32) or None,
        employment_status=safe_str(data.get("employment_status") or "Active", 32),
        assigned_officer_id=officer_id,
        is_demo_data=bool(data.get("is_demo_data", True)),
    )
    db.session.add(p)
    db.session.commit()
    log_activity("CREATE_PERSONNEL", "personnel", p.personnel_code, f"Added personnel record {p.full_name}")
    return jsonify({"personnel": p.to_dict(include_contact=True)}), 201


@personnel_bp.put("/<int:personnel_id>")
@roles_required("admin")
def update_personnel(personnel_id: int):
    p = db.session.get(Personnel, personnel_id)
    if not p:
        return jsonify({"error": "Personnel record not found."}), 404
    data = request.get_json(silent=True) or {}

    for field in (
        "full_name",
        "department",
        "designation",
        "age_range",
        "gender",
        "current_location",
        "duty_schedule_pattern",
        "contact_email",
        "contact_phone",
        "employment_status",
    ):
        if field in data:
            setattr(p, field, safe_str(data[field], 120) or None if field in ("gender", "contact_email", "contact_phone") else safe_str(data[field], 120))

    if "joining_date" in data:
        dt = parse_iso_date(data["joining_date"])
        if dt:
            p.joining_date = dt
    if "deployment_duration_months" in data:
        p.deployment_duration_months = max(0, int(data["deployment_duration_months"]))
    if "transfer_frequency_2yr" in data:
        p.transfer_frequency_2yr = max(0, int(data["transfer_frequency_2yr"]))
    if "assigned_officer_id" in data:
        oid = data["assigned_officer_id"]
        p.assigned_officer_id = int(oid) if oid not in (None, "", 0) else None

    db.session.commit()
    log_activity("UPDATE_PERSONNEL", "personnel", p.personnel_code, f"Updated personnel record {p.full_name}")
    return jsonify({"personnel": p.to_dict(include_contact=True)})


@personnel_bp.delete("/<int:personnel_id>")
@roles_required("admin")
def delete_or_deactivate_personnel(personnel_id: int):
    p = db.session.get(Personnel, personnel_id)
    if not p:
        return jsonify({"error": "Personnel record not found."}), 404
    mode = request.args.get("mode", "deactivate")
    if mode == "permanent":
        code = p.personnel_code
        db.session.delete(p)
        db.session.commit()
        log_activity("DELETE_PERSONNEL", "personnel", code, "Permanently removed personnel record")
        return jsonify({"message": f"Record {code} deleted."})

    p.employment_status = "Inactive"
    db.session.commit()
    log_activity("DEACTIVATE_PERSONNEL", "personnel", p.personnel_code, "Marked personnel record Inactive")
    return jsonify({"message": f"Record {p.personnel_code} deactivated.", "personnel": p.to_dict(include_contact=True)})
