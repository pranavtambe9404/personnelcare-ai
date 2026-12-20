# PersonnelCare AI — Database Design

The application uses **SQLAlchemy ORM** with full compatibility for **MySQL 8.0+** (`database/schema.sql`) and an automatic local **SQLite fallback** (`backend/instance/personnelcare.db`) when MySQL credentials are not configured in `.env`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| PERSONNEL : "links account"
    USERS ||--o{ PERSONNEL : "assigned officer"
    USERS ||--o{ WELFARE_ALERTS : "assigned to"
    USERS ||--o{ WELFARE_FOLLOWUPS : "authored by"
    USERS ||--o{ ACTIVITY_LOGS : "performed by"

    PERSONNEL ||--o{ DEPLOYMENTS : "has"
    PERSONNEL ||--o{ DUTY_SCHEDULES : "works"
    PERSONNEL ||--o{ LEAVE_HISTORY : "takes"
    PERSONNEL ||--o{ WELLNESS_SURVEYS : "submits"
    PERSONNEL ||--o{ PREDICTIONS : "evaluated by"
    PERSONNEL ||--o{ WELFARE_ALERTS : "triggers review"

    WELLNESS_SURVEYS ||--|{ WELLNESS_RESPONSES : "contains"
    MODEL_VERSIONS ||--o{ PREDICTIONS : "produces"
    PREDICTIONS ||--o{ WELFARE_ALERTS : "generates"
    WELFARE_ALERTS ||--o{ WELFARE_FOLLOWUPS : "tracks"

    USERS {
        int id PK
        string username UK
        string email UK
        string password_hash
        string full_name
        string role
        boolean is_active
        datetime last_login_at
    }

    PERSONNEL {
        int id PK
        string personnel_code UK
        int user_id FK
        string full_name
        string department
        string designation
        string age_range
        string gender "Excluded from ML"
        date joining_date
        string current_location
        int deployment_duration_months
        int assigned_officer_id FK
        string employment_status
    }

    DEPLOYMENTS {
        int id PK
        string deployment_code UK
        int personnel_id FK
        string location_label
        string deployment_type
        date start_date
        int duration_months
        string status
    }

    DUTY_SCHEDULES {
        int id PK
        string schedule_code UK
        int personnel_id FK
        date duty_date
        float total_duty_hours
        boolean is_night_shift
        float rest_period_hours
    }

    LEAVE_HISTORY {
        int id PK
        string leave_code UK
        int personnel_id FK
        string leave_type
        date start_date
        date end_date
        int leave_days
    }

    WELLNESS_SURVEYS {
        int id PK
        string survey_code UK
        int personnel_id FK
        float overall_wellness_score
        string stress_indicator_level
        boolean is_confidential
        text optional_comment
    }

    WELLNESS_RESPONSES {
        int id PK
        int survey_id FK
        string question_key
        int score "1 to 5"
    }

    MODEL_VERSIONS {
        int id PK
        string version_tag UK
        string algorithm_name
        float accuracy
        float f1_weighted
        text comparison_json
    }

    PREDICTIONS {
        int id PK
        int personnel_id FK
        int model_version_id FK
        string risk_category
        float prob_low
        float prob_moderate
        float prob_high
        text contributing_factors_json
    }

    WELFARE_ALERTS {
        int id PK
        string alert_code UK
        int personnel_id FK
        int prediction_id FK
        int assigned_officer_id FK
        string risk_category
        string status
    }

    WELFARE_FOLLOWUPS {
        int id PK
        int alert_id FK
        int officer_id FK
        string action_taken
        text follow_up_notes
        string status_after
    }

    ACTIVITY_LOGS {
        int id PK
        int user_id FK
        string action
        string entity_type
        text details
    }
```

## Table Summary
| # | Table | Purpose |
|---|-------|---------|
| 1 | `users` | Role-based authentication accounts (`admin`, `welfare_officer`, `personnel`) with hashed passwords |
| 2 | `personnel` | Fictional personnel master records & officer assignments |
| 3 | `deployments` | Deployment postings, types, and duration history |
| 4 | `duty_schedules` | Daily shift windows, duty hours, night-shift flags, and rest periods |
| 5 | `leave_history` | Approved/completed earned, casual, medical, and R&R leave records |
| 6 | `wellness_surveys` | Voluntary assessment headers with composite 0–100 wellness score |
| 7 | `wellness_responses` | Individual 1–5 Likert answers per survey question |
| 8 | `model_versions` | Trained ML model artifacts metadata and real hold-out evaluation metrics |
| 9 | `predictions` | Stored ML risk indicator outputs, probabilities, factors, and recommendations |
| 10 | `welfare_alerts` | Confidential human welfare review alerts triggered by concerning indicators |
| 11 | `welfare_followups` | Officer follow-up actions, notes, scheduled dates, and status changes |
| 12 | `activity_logs` | Security and action audit trail |
