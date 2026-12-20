"""Authentication, RBAC, validation, and audit logging helpers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Callable

import jwt
from flask import current_app, g, jsonify, request
from app.models import ActivityLog, User, db


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(hours=current_app.config.get("JWT_EXP_HOURS", 12))
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "username": user.username,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET_KEY"], algorithm="HS256")


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, current_app.config["JWT_SECRET_KEY"], algorithms=["HS256"])


def token_required(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        token = None
        if auth_header.startswith("Bearer "):
            token = auth_header[7:].strip()
        if not token:
            return jsonify({"error": "Authentication required. Missing bearer token."}), 401
        try:
            payload = decode_access_token(token)
            user_id = int(payload["sub"])
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Session expired. Please sign in again."}), 401
        except (jwt.InvalidTokenError, KeyError, ValueError):
            return jsonify({"error": "Invalid authentication token."}), 401

        user = db.session.get(User, user_id)
        if not user or not user.is_active:
            return jsonify({"error": "Account is inactive or not found."}), 401

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def roles_required(*allowed_roles: str) -> Callable:
    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        @token_required
        def wrapper(*args, **kwargs):
            user: User = g.current_user
            if user.role not in allowed_roles:
                return jsonify({"error": "Access denied. Insufficient role permissions."}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def log_activity(
    action: str,
    entity_type: str,
    entity_id: str | int | None = None,
    details: str | None = None,
    user_id: int | None = None,
) -> None:
    try:
        uid = user_id
        if uid is None and hasattr(g, "current_user") and g.current_user is not None:
            uid = g.current_user.id
        entry = ActivityLog(
            user_id=uid,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            details=details,
            ip_address=request.remote_addr if request else None,
        )
        db.session.add(entry)
        db.session.commit()
    except Exception:
        db.session.rollback()


def parse_iso_date(value: str | None):
    if not value:
        return None
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def safe_str(val: object, max_len: int = 255) -> str:
    if val is None:
        return ""
    return str(val).strip()[:max_len]
