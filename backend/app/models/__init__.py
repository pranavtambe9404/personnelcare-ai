"""SQLAlchemy ORM models for all 12 tables of PersonnelCare AI."""

from __future__ import annotations

from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(32), nullable=False, index=True)  # admin | welfare_officer | personnel
    is_active = db.Column(db.Boolean, default=True, nullable=False, index=True)
    last_login_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    personnel_profile = db.relationship(
        "Personnel", foreign_keys="Personnel.user_id", back_populates="user", uselist=False
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role,
            "is_active": self.is_active,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "personnel_id": self.personnel_profile.id if self.personnel_profile else None,
            "personnel_code": (
                self.personnel_profile.personnel_code if self.personnel_profile else None
            ),
        }


class Personnel(db.Model):
    __tablename__ = "personnel"

    id = db.Column(db.Integer, primary_key=True)
    personnel_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=True)
    full_name = db.Column(db.String(120), nullable=False)
    department = db.Column(db.String(80), nullable=False, index=True)
    designation = db.Column(db.String(80), nullable=False)
    age_range = db.Column(db.String(20), nullable=False, default="26-35")
    gender = db.Column(db.String(24), nullable=True)  # Optional; never used in ML scoring
    joining_date = db.Column(db.Date, nullable=False)
    current_location = db.Column(db.String(120), nullable=False)
    deployment_duration_months = db.Column(db.Integer, nullable=False, default=1)
    duty_schedule_pattern = db.Column(db.String(60), nullable=False, default="Rotating Day/Night")
    transfer_frequency_2yr = db.Column(db.Integer, nullable=False, default=0)
    contact_email = db.Column(db.String(120), nullable=True)
    contact_phone = db.Column(db.String(32), nullable=True)
    employment_status = db.Column(db.String(32), nullable=False, default="Active", index=True)
    assigned_officer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user = db.relationship("User", foreign_keys=[user_id], back_populates="personnel_profile")
    assigned_officer = db.relationship("User", foreign_keys=[assigned_officer_id])
    deployments = db.relationship("Deployment", back_populates="personnel", cascade="all, delete-orphan")
    duty_schedules = db.relationship("DutySchedule", back_populates="personnel", cascade="all, delete-orphan")
    leave_records = db.relationship("LeaveHistory", back_populates="personnel", cascade="all, delete-orphan")
    wellness_surveys = db.relationship("WellnessSurvey", back_populates="personnel", cascade="all, delete-orphan")
    predictions = db.relationship("Prediction", back_populates="personnel", cascade="all, delete-orphan")
    alerts = db.relationship("WelfareAlert", back_populates="personnel", cascade="all, delete-orphan")

    def to_dict(self, include_contact: bool = False) -> dict:
        data = {
            "id": self.id,
            "personnel_code": self.personnel_code,
            "user_id": self.user_id,
            "full_name": self.full_name,
            "department": self.department,
            "designation": self.designation,
            "age_range": self.age_range,
            "gender": self.gender,
            "joining_date": self.joining_date.isoformat() if self.joining_date else None,
            "current_location": self.current_location,
            "deployment_duration_months": self.deployment_duration_months,
            "duty_schedule_pattern": self.duty_schedule_pattern,
            "transfer_frequency_2yr": self.transfer_frequency_2yr,
            "employment_status": self.employment_status,
            "assigned_officer_id": self.assigned_officer_id,
            "assigned_officer_name": self.assigned_officer.full_name if self.assigned_officer else None,
            "is_demo_data": self.is_demo_data,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_contact:
            data["contact_email"] = self.contact_email
            data["contact_phone"] = self.contact_phone
        return data


class Deployment(db.Model):
    __tablename__ = "deployments"

    id = db.Column(db.Integer, primary_key=True)
    deployment_code = db.Column(db.String(32), unique=True, nullable=False)
    personnel_id = db.Column(db.Integer, db.ForeignKey("personnel.id"), nullable=False, index=True)
    location_label = db.Column(db.String(120), nullable=False)
    deployment_type = db.Column(db.String(60), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=True)
    duration_months = db.Column(db.Integer, nullable=False, default=1)
    status = db.Column(db.String(32), nullable=False, default="Active", index=True)
    notes = db.Column(db.Text, nullable=True)
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    personnel = db.relationship("Personnel", back_populates="deployments")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "deployment_code": self.deployment_code,
            "personnel_id": self.personnel_id,
            "personnel_code": self.personnel.personnel_code if self.personnel else None,
            "personnel_name": self.personnel.full_name if self.personnel else None,
            "department": self.personnel.department if self.personnel else None,
            "location_label": self.location_label,
            "deployment_type": self.deployment_type,
            "start_date": self.start_date.isoformat() if self.start_date else None,
            "end_date": self.end_date.isoformat() if self.end_date else None,
            "duration_months": self.duration_months,
            "status": self.status,
            "notes": self.notes,
            "is_demo_data": self.is_demo_data,
        }


