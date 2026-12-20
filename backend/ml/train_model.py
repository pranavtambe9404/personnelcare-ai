"""Train, evaluate, compare, and persist ML models for PersonnelCare AI.

Compares:
1. Logistic Regression (with Median Imputation + StandardScaler inside Pipeline)
2. Random Forest Classifier (with Median Imputation inside Pipeline)

No data leakage: all preprocessing is fit strictly on training folds.
Saves genuine evaluation metrics, confusion matrices, and the best model via Joblib.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from generate_dataset import FEATURE_COLUMNS, LABEL_NAMES, OUTPUT_CSV, main as generate_main

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "selected_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "model_metrics.json"
STATS_PATH = ARTIFACTS_DIR / "feature_stats.json"


def _evaluate_model(name: str, pipeline: Pipeline, X_train, y_train, X_test, y_test) -> dict:
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_val_score(pipeline, X_train, y_train, cv=cv, scoring="accuracy")

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    acc = float(accuracy_score(y_test, y_pred))
    prec = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    rec = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    cm = confusion_matrix(y_test, y_pred, labels=LABEL_NAMES).tolist()
    report = classification_report(
        y_test, y_pred, labels=LABEL_NAMES, output_dict=True, zero_division=0
    )

    return {
        "algorithm_name": name,
        "accuracy": round(acc, 4),
        "precision_weighted": round(prec, 4),
        "recall_weighted": round(rec, 4),
        "f1_weighted": round(f1, 4),
        "cv_mean_accuracy": round(float(cv_scores.mean()), 4),
        "cv_std_accuracy": round(float(cv_scores.std()), 4),
        "confusion_matrix": cm,
        "labels": LABEL_NAMES,
        "per_class_report": {
            lbl: {
                "precision": round(float(report[lbl]["precision"]), 4),
                "recall": round(float(report[lbl]["recall"]), 4),
                "f1": round(float(report[lbl]["f1-score"]), 4),
                "support": int(report[lbl]["support"]),
            }
            for lbl in LABEL_NAMES
        },
        "fitted_pipeline": pipeline,
    }


def _extract_feature_importances(name: str, pipeline: Pipeline) -> dict[str, float]:
    clf = pipeline.named_steps["clf"]
    if hasattr(clf, "feature_importances_"):
        raw = np.array(clf.feature_importances_, dtype=float)
    elif hasattr(clf, "coef_"):
        raw = np.mean(np.abs(clf.coef_), axis=0)
    else:
        raw = np.ones(len(FEATURE_COLUMNS), dtype=float)
    total = float(raw.sum()) or 1.0
    normalized = raw / total
    pairs = {
        col: round(float(val), 4) for col, val in zip(FEATURE_COLUMNS, normalized)
    }
    return dict(sorted(pairs.items(), key=lambda kv: kv[1], reverse=True))


def train_and_save() -> dict:
    if not OUTPUT_CSV.exists():
        generate_main()

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    raw_df = pd.read_csv(OUTPUT_CSV)
    raw_rows = len(raw_df)

    # 1. Duplicate removal (on record_id if present, else feature rows)
    if "record_id" in raw_df.columns:
        df = raw_df.drop_duplicates(subset=["record_id"]).copy()
    else:
        df = raw_df.drop_duplicates().copy()
    duplicates_removed = raw_rows - len(df)

    # 2. Target validation
    df = df.dropna(subset=["risk_category"])
    df = df[df["risk_category"].isin(LABEL_NAMES)].copy()

    missing_values_before = int(df[FEATURE_COLUMNS].isna().sum().sum())

    X = df[FEATURE_COLUMNS].copy()
    y = df["risk_category"].copy()

    # 3. Stratified Train / Test split (strictly before imputation/scaling)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    # Store training feature stats for local explainability (deviation from healthy/median baseline)
    feature_stats = {}
    for col in FEATURE_COLUMNS:
        feature_stats[col] = {
            "median": round(float(X_train[col].median()), 3),
            "mean": round(float(X_train[col].mean()), 3),
            "std": round(float(X_train[col].std() or 1.0), 3),
            "min": round(float(X_train[col].min()), 3),
            "max": round(float(X_train[col].max()), 3),
        }
    STATS_PATH.write_text(json.dumps(feature_stats, indent=2), encoding="utf-8")

    # 4. Candidate pipelines
    candidates = [
        (
            "Logistic Regression",
            Pipeline(
                steps=[
                    ("imputer", SimpleImputer(strategy="median")),
                    ("scaler", StandardScaler()),
                    (
                        "clf",
                        LogisticRegression(
                            max_iter=1000,
                            class_weight="balanced",
                            C=1.0,
                            random_state=42,
                        ),
                    ),
                ]
            ),
        ),
        (
            "Random Forest Classifier",
            Pipeline(
                steps=[
                    ("imputer", SimpleImputer(strategy="median")),
                    (
                        "clf",
                        RandomForestClassifier(
                            n_estimators=220,
                            max_depth=12,
                            min_samples_split=6,
                            min_samples_leaf=3,
                            class_weight="balanced_subsample",
                            random_state=42,
                            n_jobs=-1,
                        ),
                    ),
                ]
            ),
        ),
    ]

    results = []
    fitted_models = {}
    for name, pipe in candidates:
        res = _evaluate_model(name, pipe, X_train, y_train, X_test, y_test)
        fitted_models[name] = res.pop("fitted_pipeline")
        res["feature_importances"] = _extract_feature_importances(name, fitted_models[name])
        results.append(res)

    # Select model with highest weighted F1-score (tie-break: CV accuracy)
    best = max(results, key=lambda r: (r["f1_weighted"], r["cv_mean_accuracy"]))
    selected_name = best["algorithm_name"]
    selected_pipeline = fitted_models[selected_name]

    # Save version tag
    version_tag = f"v1.0-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"

    artifact_bundle = {
        "version_tag": version_tag,
        "algorithm_name": selected_name,
        "pipeline": selected_pipeline,
        "feature_columns": FEATURE_COLUMNS,
        "label_names": list(selected_pipeline.classes_),
        "feature_importances": best["feature_importances"],
        "feature_stats": feature_stats,
    }
    joblib.dump(artifact_bundle, MODEL_PATH)

    summary = {
        "version_tag": version_tag,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "selected_model": selected_name,
        "selection_criterion": "Highest weighted F1-score on stratified 20% hold-out test set",
        "dataset_summary": {
            "source_file": "backend/ml/dataset/synthetic_personnel_wellness.csv",
            "is_synthetic": True,
            "raw_rows": int(raw_rows),
            "duplicates_removed": int(duplicates_removed),
            "clean_rows": int(len(df)),
            "missing_values_imputed": missing_values_before,
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "class_distribution": y.value_counts().to_dict(),
        },
        "models_comparison": results,
        "selected_metrics": best,
        "disclaimer": (
            "Metrics reflect performance on a synthetic academic dataset. "
            "Model probabilities are NOT clinically validated diagnostic probabilities."
        ),
    }

    METRICS_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Training complete. Selected model: {selected_name} ({version_tag})")
    for r in results:
        print(
            f"  - {r['algorithm_name']}: Acc={r['accuracy']:.4f}, "
            f"Prec={r['precision_weighted']:.4f}, Rec={r['recall_weighted']:.4f}, "
            f"F1={r['f1_weighted']:.4f}, CV={r['cv_mean_accuracy']:.4f}"
        )
    return summary


if __name__ == "__main__":
    train_and_save()
