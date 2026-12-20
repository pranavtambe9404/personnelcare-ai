"""Wellness Assessment, Voluntary Survey, and Resources blueprint."""

from __future__ import annotations

from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request

from app.models import Personnel, User, WellnessResponse, WellnessSurvey, db
from app.services.ml_service import derive_features_for_personnel, run_and_store_prediction
from app.utils.security import log_activity, roles_required, safe_str, token_required

wellness_bp = Blueprint("wellness", __name__, url_prefix="/api/wellness")

# Documented 8-item voluntary wellness questionnaire (1-5 Likert scale)
# polarity: "positive" -> 5 is healthier; "negative" -> 5 indicates higher strain
SURVEY_QUESTIONS = [
    {
        "key": "general_stress",
        "text": "How would you rate your general stress level over the past two weeks?",
        "polarity": "negative",
        "low_label": "Very Low",
        "high_label": "Very High",
    },
    {
        "key": "sleep_quality",
        "text": "How restful and consistent has your sleep quality been recently?",
        "polarity": "positive",
        "low_label": "Very Poor",
        "high_label": "Very Good",
    },
    {
        "key": "physical_fatigue",
        "text": "How much physical fatigue or tiredness have you experienced after duties?",
        "polarity": "negative",
        "low_label": "Very Low",
        "high_label": "Very High",
    },
    {
        "key": "workload_perception",
        "text": "How heavy or demanding has your recent workload felt?",
        "polarity": "negative",
        "low_label": "Very Light",
        "high_label": "Very Heavy",
    },
    {
        "key": "rest_recovery",
        "text": "Do you feel you receive adequate rest and recovery time between shifts?",
        "polarity": "positive",
        "low_label": "Strongly Disagree",
        "high_label": "Strongly Agree",
    },
    {
        "key": "emotional_wellbeing",
        "text": "How balanced and positive has your overall emotional well-being felt?",
        "polarity": "positive",
        "low_label": "Very Low",
        "high_label": "Very Good",
    },
    {
        "key": "work_life_balance",
        "text": "How satisfied are you with your connection with family and personal life balance?",
        "polarity": "positive",
        "low_label": "Very Low",
        "high_label": "Very High",
    },
    {
        "key": "support_availability",
        "text": "Do you feel comfortable peer or welfare support is available when needed?",
        "polarity": "positive",
        "low_label": "Strongly Disagree",
        "high_label": "Strongly Agree",
    },
]

WELLNESS_RESOURCES = [
    {
        "category": "Rest & Recovery",
        "title": "Sleep Hygiene on Rotating Shifts",
        "summary": "Practical routines for darkening rest spaces, winding down after night duties, and keeping hydration steady.",
        "tag": "Self-Care Guide",
    },
    {
        "category": "Stress Management",
        "title": "4-7-8 Box Breathing & Grounding",
        "summary": "A 3-minute calm breathing technique to ease tension after demanding shifts or high-alert duty windows.",
        "tag": "Quick Exercise",
    },
    {
        "category": "Peer Support",
        "title": "Confidential Welfare Officer Check-In",
        "summary": "Voluntary, non-disciplinary conversations with your unit welfare officer regarding leave planning, workload, or family support.",
        "tag": "Support Channel",
    },
    {
        "category": "Family Connection",
        "title": "Staying Connected During Long Deployments",
        "summary": "Simple weekly check-in schedules and communication tips to maintain strong family bonds while posted away.",
        "tag": "Family Wellness",
    },
    {
        "category": "Professional Care",
        "title": "Independent Psychological Support Helplines",
        "summary": "In real deployments, personnel can reach licensed counsellors confidentially. This academic prototype does not replace clinical care.",
        "tag": "Clinical Disclaimer",
    },
]


def compute_wellness_score(answers: dict[str, int]) -> tuple[float, str]:
    """Documented scoring: normalize each answered item to 0-100 positive well-being."""
    normalized_values = []
    for q in SURVEY_QUESTIONS:
        key = q["key"]
        if key not in answers:
            continue
        score = int(answers[key])
        if q["polarity"] == "positive":
            norm = (score - 1) / 4.0 * 100.0
        else:
            norm = (5 - score) / 4.0 * 100.0
        normalized_values.append(norm)

    if not normalized_values:
        return 50.0, "Moderate"

    overall = round(sum(normalized_values) / len(normalized_values), 1)
    if overall >= 66.0:
        level = "Low"
    elif overall >= 44.0:
        level = "Moderate"
    else:
        level = "Elevated"
    return overall, level


