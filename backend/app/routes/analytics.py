"""Dashboards, Analytics, PDF Reports, Settings & Audit Logs blueprint."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from flask import Blueprint, current_app, g, jsonify, request, send_file

from app.models import (
    ActivityLog,
    Deployment,
    DutySchedule,
    Personnel,
    Prediction,
    User,
    WelfareAlert,
    WellnessSurvey,
    db,
)
from app.services.ml_service import load_metrics
from app.services.pdf_service import generate_welfare_pdf
from app.utils.security import log_activity, roles_required, safe_str, token_required

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api")


def _latest_prediction_map(personnel_ids: list[int]) -> dict[int, Prediction]:
    if not personnel_ids:
        return {}
    preds = (
        Prediction.query.filter(Prediction.personnel_id.in_(personnel_ids))
        .order_by(Prediction.predicted_at.asc())
        .all()
    )
    latest: dict[int, Prediction] = {}
    for pr in preds:
        latest[pr.personnel_id] = pr
    return latest


def _compute_analytics_payload(
    department: str = "",
    deployment_status: str = "",
    risk_filter: str = "",
    officer_id: int | None = None,
    days_range: int | None = None,
) -> dict:
    p_query = Personnel.query
    if officer_id:
        p_query = p_query.filter(Personnel.assigned_officer_id == officer_id)
    if department:
        p_query = p_query.filter(Personnel.department == department)
    if deployment_status:
        p_query = p_query.filter(Personnel.employment_status == deployment_status)

    personnel_list = p_query.all()
    p_ids = [p.id for p in personnel_list]
    latest_preds = _latest_prediction_map(p_ids)

    if risk_filter:
        personnel_list = [
            p
            for p in personnel_list
            if latest_preds.get(p.id) and latest_preds[p.id].risk_category == risk_filter
        ]
        p_ids = [p.id for p in personnel_list]

    # Department counts & stats
    dept_counter = Counter(p.department for p in personnel_list)
    risk_counter = Counter()
    for pid in p_ids:
        pr = latest_preds.get(pid)
        if pr:
            risk_counter[pr.risk_category] += 1
        else:
            risk_counter["Not Assessed"] += 1

    cutoff_dt = (
        datetime.now(timezone.utc) - timedelta(days=days_range)
        if days_range and days_range > 0
        else None
    )

    surveys_q = WellnessSurvey.query.filter(WellnessSurvey.personnel_id.in_(p_ids)) if p_ids else WellnessSurvey.query.filter(False)
    if cutoff_dt:
        surveys_q = surveys_q.filter(WellnessSurvey.submitted_at >= cutoff_dt)
    surveys = surveys_q.all()

    alerts_q = WelfareAlert.query.filter(WelfareAlert.personnel_id.in_(p_ids)) if p_ids else WelfareAlert.query.filter(False)
    alerts = alerts_q.all()
    alert_status_counter = Counter(a.status for a in alerts)

    duties_q = DutySchedule.query.filter(DutySchedule.personnel_id.in_(p_ids)) if p_ids else DutySchedule.query.filter(False)
    duties = duties_q.all()

    # Monthly wellness trends
    monthly_map: dict[str, list[float]] = defaultdict(list)
    for s in surveys:
        m_key = s.submitted_at.strftime("%b %Y")
        monthly_map[m_key].append(float(s.overall_wellness_score))

    ordered_months = sorted(
        monthly_map.keys(),
        key=lambda m: datetime.strptime(m, "%b %Y"),
    )
    monthly_trends = [
        {
            "month": m,
            "avg_wellness": round(sum(monthly_map[m]) / len(monthly_map[m]), 1),
            "submissions": len(monthly_map[m]),
        }
        for m in ordered_months
    ]

    # Deployment duration buckets
    dur_buckets = {"0-6 mos": 0, "7-12 mos": 0, "13-18 mos": 0, "19+ mos": 0}
    for p in personnel_list:
        m = p.deployment_duration_months
        if m <= 6:
            dur_buckets["0-6 mos"] += 1
        elif m <= 12:
            dur_buckets["7-12 mos"] += 1
        elif m <= 18:
            dur_buckets["13-18 mos"] += 1
        else:
            dur_buckets["19+ mos"] += 1

    # Duty-hour distribution buckets
    duty_buckets = {"≤8 hrs": 0, "8.1-10 hrs": 0, "10.1-12 hrs": 0, "12+ hrs": 0}
    for d in duties:
        h = d.total_duty_hours
        if h <= 8.0:
            duty_buckets["≤8 hrs"] += 1
        elif h <= 10.0:
            duty_buckets["8.1-10 hrs"] += 1
        elif h <= 12.0:
            duty_buckets["10.1-12 hrs"] += 1
        else:
            duty_buckets["12+ hrs"] += 1

    # Per-department aggregated stats
    dept_stats = []
    for dept in sorted(dept_counter.keys()):
        dp = [p for p in personnel_list if p.department == dept]
        dp_ids = {p.id for p in dp}
        dp_surveys = [s.overall_wellness_score for s in surveys if s.personnel_id in dp_ids]
        dp_duties = [d.total_duty_hours for d in duties if d.personnel_id in dp_ids]
        low_c = sum(1 for p in dp if latest_preds.get(p.id) and latest_preds[p.id].risk_category == "Low Risk Indicator")
        mod_c = sum(1 for p in dp if latest_preds.get(p.id) and latest_preds[p.id].risk_category == "Moderate Risk Indicator")
        high_c = sum(1 for p in dp if latest_preds.get(p.id) and latest_preds[p.id].risk_category == "High Risk Indicator")
        dept_stats.append(
            {
                "department": dept,
                "count": len(dp),
                "avg_wellness": round(sum(dp_surveys) / len(dp_surveys), 1) if dp_surveys else 0.0,
                "avg_duty_hours": round(sum(dp_duties) / len(dp_duties), 1) if dp_duties else 0.0,
                "low_risk": low_c,
                "moderate_risk": mod_c,
                "high_risk": high_c,
            }
        )

    avg_wellness = round(sum(s.overall_wellness_score for s in surveys) / len(surveys), 1) if surveys else 0.0
    high_count = risk_counter.get("High Risk Indicator", 0)
    mod_count = risk_counter.get("Moderate Risk Indicator", 0)
    open_alerts = sum(1 for a in alerts if a.status != "Resolved")
    resolved_alerts = alert_status_counter.get("Resolved", 0)

    # Model performance snapshot
    metrics = load_metrics()
    model_perf = None
    if metrics and "selected_metrics" in metrics:
        sel = metrics["selected_metrics"]
        model_perf = {
            "version_tag": metrics["version_tag"],
            "algorithm_name": metrics["selected_model"],
            "accuracy": sel["accuracy"],
            "precision_weighted": sel["precision_weighted"],
            "recall_weighted": sel["recall_weighted"],
            "f1_weighted": sel["f1_weighted"],
            "cv_mean_accuracy": sel["cv_mean_accuracy"],
        }

    # Dynamic key findings
    key_findings = []
    if personnel_list:
        key_findings.append(
            f"{high_count} of {len(personnel_list)} reviewed personnel show a High Risk Indicator requiring confidential welfare officer follow-up."
        )
    if dept_stats:
        lowest_dept = min(dept_stats, key=lambda d: d["avg_wellness"] if d["avg_wellness"] > 0 else 101)
        if lowest_dept["avg_wellness"] > 0:
            key_findings.append(
                f"{lowest_dept['department']} currently records the lowest average self-reported wellness index ({lowest_dept['avg_wellness']:.1f}/100)."
            )
    if duties:
        avg_h = sum(d.total_duty_hours for d in duties) / len(duties)
        night_pct = sum(1 for d in duties if d.is_night_shift) / len(duties) * 100
        key_findings.append(
            f"Average logged duty duration is {avg_h:.1f} hrs/shift with {night_pct:.0f}% night-shift allocation."
        )
    key_findings.append(
        f"Welfare follow-up progress: {resolved_alerts} alerts resolved and {open_alerts} active reviews in queue."
    )

    all_depts = sorted({row[0] for row in db.session.query(Personnel.department).distinct().all()})

    return {
        "summary": {
            "total_personnel": len(personnel_list),
            "active_personnel": sum(1 for p in personnel_list if p.employment_status == "Active"),
            "requiring_welfare_review": high_count + mod_count,
            "high_risk_count": high_count,
            "moderate_risk_count": mod_count,
            "total_surveys": len(surveys),
            "avg_wellness_score": avg_wellness,
            "pending_followups": open_alerts,
            "open_alerts": open_alerts,
            "resolved_alerts": resolved_alerts,
        },
        "department_distribution": [
            {"name": k, "value": v} for k, v in sorted(dept_counter.items())
        ],
        "risk_distribution": [
            {"name": "Low Risk Indicator", "value": risk_counter.get("Low Risk Indicator", 0)},
            {"name": "Moderate Risk Indicator", "value": risk_counter.get("Moderate Risk Indicator", 0)},
            {"name": "High Risk Indicator", "value": risk_counter.get("High Risk Indicator", 0)},
        ],
        "risk_distribution_map": dict(risk_counter),
        "deployment_duration": [
            {"range": k, "count": v} for k, v in dur_buckets.items()
        ],
        "duty_hour_distribution": [
            {"range": k, "count": v} for k, v in duty_buckets.items()
        ],
        "monthly_trends": monthly_trends,
        "alert_status": [
            {"status": s, "count": alert_status_counter.get(s, 0)}
            for s in ("New", "Under Review", "Follow-up Scheduled", "Resolved")
        ],
        "alert_status_map": dict(alert_status_counter),
        "department_stats": dept_stats,
        "key_findings": key_findings,
        "model_performance": model_perf,
        "available_departments": all_depts,
    }


@analytics_bp.get("/dashboard/admin")
@roles_required("admin")
def admin_dashboard():
    days = request.args.get("days", type=int)
    payload = _compute_analytics_payload(days_range=days)
    recent_alerts = WelfareAlert.query.order_by(WelfareAlert.alert_date.desc()).limit(6).all()
    recent_activity = ActivityLog.query.order_by(ActivityLog.created_at.desc()).limit(8).all()
    return jsonify(
        {
            **payload,
            "recent_alerts": [a.to_dict() for a in recent_alerts],
            "recent_activity": [l.to_dict() for l in recent_activity],
            "is_demo_notice": True,
        }
    )


@analytics_bp.get("/dashboard/officer")
@roles_required("welfare_officer")
def officer_dashboard():
    user: User = g.current_user
    payload = _compute_analytics_payload(officer_id=user.id)
    assigned_alerts = (
        WelfareAlert.query.filter_by(assigned_officer_id=user.id)
        .order_by(WelfareAlert.alert_date.desc())
        .limit(8)
        .all()
    )
    return jsonify(
        {
            **payload,
            "recent_alerts": [a.to_dict(include_followups=True) for a in assigned_alerts],
            "is_demo_notice": True,
        }
    )


@analytics_bp.get("/dashboard/personnel")
@token_required
def personnel_dashboard():
    user: User = g.current_user
    p = user.personnel_profile
    if not p:
        return jsonify({"personnel": None, "surveys": [], "summary": {}})

    surveys = (
        WellnessSurvey.query.filter_by(personnel_id=p.id)
        .order_by(WellnessSurvey.submitted_at.desc())
        .all()
    )
    avg_score = (
        round(sum(s.overall_wellness_score for s in surveys) / len(surveys), 1) if surveys else None
    )
    trend = [
        {
            "date": s.submitted_at.strftime("%d %b"),
            "score": round(float(s.overall_wellness_score), 1),
        }
        for s in reversed(surveys[:10])
    ]
    return jsonify(
        {
            "personnel": p.to_dict(include_contact=True),
            "summary": {
                "surveys_submitted": len(surveys),
                "latest_score": round(float(surveys[0].overall_wellness_score), 1) if surveys else None,
                "average_score": avg_score,
                "deployment_duration_months": p.deployment_duration_months,
                "employment_status": p.employment_status,
            },
            "wellness_trend": trend,
            "recent_surveys": [s.to_dict(include_responses=True) for s in surveys[:5]],
        }
    )


@analytics_bp.get("/analytics/overview")
@roles_required("admin", "welfare_officer")
def analytics_overview():
    user: User = g.current_user
    dept = safe_str(request.args.get("department"), 80)
    status = safe_str(request.args.get("deployment_status"), 32)
    risk = safe_str(request.args.get("risk_category"), 40)
    days = request.args.get("days", type=int)

    payload = _compute_analytics_payload(
        department=dept,
        deployment_status=status,
        risk_filter=risk,
        officer_id=user.id if user.role == "welfare_officer" else None,
        days_range=days,
    )
    payload["full_ml_metrics"] = load_metrics()
    return jsonify(payload)


@analytics_bp.get("/analytics/export-pdf")
@roles_required("admin", "welfare_officer")
def export_pdf():
    user: User = g.current_user
    dept = safe_str(request.args.get("department"), 80)
    status = safe_str(request.args.get("deployment_status"), 32)
    risk = safe_str(request.args.get("risk_category"), 40)
    days = request.args.get("days", type=int)

    analytics = _compute_analytics_payload(
        department=dept,
        deployment_status=status,
        risk_filter=risk,
        officer_id=user.id if user.role == "welfare_officer" else None,
        days_range=days,
    )
    period_label = f"Last {days} Days" if days else "All Available Demo Records"
    pdf_buf = generate_welfare_pdf(
        analytics,
        {
            "department": dept,
            "deployment_status": status,
            "risk_category": risk,
            "period_label": period_label,
        },
    )
    log_activity(
        "EXPORT_PDF",
        "report",
        "welfare_report",
        f"Generated aggregate PDF report (dept={dept or 'All'}, status={status or 'All'})",
    )
    filename = f"PersonnelCare_AI_Report_{datetime.now(timezone.utc).strftime('%Y%m%d')}.pdf"
    return send_file(
        pdf_buf,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=filename,
    )


@analytics_bp.get("/activity-logs")
@roles_required("admin")
def get_activity_logs():
    logs = ActivityLog.query.order_by(ActivityLog.created_at.desc()).limit(100).all()
    return jsonify({"items": [l.to_dict() for l in logs]})


@analytics_bp.get("/settings/info")
@roles_required("admin", "welfare_officer")
def settings_info():
    return jsonify(
        {
            "application": "PersonnelCare AI",
            "subtitle": "AI-Based Predictive Personnel Stress and Welfare Monitoring System",
            "mode": "Academic Demonstration Prototype (Synthetic Data Only)",
            "database_mode": current_app.config.get("DATABASE_MODE", "sqlite_fallback"),
            "database_label": (
                "MySQL Server Connected"
                if current_app.config.get("DATABASE_MODE") == "mysql"
                else "SQLite Local Development Fallback (MySQL Schema Ready)"
            ),
            "disclaimer": (
                "This system is an academic decision-support prototype. It does not diagnose medical "
                "or psychological conditions, replace licensed professionals, or automate disciplinary decisions."
            ),
        }
    )
