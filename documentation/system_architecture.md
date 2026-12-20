# PersonnelCare AI — System Architecture & Diagrams

## 1. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React + Vite + Tailwind + Recharts)"]
        UI_Admin["Admin Portal"]
        UI_Officer["Welfare Officer Portal"]
        UI_Personnel["Personnel Portal"]
    end

    subgraph API["Backend (Python Flask REST API)"]
        Auth["Auth & RBAC (JWT + Werkzeug)"]
        Routes["Modular Blueprints"]
        ML_Svc["ML Service (predict.py)"]
        PDF_Svc["PDF Service (ReportLab)"]
    end

    subgraph ML["AI/ML Pipeline (Scikit-learn)"]
        CSV["Synthetic CSV Dataset\n(2,200 rows)"]
        Train["train_model.py\n(LR vs RF Comparison)"]
        Artifact["selected_model.joblib\nmodel_metrics.json"]
    end

    subgraph DB["Relational Database (SQLAlchemy ORM)"]
        MySQL["MySQL 8.0+\n(Production Config)"]
        SQLite["SQLite Local Fallback\n(Dev Default)"]
    end

    Client -->|"HTTP / JSON + Bearer JWT"| Auth
    Auth --> Routes
    Routes --> ML_Svc
    Routes --> PDF_Svc
    Routes --> DB
    CSV --> Train
    Train --> Artifact
    Artifact --> ML_Svc
```

## 2. Use Case Diagram

```mermaid
flowchart LR
    Admin(["Administrator"])
    Officer(["Welfare Officer"])
    Personnel(["Personnel"])

    subgraph System["PersonnelCare AI"]
        UC1["Authenticate & Manage Sessions"]
        UC2["Manage Personnel Records"]
        UC3["Manage Deployments, Duties & Leave"]
        UC4["Run AI Stress Indicator Predictions"]
        UC5["Compare ML Models & Retrain"]
        UC6["Manage Welfare Alerts & Assign Officers"]
        UC7["Record Follow-up Actions & Notes"]
        UC8["View Aggregate Analytics & Export PDF"]
        UC9["Submit Voluntary Wellness Survey"]
        UC10["View Personal History & Resources"]
        UC11["Manage User Accounts & Audit Logs"]
    end

    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC4
    Admin --> UC5
    Admin --> UC6
    Admin --> UC8
    Admin --> UC11

    Officer --> UC1
    Officer --> UC4
    Officer --> UC6
    Officer --> UC7
    Officer --> UC8

    Personnel --> UC1
    Personnel --> UC9
    Personnel --> UC10
```

## 3. Data Flow Diagram (Level 1)

```mermaid
flowchart TD
    P["Personnel"] -->|"Voluntary 1-5 Survey"| S1["Wellness Survey Processor"]
    A["Administrator"] -->|"Roster / Duty / Leave Inputs"| S2["Operations Manager"]
    S1 --> D1[("wellness_surveys &\nwellness_responses")]
    S2 --> D2[("personnel, deployments,\nduty_schedules, leave_history")]

    D1 --> S3["Feature Derivation Engine"]
    D2 --> S3
    S3 --> S4["ML Inference Engine\n(POST /api/predict)"]
    M[("Joblib Model Artifact")] --> S4

    S4 --> D3[("predictions")]
    S4 -->|"Concerning Indicator"| S5["Alert Manager"]
    S5 --> D4[("welfare_alerts &\nwelfare_followups")]

    O["Welfare Officer"] -->|"Supportive Review & Notes"| S5
    D1 --> S6["Analytics & PDF Engine"]
    D2 --> S6
    D3 --> S6
    D4 --> S6
    S6 -->|"Charts / Aggregate PDF"| A
    S6 -->|"Assigned Analytics / PDF"| O
```

## 4. Machine Learning Workflow Diagram

```mermaid
flowchart TD
    A["Synthetic Dataset Generation\n(2,200 simulated rows, 11 non-protected features)"] --> B["Duplicate Removal\n(drop_duplicates on record_id)"]
    B --> C["Stratified Train/Test Split\n(80% Train / 20% Hold-out Test)"]
    C --> D["Pipeline Preprocessing (No Data Leakage)\nMedian Imputation + StandardScaler (for LR)"]
    D --> E1["Logistic Regression\n(class_weight='balanced')"]
    D --> E2["Random Forest Classifier\n(220 trees, balanced_subsample)"]
    E1 --> F["5-Fold Stratified Cross-Validation\n& Test Evaluation (Acc, P, R, F1, CM)"]
    E2 --> F
    F --> G["Model Selection\n(Highest Weighted F1-Score)"]
    G --> H["Persist with Joblib\nselected_model.joblib + model_metrics.json"]
    H --> I["Flask Endpoint: POST /api/predict\n+ Local Explainability + Non-Diagnostic Recs"]
```
