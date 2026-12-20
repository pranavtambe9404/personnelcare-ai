"""Welfare Alerts & Follow-Ups blueprint."""

from __future__ import annotations

from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from sqlalchemy import or_

from app.models import Personnel, User, WelfareAlert, WelfareFollowup, db
from app.utils.security import log_activity, parse_iso_date, roles_required, safe_str

alerts_bp = Blueprint("alerts", __name__, url_prefix="/api/alerts")

VALID_STATUSES = ("New", "Under Review", "Follow-up Scheduled", "Resolved")


@alerts_bp.get("")
@roles_required("admin", "welfare_officer")
def list_alerts():
    user: User = g.current_user
    status = safe_str(request.args.get("status"), 32)
    risk = safe_str(request.args.get("risk_category"), 40)
    search = safe_str(request.args.get("search"), 100)

    q = WelfareAlert.query.join(Personnel)
    if user.role == "welfare_officer":
        q = q.filter(
            or_(
                WelfareAlert.assigned_officer_id == user.id,
                Personnel.assigned_officer_id == user.id,
            )
        )
    if status:
        q = q.filter(WelfareAlert.status == status)
    if risk:
        q = q.filter(WelfareAlert.risk_category == risk)
    if search:
        like = f"%{search}%"
        q = q.filter(
            or_(
                WelfareAlert.alert_code.ilike(like),
                WelfareAlert.description.ilike(like),
                Personnel.full_name.ilike(like),
                Personnel.personnel_code.ilike(like),
            )
        )

    alerts = q.order_by(WelfareAlert.alert_date.desc()).all()
    return jsonify({"items": [a.to_dict(include_followups=True) for a in alerts]})


@alerts_bp.get("/<int:alert_id>")
@roles_required("admin", "welfare_officer")
def get_alert(alert_id: int):
    user: User = g.current_user
    alert = db.session.get(WelfareAlert, alert_id)
    if not alert:
        return jsonify({"error": "Welfare alert not found."}), 404
    if user.role == "welfare_officer" and alert.assigned_officer_id != user.id:
        if alert.personnel and alert.personnel.assigned_officer_id != user.id:
            return jsonify({"error": "Access denied."}), 403
    return jsonify({"alert": alert.to_dict(include_followups=True)})


@alerts_bp.put("/<int:alert_id>")
@roles_required("admin", "welfare_officer")
def update_alert(alert_id: int):
    user: User = g.current_user
    alert = db.session.get(WelfareAlert, alert_id)
    if not alert:
        return jsonify({"error": "Welfare alert not found."}), 404
    if user.role == "welfare_officer" and alert.assigned_officer_id != user.id:
        if alert.personnel and alert.personnel.assigned_officer_id != user.id:
            return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    if "status" in data and data["status"] in VALID_STATUSES:
        alert.status = data["status"]
        if data["status"] == "Resolved":
            alert.resolved_at = datetime.now(timezone.utc)
        else:
            alert.resolved_at = None

    if user.role == "admin" and "assigned_officer_id" in data:
        oid = data["assigned_officer_id"]
        alert.assigned_officer_id = int(oid) if oid not in (None, "", 0) else None

    if "description" in data and safe_str(data["description"]):
        alert.description = safe_str(data["description"], 800)

    db.session.commit()
    log_activity(
        "UPDATE_ALERT",
        "welfare_alert",
        alert.alert_code,
        f"Updated alert status to {alert.status}",
    )
    return jsonify({"alert": alert.to_dict(include_followups=True)})


@alerts_bp.post("/<int:alert_id>/followups")
@roles_required("admin", "welfare_officer")
def add_followup(alert_id: int):
    user: User = g.current_user
    alert = db.session.get(WelfareAlert, alert_id)
    if not alert:
        return jsonify({"error": "Welfare alert not found."}), 404
    if user.role == "welfare_officer" and alert.assigned_officer_id != user.id:
        if alert.personnel and alert.personnel.assigned_officer_id != user.id:
            return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    action_taken = safe_str(data.get("action_taken"), 160)
    notes = safe_str(data.get("follow_up_notes"), 1000)
    status_after = safe_str(data.get("status_after") or "Under Review", 32)

    if not action_taken or not notes:
        return jsonify({"error": "Action taken and follow-up notes are required."}), 400
    if status_after not in VALID_STATUSES:
        status_after = alert.status

    fu = WelfareFollowup(
        alert_id=alert.id,
        officer_id=user.id,
        action_taken=action_taken,
        follow_up_notes=notes,
        scheduled_date=parse_iso_date(data.get("scheduled_date")),
        status_after=status_after,
    )
    alert.status = status_after
    if status_after == "Resolved":
        alert.resolved_at = datetime.now(timezone.utc)
    if not alert.assigned_officer_id and user.role == "welfare_officer":
        alert.assigned_officer_id = user.id

    db.session.add(fu)
    db.session.commit()
    log_activity(
        "ADD_FOLLOWUP",
        "welfare_alert",
        alert.alert_code,
        f"Recorded follow-up action: {action_taken}",
    )
    return jsonify({"followup": fu.to_dict(), "alert": alert.to_dict(include_followups=True)}), 201


@alerts_bp.get("/followups/all")
@roles_required("admin", "welfare_officer")
def list_all_followups():
    user: User = g.current_user
    q = WelfareFollowup.query.join(WelfareAlert)
    if user.role == "welfare_officer":
        q = q.filter(
            or_(
                WelfareFollowup.officer_id == user.id,
                WelfareAlert.assigned_officer_id == user.id,
            )
        )
    items = q.order_by(WelfareFollowup.created_at.desc()).limit(100).all()
    results = []
    for fu in items:
        d = fu.to_dict()
        d["personnel_name"] = fu.alert.personnel.full_name if fu.alert and fu.alert.personnel else None
        d["personnel_code"] = fu.alert.personnel.personnel_code if fu.alert and fu.alert.personnel else None
        d["risk_category"] = fu.alert.risk_category if fu.alert else None
        results.append(d)
    return jsonify({"items": results})
