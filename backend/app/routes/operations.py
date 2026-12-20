"""Deployments, Duty Schedules, and Leave History blueprint."""

from __future__ import annotations

from datetime import date
from flask import Blueprint, g, jsonify, request

from app.models import Deployment, DutySchedule, LeaveHistory, Personnel, User, db
from app.utils.security import log_activity, parse_iso_date, roles_required, safe_str

operations_bp = Blueprint("operations", __name__, url_prefix="/api")


# ---------------------------------------------------------------------------
# Deployments
# ---------------------------------------------------------------------------
@operations_bp.get("/deployments")
@roles_required("admin", "welfare_officer")
def list_deployments():
    user: User = g.current_user
    status = safe_str(request.args.get("status"), 32)
    personnel_id = request.args.get("personnel_id")

    q = Deployment.query.join(Personnel)
    if user.role == "welfare_officer":
        q = q.filter(Personnel.assigned_officer_id == user.id)
    if status:
        q = q.filter(Deployment.status == status)
    if personnel_id:
        q = q.filter(Deployment.personnel_id == int(personnel_id))

    rows = q.order_by(Deployment.start_date.desc()).all()
    return jsonify({"items": [r.to_dict() for r in rows]})


@operations_bp.post("/deployments")
@roles_required("admin")
def create_deployment():
    data = request.get_json(silent=True) or {}
    pid = data.get("personnel_id")
    p = db.session.get(Personnel, int(pid)) if pid else None
    if not p:
        return jsonify({"error": "Valid personnel_id is required."}), 400

    start_date = parse_iso_date(data.get("start_date")) or date.today()
    end_date = parse_iso_date(data.get("end_date"))
    duration = int(data.get("duration_months") or 1)
    if end_date and end_date >= start_date:
        duration = max(1, round((end_date - start_date).days / 30))

    cnt = Deployment.query.count() + 1
    code = f"DEP-{cnt:04d}"
    while Deployment.query.filter_by(deployment_code=code).first():
        cnt += 1
        code = f"DEP-{cnt:04d}"

    dep = Deployment(
        deployment_code=code,
        personnel_id=p.id,
        location_label=safe_str(data.get("location_label") or p.current_location, 120),
        deployment_type=safe_str(data.get("deployment_type") or "Field Duty", 60),
        start_date=start_date,
        end_date=end_date,
        duration_months=max(1, duration),
        status=safe_str(data.get("status") or "Active", 32),
        notes=safe_str(data.get("notes"), 500) or None,
        is_demo_data=bool(data.get("is_demo_data", True)),
    )
    if dep.status == "Active":
        p.current_location = dep.location_label
        p.deployment_duration_months = dep.duration_months
    db.session.add(dep)
    db.session.commit()
    log_activity("CREATE_DEPLOYMENT", "deployment", code, f"Assigned deployment to {p.personnel_code}")
    return jsonify({"deployment": dep.to_dict()}), 201


@operations_bp.put("/deployments/<int:dep_id>")
@roles_required("admin")
def update_deployment(dep_id: int):
    dep = db.session.get(Deployment, dep_id)
    if not dep:
        return jsonify({"error": "Deployment not found."}), 404
    data = request.get_json(silent=True) or {}
    for field in ("location_label", "deployment_type", "status", "notes"):
        if field in data:
            setattr(dep, field, safe_str(data[field], 500 if field == "notes" else 120))
    if "start_date" in data:
        dt = parse_iso_date(data["start_date"])
        if dt:
            dep.start_date = dt
    if "end_date" in data:
        dep.end_date = parse_iso_date(data["end_date"])
    if "duration_months" in data:
        dep.duration_months = max(1, int(data["duration_months"]))
    db.session.commit()
    log_activity("UPDATE_DEPLOYMENT", "deployment", dep.deployment_code, f"Updated status to {dep.status}")
    return jsonify({"deployment": dep.to_dict()})


# ---------------------------------------------------------------------------
# Duty Schedules
# ---------------------------------------------------------------------------
@operations_bp.get("/duty-schedules")
@roles_required("admin", "welfare_officer")
def list_duty_schedules():
    user: User = g.current_user
    personnel_id = request.args.get("personnel_id")
    night_only = request.args.get("night_only")

    q = DutySchedule.query.join(Personnel)
    if user.role == "welfare_officer":
        q = q.filter(Personnel.assigned_officer_id == user.id)
    if personnel_id:
        q = q.filter(DutySchedule.personnel_id == int(personnel_id))
    if night_only == "true":
        q = q.filter(DutySchedule.is_night_shift.is_(True))

    rows = q.order_by(DutySchedule.duty_date.desc()).limit(200).all()
    return jsonify({"items": [r.to_dict() for r in rows]})