@wellness_bp.get("/questions")
@token_required
def get_questions():
    return jsonify(
        {
            "questions": SURVEY_QUESTIONS,
            "scale_note": "1 = Very Low / Very Poor, 3 = Moderate, 5 = Very High / Very Good",
            "disclaimer": (
                "Responses are voluntary, confidential, and self-reported indicators — "
                "never a medical diagnosis or basis for disciplinary action."
            ),
        }
    )


@wellness_bp.get("/resources")
@token_required
def get_resources():
    return jsonify({"resources": WELLNESS_RESOURCES})


@wellness_bp.post("/submit")
@token_required
def submit_survey():
    user: User = g.current_user
    data = request.get_json(silent=True) or {}
    answers = data.get("answers") or {}

    if user.role == "personnel":
        if not user.personnel_profile:
            return jsonify({"error": "No personnel profile linked to your account."}), 400
        personnel = user.personnel_profile
    else:
        pid = data.get("personnel_id")
        personnel = db.session.get(Personnel, int(pid)) if pid else None
        if not personnel:
            return jsonify({"error": "Valid personnel_id is required."}), 400

    valid_answers: dict[str, int] = {}
    q_map = {q["key"]: q for q in SURVEY_QUESTIONS}
    for key, val in answers.items():
        if key not in q_map or val in (None, ""):
            continue
        iv = int(val)
        if 1 <= iv <= 5:
            valid_answers[key] = iv

    if len(valid_answers) < 4:
        return jsonify({"error": "Please answer at least 4 wellness questions before submitting."}), 400

    overall_score, stress_level = compute_wellness_score(valid_answers)
    cnt = WellnessSurvey.query.count() + 1
    code = f"SRV-{cnt:04d}"
    while WellnessSurvey.query.filter_by(survey_code=code).first():
        cnt += 1
        code = f"SRV-{cnt:04d}"

    survey = WellnessSurvey(
        survey_code=code,
        personnel_id=personnel.id,
        submitted_at=datetime.now(timezone.utc),
        overall_wellness_score=overall_score,
        stress_indicator_level=stress_level,
        is_confidential=True,
        optional_comment=safe_str(data.get("optional_comment"), 600) or None,
        is_demo_data=False,
    )
    db.session.add(survey)
    db.session.flush()

    for key, score in valid_answers.items():
        db.session.add(
            WellnessResponse(
                survey_id=survey.id,
                question_key=key,
                question_text=q_map[key]["text"],
                score=score,
            )
        )
    db.session.commit()

    # Automatically refresh ML risk indicator using updated survey + workload data
    prediction_summary = None
    if data.get("run_prediction", True):
        try:
            feats = derive_features_for_personnel(personnel)
            pred, result, alert = run_and_store_prediction(
                personnel=personnel,
                features=feats,
                predicted_by_user_id=user.id,
                create_alert_if_concerning=True,
                is_demo_data=False,
            )
            prediction_summary = {
                "prediction_id": pred.id,
                "risk_category": result["risk_category"],
                "alert_created": alert.alert_code if alert else None,
            }
        except Exception:
            prediction_summary = None

    log_activity(
        "SUBMIT_SURVEY",
        "wellness_survey",
        code,
        f"Voluntary wellness assessment submitted (score={overall_score})",
    )

    resp_payload = {"survey": survey.to_dict(include_responses=True)}
    if user.role in ("admin", "welfare_officer"):
        resp_payload["prediction_update"] = prediction_summary
    return jsonify(resp_payload), 201


@wellness_bp.get("/my-history")
@token_required
def my_history():
    user: User = g.current_user
    if not user.personnel_profile:
        return jsonify({"items": []})
    surveys = (
        WellnessSurvey.query.filter_by(personnel_id=user.personnel_profile.id)
        .order_by(WellnessSurvey.submitted_at.desc())
        .all()
    )
    return jsonify({"items": [s.to_dict(include_responses=True) for s in surveys]})


@wellness_bp.get("/surveys")
@roles_required("admin", "welfare_officer")
def list_surveys():
    user: User = g.current_user
    q = WellnessSurvey.query.join(Personnel)
    if user.role == "welfare_officer":
        q = q.filter(Personnel.assigned_officer_id == user.id)
    surveys = q.order_by(WellnessSurvey.submitted_at.desc()).limit(100).all()
    # Administrators see aggregate indicators & scores; sensitive free-text notes are masked unless Welfare Officer
    mask_comment = user.role == "admin"
    return jsonify(
        {
            "items": [
                s.to_dict(include_responses=True, mask_comment=mask_comment)
                for s in surveys
            ],
            "privacy_note": (
                "Free-text confidential comments are masked in Administrator view to protect personnel privacy."
                if mask_comment
                else "Authorized Welfare Officer view — handle survey reflections confidentially."
            ),
        }
    )
