# PersonnelCare AI
### AI-Based Predictive Personnel Stress and Welfare Monitoring System for Uniformed Forces

> **Academic Decision-Support Prototype:** All personnel records, deployments, duty schedules, survey responses, and machine learning training data in this repository are **100% synthetic/fictional demonstration data**. PersonnelCare AI does **not** diagnose mental illness, replace licensed psychological care, automate disciplinary action, or represent actual CAPF or Armed Forces personnel.

---

## 1. Key Features & Modules
- **Role-Based Access Control (RBAC)** with Werkzeug password hashing & JWT sessions across three portals:
  - **Administrator**: Overall dashboard, personnel CRUD, deployments, duty schedules, leave history, wellness monitoring (free-text notes masked), AI prediction console & model comparison/retraining, welfare alerts, filterable analytics + PDF export, user management, and audit logs.
  - **Welfare Officer**: Assigned cases dashboard, confidential review alerts, follow-up action logging, AI predictions, wellness analytics & PDF export.
  - **Personnel**: Personal wellness dashboard, profile (editable permitted contact fields), voluntary 8-item 5-point wellness assessment, private assessment history, and wellness support resources.
- **Real Machine Learning Pipeline** (`backend/ml/`):
  - Synthetic dataset generator (`2,215` raw rows with injected missing cells & duplicates for preprocessing verification)
  - Strict leak-free Scikit-learn Pipelines (median imputation, duplicate removal, StandardScaler for Logistic Regression, stratified 80/20 split, 5-fold stratified cross-validation)
  - Actual model comparison: **Logistic Regression** vs. **Random Forest Classifier** (selected by weighted F1-score, persisted with Joblib)
  - Explainable local factor contributions & non-diagnostic welfare recommendations via `POST /api/predict`
  - Protected demographic attributes (e.g., gender, age) are **strictly excluded** from risk scoring.
- **Interactive Analytics & PDF Reporting**:
  - 6+ database-driven Recharts visualizations with soft pastel light theme (`#FFFFFF`, `#F8FAFC`, `#F0F7FF`, `#4A90E2`, `#52B788`)
  - Privacy-preserving aggregate PDF export powered by **ReportLab** (embedded vector charts, summary KPIs, department breakdown, model performance snapshot)
- **Dual Database Support**:
  - Full **MySQL 8.0+** relational schema in `database/schema.sql`
  - Automatic **SQLite local development fallback** (`backend/instance/personnelcare.db`) when `DATABASE_URL` is not set in `.env`.

---

## 2. Project Structure
```text
personnelcare-ai/
├── frontend/                  # React 19 + Vite + Tailwind CSS + Recharts
│   └── src/
│       ├── components/        # StatCard, Risk/Status/Role/Demo badges
│       ├── context/           # AuthContext (JWT session handling)
│       ├── layouts/           # Responsive light-theme DashboardLayout
│       ├── pages/             # Admin, Officer, Personnel & ML pages
│       └── services/          # Axios API client
├── backend/
│   ├── app/
│   │   ├── config/            # Environment & MySQL/SQLite config
│   │   ├── models/            # 12 SQLAlchemy ORM tables
│   │   ├── routes/            # Modular REST blueprints
│   │   ├── services/          # ML inference bridge & ReportLab PDF service
│   │   └── utils/             # JWT auth, RBAC decorators, audit logger
│   ├── ml/
│   │   ├── dataset/           # Synthetic CSV + dataset documentation JSON
│   │   ├── artifacts/         # Joblib model + real metrics JSON
│   │   ├── generate_dataset.py
│   │   ├── train_model.py
│   │   └── predict.py
│   ├── requirements.txt
│   └── run.py
├── database/
│   ├── schema.sql             # MySQL 8.0+ DDL (12 tables)
│   └── seed_data.py           # Seeds 40 fictional personnel + real ML predictions
├── documentation/
│   ├── project_overview.md
│   ├── system_architecture.md # Mermaid architecture, use-case, DFD & ML diagrams
│   ├── database_design.md     # Mermaid ER diagram & schema dictionary
│   ├── api_documentation.md
│   └── testing_report.md
├── .env.example
└── README.md
```

---

## 3. Local Development Setup

### Prerequisites
- Python 3.10+ (tested on Python 3.14)
- Node.js 18+ and npm
- *(Optional)* MySQL 8.0+ server — if unavailable, the app automatically falls back to SQLite.

### Step 1: Configure Environment
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```
To connect to MySQL instead of SQLite:
1. Run `database/schema.sql` in MySQL Workbench / CLI.
2. Set `DATABASE_URL=mysql+pymysql://user:password@localhost:3306/personnelcare_ai` inside `.env`.

### Step 2: Backend Setup, ML Training & Database Seeding
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements.txt

# Generate synthetic dataset & train/compare ML models
backend\.venv\Scripts\python.exe backend\ml\generate_dataset.py
backend\.venv\Scripts\python.exe backend\ml\train_model.py

# Seed 40 fictional personnel, surveys, real ML predictions & demo accounts
backend\.venv\Scripts\python.exe database\seed_data.py

# Start Flask API on http://localhost:5000
backend\.venv\Scripts\python.exe backend\run.py
```

### Step 3: Frontend Setup
In a separate terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

---

## 4. Local Demo Credentials (Development Only)
| Role | Username | Password | Access |
|------|----------|----------|--------|
| Administrator | `admin` | `Admin@123` | Full system access, ML retraining, user management |
| Welfare Officer | `officer` | `Officer@123` | Assigned cases, alerts, follow-ups, analytics & PDF |
| Welfare Officer (2) | `officer2` | `Officer@123` | Secondary officer portfolio |
| Personnel | `personnel` | `Personnel@123` | Own dashboard, voluntary survey, history & resources |

> Passwords are stored exclusively as Werkzeug cryptographic hashes in the database. Replace default secrets and demo credentials before any non-local deployment.

---

## 5. Limitations & Future Enhancements
- **Synthetic Data**: Dataset labels are generated from a documented weighted composite risk index with Gaussian noise for software demonstration. Real-world deployment would require ethically approved, anonymized longitudinal data and clinical oversight.
- **Database Fallback**: Local environment runs SQLite fallback by default when MySQL is absent; MySQL DDL is validated in `database/schema.sql`.
- **Future Enhancements**: Two-factor authentication (2FA), SHAP/LIME explainability plots, encrypted-at-rest free-text survey comments, multilingual survey support, and scheduled anonymized quarterly PDF digests.

---

## 6. Additional Documentation
- [Project Overview](documentation/project_overview.md)
- [System Architecture & Diagrams](documentation/system_architecture.md)
- [Database Design & ER Diagram](documentation/database_design.md)
- [REST API Documentation](documentation/api_documentation.md)
- [Testing & Verification Report](documentation/testing_report.md)