@operations_bp.post("/duty-schedules")
@roles_required("admin")
def create_duty_schedule():
    data = request.get_json(silent=True) or {}
    pid = data.get("personnel_id")
    p = db.session.get(Personnel, int(pid)) if pid else None
    if not p:
        return jsonify({"error": "Valid personnel_id is required."}), 400

    duty_date = parse_iso_date(data.get("duty_date")) or date.today()
    total_hours = float(data.get("total_duty_hours") or 8.0)
    rest_hours = float(data.get("rest_period_hours") or max(2.0, 24.0 - total_hours - 4.0))

    cnt = DutySchedule.query.count() + 1
    code = f"DUT-{cnt:05d}"
    while DutySchedule.query.filter_by(schedule_code=code).first():
        cnt += 1
        code = f"DUT-{cnt:05d}"

    sched = DutySchedule(
        schedule_code=code,
        personnel_id=p.id,
        duty_date=duty_date,
        start_time=safe_str(data.get("start_time") or "08:00", 10),
        end_time=safe_str(data.get("end_time") or "16:00", 10),
        total_duty_hours=round(max(1.0, min(20.0, total_hours)), 1),
        is_night_shift=bool(data.get("is_night_shift", False)),
        rest_period_hours=round(max(1.0, min(18.0, rest_hours)), 1),
        is_demo_data=bool(data.get("is_demo_data", True)),
    )
    db.session.add(sched)
    db.session.commit()
    log_activity("CREATE_DUTY", "duty_schedule", code, f"Added duty shift for {p.personnel_code}")
    return jsonify({"duty_schedule": sched.to_dict()}), 201


# ---------------------------------------------------------------------------
# Leave History
# ---------------------------------------------------------------------------
@operations_bp.get("/leave-history")
@roles_required("admin", "welfare_officer")
def list_leave_history():
    user: User = g.current_user
    personnel_id = request.args.get("personnel_id")
    leave_type = safe_str(request.args.get("leave_type"), 50)

    q = LeaveHistory.query.join(Personnel)
    if user.role == "welfare_officer":
        q = q.filter(Personnel.assigned_officer_id == user.id)
    if personnel_id:
        q = q.filter(LeaveHistory.personnel_id == int(personnel_id))
    if leave_type:
        q = q.filter(LeaveHistory.leave_type == leave_type)

    rows = q.order_by(LeaveHistory.start_date.desc()).all()
    return jsonify({"items": [r.to_dict() for r in rows]})


@operations_bp.post("/leave-history")
@roles_required("admin")
def create_leave():
    data = request.get_json(silent=True) or {}
    pid = data.get("personnel_id")
    p = db.session.get(Personnel, int(pid)) if pid else None
    if not p:
        return jsonify({"error": "Valid personnel_id is required."}), 400

    start_date = parse_iso_date(data.get("start_date")) or date.today()
    end_date = parse_iso_date(data.get("end_date")) or start_date
    if end_date < start_date:
        return jsonify({"error": "End date cannot be earlier than start date."}), 400
    leave_days = max(1, (end_date - start_date).days + 1)

    cnt = LeaveHistory.query.count() + 1
    code = f"LVE-{cnt:04d}"
    while LeaveHistory.query.filter_by(leave_code=code).first():
        cnt += 1
        code = f"LVE-{cnt:04d}"

    lv = LeaveHistory(
        leave_code=code,
        personnel_id=p.id,
        leave_type=safe_str(data.get("leave_type") or "Earned Leave", 50),
        start_date=start_date,
        end_date=end_date,
        leave_days=leave_days,
        approval_status=safe_str(data.get("approval_status") or "Approved", 30),
        is_demo_data=bool(data.get("is_demo_data", True)),
    )
    db.session.add(lv)
    db.session.commit()
    log_activity("CREATE_LEAVE", "leave_history", code, f"Logged {leave_days} leave days for {p.personnel_code}")
    return jsonify({"leave_record": lv.to_dict()}), 201
