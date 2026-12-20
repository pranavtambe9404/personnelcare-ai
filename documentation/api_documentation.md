# PersonnelCare AI — REST API Documentation

Base URL: `http://localhost:5000/api`  
Authentication: `Authorization: Bearer <JWT_TOKEN>`

## Health & System
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/health` | Public | Server status & active database mode (`mysql` or `sqlite_fallback`) |
| GET | `/settings/info` | Admin, Officer | System metadata, DB mode, ethical disclaimers |
| GET | `/activity-logs` | Admin | Audit log trail (latest 100 actions) |

## Authentication & Users
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/auth/login` | Public | Verify credentials and return JWT + user profile |
| POST | `/auth/logout` | Authenticated | Record logout event |
| GET | `/auth/me` | Authenticated | Return current logged-in user |
| GET | `/users` | Admin | List all user accounts |
| GET | `/users/officers` | Admin, Officer | List active Welfare Officers |
| POST | `/users` | Admin | Create new user account |
| PUT | `/users/:id` | Admin | Update user role, status, or password |

## Personnel Management
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/personnel` | Admin, Officer | Search, filter, paginate personnel (officers see assigned only) |
| GET | `/personnel/me` | Authenticated | View own linked personnel profile |
| PUT | `/personnel/me` | Authenticated | Update permitted contact fields |
| GET | `/personnel/:id` | Admin, Officer | Detailed view with deployments, duties, leaves, predictions |
| POST | `/personnel` | Admin | Create personnel record |
| PUT | `/personnel/:id` | Admin | Update personnel record |
| DELETE | `/personnel/:id?mode=deactivate\|permanent` | Admin | Deactivate or permanently delete record |

## Operational Workload
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET / POST / PUT | `/deployments`, `/deployments/:id` | Admin (write), Officer (read assigned) | Manage deployments |
| GET / POST | `/duty-schedules` | Admin (write), Officer (read assigned) | Manage duty schedules & night shifts |
| GET / POST | `/leave-history` | Admin (write), Officer (read assigned) | Manage leave records |

## Wellness Assessment
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/wellness/questions` | Authenticated | Retrieve 8-item voluntary 1–5 questionnaire |
| GET | `/wellness/resources` | Authenticated | General wellness & support resources |
| POST | `/wellness/submit` | Authenticated | Submit voluntary survey, score, and refresh ML indicator |
| GET | `/wellness/my-history` | Authenticated | Retrieve only own submitted surveys |
| GET | `/wellness/surveys` | Admin, Officer | List surveys (free-text notes masked for Admin) |

## AI / Machine Learning
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/predict` | Admin, Officer | Validate features, run trained model, return probabilities + explainability + recommendations |
| GET | `/predictions` | Admin, Officer | List stored predictions |
| GET | `/predictions/features/:personnel_id` | Admin, Officer | Auto-derive 11 model input features from DB records |
| GET | `/ml/metrics` | Admin, Officer | Return real evaluation metrics, LR vs RF comparison, confusion matrix |
| POST | `/ml/retrain` | Admin | Retrain and re-evaluate models, update Joblib artifact |

## Welfare Alerts & Follow-ups
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/alerts` | Admin, Officer | Search/filter welfare alerts |
| GET / PUT | `/alerts/:id` | Admin, Officer | View, assign officer (Admin), update status |
| POST | `/alerts/:id/followups` | Admin, Officer | Record supportive action & follow-up note |
| GET | `/alerts/followups/all` | Admin, Officer | Chronological follow-up log |

## Dashboards, Analytics & PDF Reports
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/dashboard/admin` | Admin | Aggregate KPIs, 6 chart datasets, recent alerts, audit logs |
| GET | `/dashboard/officer` | Officer | Assigned portfolio KPIs, charts, alerts |
| GET | `/dashboard/personnel` | Personnel | Own personal dashboard & wellness trend |
| GET | `/analytics/overview` | Admin, Officer | Filterable analytics (`department`, `deployment_status`, `risk_category`, `days`) |
| GET | `/analytics/export-pdf` | Admin, Officer | Download aggregate ReportLab PDF report |