class DutySchedule(db.Model):
    __tablename__ = "duty_schedules"

    id = db.Column(db.Integer, primary_key=True)
    schedule_code = db.Column(db.String(32), unique=True, nullable=False)
    personnel_id = db.Column(db.Integer, db.ForeignKey("personnel.id"), nullable=False, index=True)
    duty_date = db.Column(db.Date, nullable=False, index=True)
    start_time = db.Column(db.String(10), nullable=False)
    end_time = db.Column(db.String(10), nullable=False)
    total_duty_hours = db.Column(db.Float, nullable=False)
    is_night_shift = db.Column(db.Boolean, default=False, nullable=False, index=True)
    rest_period_hours = db.Column(db.Float, nullable=False, default=8.0)
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    personnel = db.relationship("Personnel", back_populates="duty_schedules")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "schedule_code": self.schedule_code,
            "personnel_id": self.personnel_id,
            "personnel_code": self.personnel.personnel_code if self.personnel else None,
            "personnel_name": self.personnel.full_name if self.personnel else None,
            "department": self.personnel.department if self.personnel else None,
            "duty_date": self.duty_date.isoformat() if self.duty_date else None,
            "start_time": self.start_time,
            "end_time": self.end_time,
            "total_duty_hours": self.total_duty_hours,
            "is_night_shift": self.is_night_shift,
            "rest_period_hours": self.rest_period_hours,
            "is_demo_data": self.is_demo_data,
        }


class LeaveHistory(db.Model):
    __tablename__ = "leave_history"

    id = db.Column(db.Integer, primary_key=True)
    leave_code = db.Column(db.String(32), unique=True, nullable=False)
    personnel_id = db.Column(db.Integer, db.ForeignKey("personnel.id"), nullable=False, index=True)
    leave_type = db.Column(db.String(50), nullable=False)
    start_date = db.Column(db.Date, nullable=False, index=True)
    end_date = db.Column(db.Date, nullable=False)
    leave_days = db.Column(db.Integer, nullable=False)
    approval_status = db.Column(db.String(30), nullable=False, default="Approved")
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    personnel = db.relationship("Personnel", back_populates="leave_records")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "leave_code": self.leave_code,
            "personnel_id": self.personnel_id,
            "personnel_code": self.personnel.personnel_code if self.personnel else None,
            "personnel_name": self.personnel.full_name if self.personnel else None,
            "department": self.personnel.department if self.personnel else None,
            "leave_type": self.leave_type,
            "start_date": self.start_date.isoformat() if self.start_date else None,
            "end_date": self.end_date.isoformat() if self.end_date else None,
            "leave_days": self.leave_days,
            "approval_status": self.approval_status,
            "is_demo_data": self.is_demo_data,
        }


