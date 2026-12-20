"""Application configuration with MySQL support and SQLite local fallback."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent

load_dotenv(ROOT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-personnelcare-ai-secret-key-change-in-prod")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-personnelcare-jwt-secret-change-in-prod")
    JWT_EXP_HOURS = int(os.getenv("JWT_EXP_HOURS", "12"))

    _raw_db_url = os.getenv("DATABASE_URL", "").strip()
    if _raw_db_url:
        SQLALCHEMY_DATABASE_URI = _raw_db_url
        DATABASE_MODE = "mysql" if "mysql" in _raw_db_url.lower() else "custom"
    else:
        _sqlite_path = BASE_DIR / "instance" / "personnelcare.db"
        _sqlite_path.parent.mkdir(parents=True, exist_ok=True)
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{_sqlite_path.as_posix()}"
        DATABASE_MODE = "sqlite_fallback"

    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
    }

    _cors_raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
    )
    CORS_ORIGINS = [o.strip() for o in _cors_raw.split(",") if o.strip()]
    JSON_SORT_KEYS = False
