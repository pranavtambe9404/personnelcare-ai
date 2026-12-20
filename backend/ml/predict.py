"""Inference & Explainability helper for PersonnelCare AI."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "selected_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "model_metrics.json"

# Direction of each feature relative to stress/fatigue risk:
# +1 means higher value increases risk indicator; -1 means higher value reduces risk indicator.
RISK_DIRECTION = {
    "deployment_duration_months": 1,
    "avg_daily_duty_hours": 1,
    "night_shifts_per_month": 1,
    "recent_leave_days": -1,
    "transfer_frequency_2yr": 1,
    "avg_rest_hours": -1,
    "training_days_per_quarter": 1,
    "wellness_survey_score": -1,
    "sleep_quality_score": -1,
    "fatigue_score": 1,
    "workload_score": 1,
}

FEATURE_LABELS = {
    "deployment_duration_months": "Deployment Duration",
    "avg_daily_duty_hours": "Average Daily Duty Hours",
    "night_shifts_per_month": "Monthly Night Shifts",
    "recent_leave_days": "Recent Leave Days",
    "transfer_frequency_2yr": "Transfer Frequency (2 yrs)",
    "avg_rest_hours": "Average Rest Period",
    "training_days_per_quarter": "Quarterly Training Days",
    "wellness_survey_score": "Wellness Survey Score",
    "sleep_quality_score": "Sleep Quality Indicator",
    "fatigue_score": "Self-Reported Fatigue",
    "workload_score": "Workload Pressure",
}

FEATURE_BOUNDS = {
    "deployment_duration_months": (0, 60),
    "avg_daily_duty_hours": (4.0, 18.0),
    "night_shifts_per_month": (0, 31),
    "recent_leave_days": (0, 60),
    "transfer_frequency_2yr": (0, 10),
    "avg_rest_hours": (2.0, 14.0),
    "training_days_per_quarter": (0, 60),
    "wellness_survey_score": (10.0, 100.0),
    "sleep_quality_score": (1, 5),
    "fatigue_score": (1, 5),
    "workload_score": (1, 5),
}

_cached_bundle: dict[str, Any] | None = None
_cached_mtime: float | None = None


def load_model_bundle() -> dict[str, Any]:
    global _cached_bundle, _cached_mtime
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            "Trained ML model artifact not found. Run backend/ml/train_model.py first."
        )
    mtime = MODEL_PATH.stat().st_mtime
    if _cached_bundle is None or _cached_mtime != mtime:
        _cached_bundle = joblib.load(MODEL_PATH)
        _cached_mtime = mtime
    return _cached_bundle


def load_metrics() -> dict[str, Any]:
    if not METRICS_PATH.exists():
        return {}
    return json.loads(METRICS_PATH.read_text(encoding="utf-8"))


def validate_features(payload: dict[str, Any]) -> tuple[dict[str, float], list[str]]:
    cleaned: dict[str, float] = {}
    errors: list[str] = []

    for key, (low, high) in FEATURE_BOUNDS.items():
        if key not in payload or payload[key] is None or payload[key] == "":
            errors.append(f"Missing required feature: {FEATURE_LABELS[key]} ({key}).")
            continue
        try:
            val = float(payload[key])
        except (TypeError, ValueError):
            errors.append(f"{FEATURE_LABELS[key]} must be a numeric value.")
            continue
        if np.isnan(val) or val < low or val > high:
            errors.append(f"{FEATURE_LABELS[key]} must be between {low} and {high}.")
            continue
        cleaned[key] = val

    return cleaned, errors


def build_recommendations(features: dict[str, float], risk_category: str) -> list[dict[str, str]]:
    recs: list[dict[str, str]] = []

    if features["avg_daily_duty_hours"] >= 11.5:
        recs.append(
            {
                "category": "Workload Planning",
                "title": "Review Extended Duty Hours",
                "detail": (
                    f"Average duty hours ({features['avg_daily_duty_hours']:.1f} hrs/day) are elevated. "
                    "Consider shift rotation adjustments or temporary duty redistribution."
                ),
            }
        )
    if features["avg_rest_hours"] <= 6.0:
        recs.append(
            {
                "category": "Rest & Recovery",
                "title": "Prioritize Adequate Rest Periods",
                "detail": (
                    f"Average rest period ({features['avg_rest_hours']:.1f} hrs/day) is below optimal recovery ranges. "
                    "Ensure protected off-duty recovery windows."
                ),
            }
        )
    if features["night_shifts_per_month"] >= 10:
        recs.append(
            {
                "category": "Shift Balance",
                "title": "Balance Night Shift Rotation",
                "detail": (
                    f"{int(features['night_shifts_per_month'])} monthly night shifts recorded. "
                    "Consider alternating daylight duties to support circadian recovery."
                ),
            }
        )
    if features["deployment_duration_months"] >= 16:
        recs.append(
            {
                "category": "Deployment Rotation",
                "title": "Evaluate Deployment Duration",
                "detail": (
                    f"Current deployment has reached {int(features['deployment_duration_months'])} months. "
                    "Review eligibility for rotation or scheduled home leave."
                ),
            }
        )
    if features["recent_leave_days"] <= 5:
        recs.append(
            {
                "category": "Leave & Family Time",
                "title": "Encourage Scheduled Recuperation Leave",
                "detail": (
                    f"Only {int(features['recent_leave_days'])} recent leave days logged. "
                    "Supportive scheduling for planned rest leave may aid morale and recovery."
                ),
            }
        )
    if features["sleep_quality_score"] <= 2 or features["fatigue_score"] >= 4:
        recs.append(
            {
                "category": "Wellness Support",
                "title": "Offer Voluntary Wellness Check-In",
                "detail": (
                    "Self-reported sleep or fatigue indicators suggest increased strain. "
                    "Share sleep hygiene tips and voluntary confidential peer-support resources."
                ),
            }
        )
    if risk_category == "High Risk Indicator":
        recs.append(
            {
                "category": "Human Welfare Review",
                "title": "Schedule Confidential Welfare Officer Discussion",
                "detail": (
                    "Trigger a supportive, non-disciplinary check-in with an authorized welfare officer "
                    "and share optional counseling service contact information."
                ),
            }
        )
    elif risk_category == "Moderate Risk Indicator" and len(recs) < 2:
        recs.append(
            {
                "category": "Proactive Monitoring",
                "title": "Maintain Routine Wellness Check-Ins",
                "detail": (
                    "Continue voluntary periodic wellness surveys and check workload balance "
                    "over the coming weeks."
                ),
            }
        )
    if not recs:
        recs.append(
            {
                "category": "Preventive Well-Being",
                "title": "Maintain Current Support Practices",
                "detail": (
                    "Indicators appear within typical balance ranges. Continue regular rest, "
                    "leave planning, and voluntary wellness check-ins."
                ),
            }
        )
    return recs


def explain_prediction(
    features: dict[str, float],
    feature_importances: dict[str, float],
    feature_stats: dict[str, dict[str, float]],
) -> list[dict[str, Any]]:
    """Compute intuitive local factor contributions combining global importance
    with normalized directional deviation from the training median."""
    contributions = []
    for key, val in features.items():
        stats = feature_stats.get(key, {"median": val, "std": 1.0})
        median = float(stats.get("median", val))
        std = float(stats.get("std", 1.0)) or 1.0
        direction = RISK_DIRECTION.get(key, 1)
        z_risk = ((val - median) / std) * direction
        importance = float(feature_importances.get(key, 0.05))
        impact_score = round(float(z_risk * importance * 100), 2)

        if impact_score > 1.2:
            effect = "Increases Indicator"
        elif impact_score < -1.2:
            effect = "Protective Factor"
        else:
            effect = "Near Baseline"

        contributions.append(
            {
                "feature": key,
                "label": FEATURE_LABELS[key],
                "value": round(val, 2),
                "baseline_median": round(median, 2),
                "global_importance": round(importance, 4),
                "impact_score": impact_score,
                "effect": effect,
            }
        )

    contributions.sort(key=lambda item: abs(item["impact_score"]), reverse=True)
    return contributions[:6]


def predict_risk(payload: dict[str, Any]) -> dict[str, Any]:
    cleaned, errors = validate_features(payload)
    if errors:
        raise ValueError(" | ".join(errors))

    bundle = load_model_bundle()
    pipeline = bundle["pipeline"]
    feature_columns = bundle["feature_columns"]
    classes = list(pipeline.classes_)

    input_df = pd.DataFrame([[cleaned[col] for col in feature_columns]], columns=feature_columns)
    predicted_label = str(pipeline.predict(input_df)[0])
    proba = pipeline.predict_proba(input_df)[0]

    prob_map = {str(cls): round(float(p), 4) for cls, p in zip(classes, proba)}
    prob_low = prob_map.get("Low Risk Indicator", 0.0)
    prob_moderate = prob_map.get("Moderate Risk Indicator", 0.0)
    prob_high = prob_map.get("High Risk Indicator", 0.0)

    contributing_factors = explain_prediction(
        cleaned, bundle["feature_importances"], bundle["feature_stats"]
    )
    recommendations = build_recommendations(cleaned, predicted_label)

    return {
        "risk_category": predicted_label,
        "probabilities": {
            "Low Risk Indicator": prob_low,
            "Moderate Risk Indicator": prob_moderate,
            "High Risk Indicator": prob_high,
        },
        "model_version": bundle["version_tag"],
        "algorithm_name": bundle["algorithm_name"],
        "input_features": cleaned,
        "contributing_factors": contributing_factors,
        "recommendations": recommendations,
        "disclaimer": (
            "Decision-support indicator only. Not a medical or psychological diagnosis, "
            "and model probabilities are not clinically validated."
        ),
    }