class WellnessSurvey(db.Model):
    __tablename__ = "wellness_surveys"

    id = db.Column(db.Integer, primary_key=True)
    survey_code = db.Column(db.String(32), unique=True, nullable=False)
    personnel_id = db.Column(db.Integer, db.ForeignKey("personnel.id"), nullable=False, index=True)
    submitted_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)
    overall_wellness_score = db.Column(db.Float, nullable=False)
    stress_indicator_level = db.Column(db.String(32), nullable=False)  # Low | Moderate | Elevated
    is_confidential = db.Column(db.Boolean, default=True, nullable=False)
    optional_comment = db.Column(db.Text, nullable=True)
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    personnel = db.relationship("Personnel", back_populates="wellness_surveys")
    responses = db.relationship("WellnessResponse", back_populates="survey", cascade="all, delete-orphan")

    def to_dict(self, include_responses: bool = True, mask_comment: bool = False) -> dict:
        data = {
            "id": self.id,
            "survey_code": self.survey_code,
            "personnel_id": self.personnel_id,
            "personnel_code": self.personnel.personnel_code if self.personnel else None,
            "personnel_name": self.personnel.full_name if self.personnel else None,
            "department": self.personnel.department if self.personnel else None,
            "submitted_at": self.submitted_at.isoformat() if self.submitted_at else None,
            "overall_wellness_score": round(float(self.overall_wellness_score), 1),
            "stress_indicator_level": self.stress_indicator_level,
            "is_confidential": self.is_confidential,
            "optional_comment": None if mask_comment else self.optional_comment,
            "is_demo_data": self.is_demo_data,
        }
        if include_responses:
            data["responses"] = [r.to_dict() for r in self.responses]
        return data


class WellnessResponse(db.Model):
    __tablename__ = "wellness_responses"

    id = db.Column(db.Integer, primary_key=True)
    survey_id = db.Column(db.Integer, db.ForeignKey("wellness_surveys.id"), nullable=False, index=True)
    question_key = db.Column(db.String(48), nullable=False, index=True)
    question_text = db.Column(db.String(255), nullable=False)
    score = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    survey = db.relationship("WellnessSurvey", back_populates="responses")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "question_key": self.question_key,
            "question_text": self.question_text,
            "score": self.score,
        }


class ModelVersion(db.Model):
    __tablename__ = "model_versions"

    id = db.Column(db.Integer, primary_key=True)
    version_tag = db.Column(db.String(40), unique=True, nullable=False)
    algorithm_name = db.Column(db.String(80), nullable=False)
    dataset_rows = db.Column(db.Integer, nullable=False)
    train_rows = db.Column(db.Integer, nullable=False)
    test_rows = db.Column(db.Integer, nullable=False)
    accuracy = db.Column(db.Float, nullable=False)
    precision_weighted = db.Column(db.Float, nullable=False)
    recall_weighted = db.Column(db.Float, nullable=False)
    f1_weighted = db.Column(db.Float, nullable=False)
    cv_mean_accuracy = db.Column(db.Float, nullable=True)
    confusion_matrix_json = db.Column(db.Text, nullable=False)
    feature_importances_json = db.Column(db.Text, nullable=False)
    comparison_json = db.Column(db.Text, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    trained_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)


class Prediction(db.Model):
    __tablename__ = "predictions"

    id = db.Column(db.Integer, primary_key=True)
    personnel_id = db.Column(db.Integer, db.ForeignKey("personnel.id"), nullable=False, index=True)
    model_version_id = db.Column(db.Integer, db.ForeignKey("model_versions.id"), nullable=True)
    model_version_tag = db.Column(db.String(40), nullable=False)
    risk_category = db.Column(db.String(40), nullable=False, index=True)
    prob_low = db.Column(db.Float, nullable=False)
    prob_moderate = db.Column(db.Float, nullable=False)
    prob_high = db.Column(db.Float, nullable=False)
    input_features_json = db.Column(db.Text, nullable=False)
    contributing_factors_json = db.Column(db.Text, nullable=False)
    recommendations_json = db.Column(db.Text, nullable=False)
    predicted_by_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    predicted_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    personnel = db.relationship("Personnel", back_populates="predictions")

    def to_dict(self) -> dict:
        import json

        return {
            "id": self.id,
            "personnel_id": self.personnel_id,
            "personnel_code": self.personnel.personnel_code if self.personnel else None,
            "personnel_name": self.personnel.full_name if self.personnel else None,
            "department": self.personnel.department if self.personnel else None,
            "model_version_tag": self.model_version_tag,
            "risk_category": self.risk_category,
            "probabilities": {
                "Low Risk Indicator": round(float(self.prob_low), 4),
                "Moderate Risk Indicator": round(float(self.prob_moderate), 4),
                "High Risk Indicator": round(float(self.prob_high), 4),
            },
            "input_features": json.loads(self.input_features_json or "{}"),
            "contributing_factors": json.loads(self.contributing_factors_json or "[]"),
            "recommendations": json.loads(self.recommendations_json or "[]"),
            "predicted_at": self.predicted_at.isoformat() if self.predicted_at else None,
            "is_demo_data": self.is_demo_data,
        }


