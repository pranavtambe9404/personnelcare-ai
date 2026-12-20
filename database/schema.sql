-- ============================================================================
-- PersonnelCare AI — Relational Database Schema (MySQL 8.0+ Compatible)
-- Academic Decision-Support Prototype (Synthetic Demo Data Only)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS personnelcare_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE personnelcare_ai;

-- 1. Users (Authentication & RBAC)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('admin', 'welfare_officer', 'personnel') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_active (is_active)
) ENGINE=InnoDB;

-- 2. Personnel Records
CREATE TABLE IF NOT EXISTS personnel (
  id INT AUTO_INCREMENT PRIMARY KEY,
  personnel_code VARCHAR(32) NOT NULL UNIQUE,
  user_id INT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  department VARCHAR(80) NOT NULL,
  designation VARCHAR(80) NOT NULL,
  age_range VARCHAR(20) NOT NULL,
  gender VARCHAR(24) NULL COMMENT 'Optional; strictly excluded from automated risk scoring',
  joining_date DATE NOT NULL,
  current_location VARCHAR(120) NOT NULL,
  deployment_duration_months INT NOT NULL DEFAULT 0,
  duty_schedule_pattern VARCHAR(60) NOT NULL DEFAULT 'Rotating Day/Night',
  transfer_frequency_2yr INT NOT NULL DEFAULT 0,
  contact_email VARCHAR(120) NULL,
  contact_phone VARCHAR(32) NULL,
  employment_status ENUM('Active', 'On Leave', 'In Training', 'Inactive') NOT NULL DEFAULT 'Active',
  assigned_officer_id INT NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_personnel_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_personnel_officer FOREIGN KEY (assigned_officer_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_personnel_dept (department),
  INDEX idx_personnel_status (employment_status),
  INDEX idx_personnel_officer (assigned_officer_id)
) ENGINE=InnoDB;

-- 3. Deployments
CREATE TABLE IF NOT EXISTS deployments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  deployment_code VARCHAR(32) NOT NULL UNIQUE,
  personnel_id INT NOT NULL,
  location_label VARCHAR(120) NOT NULL,
  deployment_type ENUM('Field Duty', 'Border Outpost', 'Urban Security', 'Headquarters', 'Disaster Relief', 'Training Posting') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL,
  duration_months INT NOT NULL DEFAULT 1,
  status ENUM('Active', 'Completed', 'Scheduled') NOT NULL DEFAULT 'Active',
  notes TEXT NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_deployments_personnel FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  INDEX idx_deployments_personnel (personnel_id),
  INDEX idx_deployments_status (status)
) ENGINE=InnoDB;

-- 4. Duty Schedules
CREATE TABLE IF NOT EXISTS duty_schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  schedule_code VARCHAR(32) NOT NULL UNIQUE,
  personnel_id INT NOT NULL,
  duty_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  total_duty_hours DECIMAL(4,2) NOT NULL,
  is_night_shift BOOLEAN NOT NULL DEFAULT FALSE,
  rest_period_hours DECIMAL(4,2) NOT NULL DEFAULT 8.00,
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_duty_personnel FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  INDEX idx_duty_personnel_date (personnel_id, duty_date),
  INDEX idx_duty_night (is_night_shift)
) ENGINE=InnoDB;

-- 5. Leave History
CREATE TABLE IF NOT EXISTS leave_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  leave_code VARCHAR(32) NOT NULL UNIQUE,
  personnel_id INT NOT NULL,
  leave_type ENUM('Earned Leave', 'Casual Leave', 'Medical Leave', 'Family Emergency', 'Rest & Recuperation') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  leave_days INT NOT NULL,
  approval_status ENUM('Approved', 'Pending', 'Completed') NOT NULL DEFAULT 'Approved',
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_personnel FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  INDEX idx_leave_personnel (personnel_id),
  INDEX idx_leave_start (start_date)
) ENGINE=InnoDB;

-- 6. Wellness Surveys (Voluntary Assessment Headers)
CREATE TABLE IF NOT EXISTS wellness_surveys (
  id INT AUTO_INCREMENT PRIMARY KEY,
  survey_code VARCHAR(32) NOT NULL UNIQUE,
  personnel_id INT NOT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  overall_wellness_score DECIMAL(5,2) NOT NULL,
  stress_indicator_level ENUM('Low', 'Moderate', 'Elevated') NOT NULL,
  is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
  optional_comment TEXT NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_surveys_personnel FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  INDEX idx_surveys_personnel (personnel_id),
  INDEX idx_surveys_date (submitted_at)
) ENGINE=InnoDB;

