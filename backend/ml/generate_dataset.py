"""Generate a realistic synthetic academic dataset for PersonnelCare AI.

IMPORTANT:
- 100% synthetic/simulated data for academic demonstration only.
- Does NOT represent actual CAPF, Armed Forces, or government personnel.
- Strictly excludes protected demographic attributes (e.g. gender, age, religion)
  from predictive risk-indicator modeling.
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd

OUTPUT_DIR = Path(__file__).resolve().parent / "dataset"
OUTPUT_CSV = OUTPUT_DIR / "synthetic_personnel_wellness.csv"
METADATA_JSON = OUTPUT_DIR / "dataset_documentation.json"

FEATURE_COLUMNS = [
    "deployment_duration_months",
    "avg_daily_duty_hours",
    "night_shifts_per_month",
    "recent_leave_days",
    "transfer_frequency_2yr",
    "avg_rest_hours",
    "training_days_per_quarter",
    "wellness_survey_score",
    "sleep_quality_score",
    "fatigue_score",
    "workload_score",
]

LABEL_NAMES = [
    "Low Risk Indicator",
    "Moderate Risk Indicator",
    "High Risk Indicator",
]


def generate_dataset(n_records: int = 2200, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    # Generate correlated workload profiles so data mirrors plausible patterns
    stress_profile = rng.beta(a=2.1, b=2.6, size=n_records)  # latent intensity [0, 1]

    deployment_duration_months = np.clip(
        np.round(2 + stress_profile * 22 + rng.normal(0, 3.2, n_records)), 1, 36
    ).astype(int)

    avg_daily_duty_hours = np.clip(
        np.round(7.2 + stress_profile * 6.2 + rng.normal(0, 0.9, n_records), 1), 6.0, 16.0
    )

    night_shifts_per_month = np.clip(
        np.round(1.5 + stress_profile * 14.0 + rng.normal(0, 2.4, n_records)), 0, 20
    ).astype(int)

    recent_leave_days = np.clip(
        np.round(18 - stress_profile * 15 + rng.normal(0, 3.0, n_records)), 0, 30
    ).astype(int)

    transfer_frequency_2yr = np.clip(
        np.round(0.3 + stress_profile * 3.1 + rng.normal(0, 0.75, n_records)), 0, 5
    ).astype(int)

    avg_rest_hours = np.clip(
        np.round(9.4 - stress_profile * 4.2 + rng.normal(0, 0.65, n_records), 1), 3.5, 11.0
    )

    training_days_per_quarter = np.clip(
        np.round(4 + stress_profile * 10 + rng.normal(0, 2.8, n_records)), 0, 25
    ).astype(int)

    # Self-reported wellness dimensions (1..5 scale)
    # sleep_quality_score: 5 = Very Good, 1 = Very Poor
    sleep_quality_score = np.clip(
        np.round(4.6 - stress_profile * 3.2 + rng.normal(0, 0.65, n_records)), 1, 5
    ).astype(int)

    # fatigue_score: 1 = Very Low, 5 = Very High
    fatigue_score = np.clip(
        np.round(1.3 + stress_profile * 3.4 + rng.normal(0, 0.65, n_records)), 1, 5
    ).astype(int)

    # workload_score: 1 = Very Low, 5 = Very High
    workload_score = np.clip(
        np.round(1.5 + stress_profile * 3.2 + rng.normal(0, 0.65, n_records)), 1, 5
    ).astype(int)

    # Aggregate wellness_survey_score (0..100, higher = better overall well-being)
    wellness_raw = (
        (sleep_quality_score / 5.0) * 32
        + ((6 - fatigue_score) / 5.0) * 28
        + ((6 - workload_score) / 5.0) * 22
        + ((avg_rest_hours - 3.5) / 7.5) * 18
        + rng.normal(0, 4.5, n_records)
    )
    wellness_survey_score = np.clip(np.round(wellness_raw, 1), 15.0, 98.0)

    # Documented composite risk index (0..100) used solely to assign synthetic labels
    risk_index = (
        0.16 * ((deployment_duration_months - 1) / 35.0) * 100
        + 0.17 * ((avg_daily_duty_hours - 6.0) / 10.0) * 100
        + 0.10 * (night_shifts_per_month / 20.0) * 100
        + 0.08 * ((30 - recent_leave_days) / 30.0) * 100
        + 0.05 * (transfer_frequency_2yr / 5.0) * 100
        + 0.11 * ((11.0 - avg_rest_hours) / 7.5) * 100
        + 0.03 * (training_days_per_quarter / 25.0) * 100
        + 0.12 * ((100 - wellness_survey_score) / 85.0) * 100
        + 0.06 * ((5 - sleep_quality_score) / 4.0) * 100
        + 0.07 * ((fatigue_score - 1) / 4.0) * 100
        + 0.05 * ((workload_score - 1) / 4.0) * 100
        # Add realistic human/contextual variance so classes overlap naturally
        + rng.normal(0, 6.8, n_records)
    )

    labels = np.where(
        risk_index < 38.0,
        "Low Risk Indicator",
        np.where(risk_index < 58.0, "Moderate Risk Indicator", "High Risk Indicator"),
    )

    df = pd.DataFrame(
        {
            "record_id": [f"SYN-{i + 1:05d}" for i in range(n_records)],
            "deployment_duration_months": deployment_duration_months,
            "avg_daily_duty_hours": avg_daily_duty_hours,
            "night_shifts_per_month": night_shifts_per_month,
            "recent_leave_days": recent_leave_days,
            "transfer_frequency_2yr": transfer_frequency_2yr,
            "avg_rest_hours": avg_rest_hours,
            "training_days_per_quarter": training_days_per_quarter,
            "wellness_survey_score": wellness_survey_score,
            "sleep_quality_score": sleep_quality_score,
            "fatigue_score": fatigue_score,
            "workload_score": workload_score,
            "risk_category": labels,
            "data_source": "SYNTHETIC_ACADEMIC_SIMULATION",
        }
    )

    # Inject a small fraction of missing values & duplicates to demonstrate real preprocessing
    miss_indices_rest = rng.choice(n_records, size=18, replace=False)
    miss_indices_sleep = rng.choice(n_records, size=14, replace=False)
    miss_indices_leave = rng.choice(n_records, size=12, replace=False)
    df.loc[miss_indices_rest, "avg_rest_hours"] = np.nan
    df.loc[miss_indices_sleep, "sleep_quality_score"] = np.nan
    df.loc[miss_indices_leave, "recent_leave_days"] = np.nan

    duplicates = df.sample(n=15, random_state=seed)
    df = pd.concat([df, duplicates], ignore_index=True)
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)

    return df


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    df = generate_dataset(n_records=2200, seed=42)
    df.to_csv(OUTPUT_CSV, index=False)

    doc = {
        "dataset_name": "PersonnelCare AI Synthetic Wellness & Workload Dataset",
        "disclaimer": (
            "100% synthetic/simulated academic dataset. Does NOT represent real CAPF, "
            "Armed Forces, or uniformed personnel data."
        ),
        "raw_row_count": int(len(df)),
        "injected_missing_cells": int(df[FEATURE_COLUMNS].isna().sum().sum()),
        "injected_duplicate_rows": int(df.duplicated(subset=["record_id"]).sum()),
        "features": {
            "deployment_duration_months": "Months on current deployment (1-36)",
            "avg_daily_duty_hours": "Average daily duty hours (6.0-16.0)",
            "night_shifts_per_month": "Number of night shifts in past 30 days (0-20)",
            "recent_leave_days": "Leave days taken in past 90 days (0-30)",
            "transfer_frequency_2yr": "Transfers during the past 2 years (0-5)",
            "avg_rest_hours": "Average daily rest/recovery hours (3.5-11.0)",
            "training_days_per_quarter": "Intensive training days per quarter (0-25)",
            "wellness_survey_score": "Aggregate self-reported wellness index, higher=better (15-98)",
            "sleep_quality_score": "Self-reported sleep quality (1=Very Poor, 5=Very Good)",
            "fatigue_score": "Self-reported physical fatigue (1=Very Low, 5=Very High)",
            "workload_score": "Self-reported workload pressure (1=Very Low, 5=Very High)",
        },
        "excluded_protected_features": ["gender", "age", "religion", "region_of_origin"],
        "label_distribution_raw": df["risk_category"].value_counts().to_dict(),
        "label_generation_method": (
            "Weighted normalized composite risk index across operational workload and "
            "self-reported wellness indicators plus Gaussian contextual noise (sigma=6.8). "
            "Thresholds: <38 Low Risk Indicator, 38-58 Moderate Risk Indicator, >=58 High Risk Indicator."
        ),
    }
    METADATA_JSON.write_text(json.dumps(doc, indent=2), encoding="utf-8")
    print(f"Generated {len(df)} rows -> {OUTPUT_CSV}")
    print("Raw class distribution:", doc["label_distribution_raw"])


if __name__ == "__main__":
    main()