class WelfareAlert(db.Model):
    __tablename__ = "welfare_alerts"

    id = db.Column(db.Integer, primary_key=True)
    alert_code = db.Column(db.String(32), unique=True, nullable=False)
    personnel_id = db.Column(db.Integer, db.ForeignKey("personnel.id"), nullable=False, index=True)
    prediction_id = db.Column(db.Integer, db.ForeignKey("predictions.id"), nullable=True)
    risk_category = db.Column(db.String(40), nullable=False, index=True)
    description = db.Column(db.Text, nullable=False)
    assigned_officer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    status = db.Column(db.String(32), nullable=False, default="New", index=True)
    priority = db.Column(db.String(32), nullable=False, default="Elevated")
    alert_date = db.Column(db.DateTime, default=utcnow, nullable=False)
    resolved_at = db.Column(db.DateTime, nullable=True)
    is_demo_data = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    personnel = db.relationship("Personnel", back_populates="alerts")
    assigned_officer = db.relationship("User", foreign_keys=[assigned_officer_id])
    followups = db.relationship("WelfareFollowup", back_populates="alert", cascade="all, delete-orphan")

    def to_dict(self, include_followups: bool = False) -> dict:
        data = {
            "id": self.id,
            "alert_code": self.alert_code,
            "personnel_id": self.personnel_id,
            "personnel_code": self.personnel.personnel_code if self.personnel else None,
            "personnel_name": self.personnel.full_name if self.personnel else None,
            "department": self.personnel.department if self.personnel else None,
            "prediction_id": self.prediction_id,
            "risk_category": self.risk_category,
            "description": self.description,
            "assigned_officer_id": self.assigned_officer_id,
            "assigned_officer_name": (
                self.assigned_officer.full_name if self.assigned_officer else "Unassigned"
            ),
            "status": self.status,
            "priority": self.priority,
            "alert_date": self.alert_date.isoformat() if self.alert_date else None,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
            "followup_count": len(self.followups),
            "is_demo_data": self.is_demo_data,
        }
        if include_followups:
            data["followups"] = [
                f.to_dict() for f in sorted(self.followups, key=lambda x: x.created_at, reverse=True)
            ]
        return data


class WelfareFollowup(db.Model):
    __tablename__ = "welfare_followups"

    id = db.Column(db.Integer, primary_key=True)
    alert_id = db.Column(db.Integer, db.ForeignKey("welfare_alerts.id"), nullable=False, index=True)
    officer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    action_taken = db.Column(db.String(160), nullable=False)
    follow_up_notes = db.Column(db.Text, nullable=False)
    scheduled_date = db.Column(db.Date, nullable=True)
    status_after = db.Column(db.String(32), nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    alert = db.relationship("WelfareAlert", back_populates="followups")
    officer = db.relationship("User", foreign_keys=[officer_id])

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "alert_id": self.alert_id,
            "alert_code": self.alert.alert_code if self.alert else None,
            "officer_id": self.officer_id,
            "officer_name": self.officer.full_name if self.officer else "Unknown",
            "action_taken": self.action_taken,
            "follow_up_notes": self.follow_up_notes,
            "scheduled_date": self.scheduled_date.isoformat() if self.scheduled_date else None,
            "status_after": self.status_after,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ActivityLog(db.Model):
    __tablename__ = "activity_logs"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    action = db.Column(db.String(80), nullable=False, index=True)
    entity_type = db.Column(db.String(60), nullable=False)
    entity_id = db.Column(db.String(40), nullable=True)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)

    user = db.relationship("User", foreign_keys=[user_id])

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_name": self.user.full_name if self.user else "System",
            "user_role": self.user.role if self.user else "system",
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "details": self.details,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