-- 7. Wellness Responses (Individual 1-5 Scale Answers)
CREATE TABLE IF NOT EXISTS wellness_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  survey_id INT NOT NULL,
  question_key VARCHAR(48) NOT NULL,
  question_text VARCHAR(255) NOT NULL,
  score INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_responses_survey FOREIGN KEY (survey_id) REFERENCES wellness_surveys(id) ON DELETE CASCADE,
  CONSTRAINT chk_response_score CHECK (score BETWEEN 1 AND 5),
  INDEX idx_responses_survey (survey_id),
  INDEX idx_responses_key (question_key)
) ENGINE=InnoDB;

-- 8. Model Versions (ML Training History & Real Evaluation Metrics)
CREATE TABLE IF NOT EXISTS model_versions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  version_tag VARCHAR(40) NOT NULL UNIQUE,
  algorithm_name VARCHAR(80) NOT NULL,
  dataset_rows INT NOT NULL,
  train_rows INT NOT NULL,
  test_rows INT NOT NULL,
  accuracy DECIMAL(6,4) NOT NULL,
  precision_weighted DECIMAL(6,4) NOT NULL,
  recall_weighted DECIMAL(6,4) NOT NULL,
  f1_weighted DECIMAL(6,4) NOT NULL,
  cv_mean_accuracy DECIMAL(6,4) NULL,
  confusion_matrix_json TEXT NOT NULL,
  feature_importances_json TEXT NOT NULL,
  comparison_json TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  trained_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 9. Predictions (ML Risk Indicator Outputs)
CREATE TABLE IF NOT EXISTS predictions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  personnel_id INT NOT NULL,
  model_version_id INT NULL,
  model_version_tag VARCHAR(40) NOT NULL,
  risk_category ENUM('Low Risk Indicator', 'Moderate Risk Indicator', 'High Risk Indicator') NOT NULL,
  prob_low DECIMAL(5,4) NOT NULL,
  prob_moderate DECIMAL(5,4) NOT NULL,
  prob_high DECIMAL(5,4) NOT NULL,
  input_features_json TEXT NOT NULL,
  contributing_factors_json TEXT NOT NULL,
  recommendations_json TEXT NOT NULL,
  predicted_by_user_id INT NULL,
  predicted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_predictions_personnel FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  CONSTRAINT fk_predictions_model FOREIGN KEY (model_version_id) REFERENCES model_versions(id) ON DELETE SET NULL,
  CONSTRAINT fk_predictions_user FOREIGN KEY (predicted_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_predictions_personnel (personnel_id),
  INDEX idx_predictions_category (risk_category),
  INDEX idx_predictions_date (predicted_at)
) ENGINE=InnoDB;

-- 10. Welfare Alerts
CREATE TABLE IF NOT EXISTS welfare_alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alert_code VARCHAR(32) NOT NULL UNIQUE,
  personnel_id INT NOT NULL,
  prediction_id INT NULL,
  risk_category ENUM('Low Risk Indicator', 'Moderate Risk Indicator', 'High Risk Indicator') NOT NULL,
  description TEXT NOT NULL,
  assigned_officer_id INT NULL,
  status ENUM('New', 'Under Review', 'Follow-up Scheduled', 'Resolved') NOT NULL DEFAULT 'New',
  priority ENUM('Standard', 'Elevated', 'Urgent Review') NOT NULL DEFAULT 'Elevated',
  alert_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_alerts_personnel FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  CONSTRAINT fk_alerts_prediction FOREIGN KEY (prediction_id) REFERENCES predictions(id) ON DELETE SET NULL,
  CONSTRAINT fk_alerts_officer FOREIGN KEY (assigned_officer_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_alerts_status (status),
  INDEX idx_alerts_officer (assigned_officer_id),
  INDEX idx_alerts_risk (risk_category)
) ENGINE=InnoDB;

-- 11. Welfare Follow-ups
CREATE TABLE IF NOT EXISTS welfare_followups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alert_id INT NOT NULL,
  officer_id INT NOT NULL,
  action_taken VARCHAR(160) NOT NULL,
  follow_up_notes TEXT NOT NULL,
  scheduled_date DATE NULL,
  status_after ENUM('New', 'Under Review', 'Follow-up Scheduled', 'Resolved') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_followups_alert FOREIGN KEY (alert_id) REFERENCES welfare_alerts(id) ON DELETE CASCADE,
  CONSTRAINT fk_followups_officer FOREIGN KEY (officer_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_followups_alert (alert_id)
) ENGINE=InnoDB;

-- 12. Activity / Audit Logs
CREATE TABLE IF NOT EXISTS activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(40) NULL,
  details TEXT NULL,
  ip_address VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_logs_action (action),
  INDEX idx_logs_created (created_at)
) ENGINE=InnoDB;
