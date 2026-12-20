"""Authentication & User Management blueprint."""

from __future__ import annotations

from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from app.models import User, db
from app.utils.security import (
    create_access_token,
    log_activity,
    roles_required,
    safe_str,
    token_required,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    identifier = safe_str(data.get("username") or data.get("email"), 120)
    password = str(data.get("password") or "")

    if not identifier or not password:
        return jsonify({"error": "Please enter both username/email and password."}), 400

    user = User.query.filter(
        (User.username == identifier) | (User.email == identifier.lower())
    ).first()

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid credentials. Please check your username and password."}), 401

    if not user.is_active:
        return jsonify({"error": "This account has been deactivated. Contact an administrator."}), 403

    user.last_login_at = datetime.now(timezone.utc)
    db.session.commit()

    token = create_access_token(user)
    log_activity("LOGIN", "user", user.id, f"{user.username} logged in ({user.role})", user_id=user.id)

    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.post("/auth/logout")
@token_required
def logout():
    user: User = g.current_user
    log_activity("LOGOUT", "user", user.id, f"{user.username} logged out", user_id=user.id)
    return jsonify({"message": "Logged out successfully."})


@auth_bp.get("/auth/me")
@token_required
def me():
    return jsonify({"user": g.current_user.to_dict()})


@auth_bp.get("/users")
@roles_required("admin")
def list_users():
    role = safe_str(request.args.get("role"), 32)
    q = User.query
    if role:
        q = q.filter_by(role=role)
    users = q.order_by(User.created_at.desc()).all()
    return jsonify({"users": [u.to_dict() for u in users]})


@auth_bp.get("/users/officers")
@roles_required("admin", "welfare_officer")
def list_officers():
    officers = (
        User.query.filter(User.role == "welfare_officer", User.is_active.is_(True))
        .order_by(User.full_name.asc())
        .all()
    )
    return jsonify(
        {
            "officers": [
                {"id": o.id, "full_name": o.full_name, "email": o.email, "username": o.username}
                for o in officers
            ]
        }
    )


@auth_bp.post("/users")
@roles_required("admin")
def create_user():
    data = request.get_json(silent=True) or {}
    username = safe_str(data.get("username"), 64).lower()
    email = safe_str(data.get("email"), 120).lower()
    full_name = safe_str(data.get("full_name"), 120)
    role = safe_str(data.get("role"), 32)
    password = str(data.get("password") or "")

    if not username or not email or not full_name or len(password) < 6:
        return jsonify({"error": "Username, email, full name, and password (6+ chars) are required."}), 400
    if role not in ("admin", "welfare_officer", "personnel"):
        return jsonify({"error": "Invalid role. Choose admin, welfare_officer, or personnel."}), 400
    if User.query.filter((User.username == username) | (User.email == email)).first():
        return jsonify({"error": "A user with that username or email already exists."}), 409

    user = User(
        username=username,
        email=email,
        full_name=full_name,
        role=role,
        password_hash=generate_password_hash(password),
        is_active=True,
    )
    db.session.add(user)
    db.session.commit()
    log_activity("CREATE_USER", "user", user.id, f"Created user {username} with role {role}")
    return jsonify({"user": user.to_dict()}), 201


@auth_bp.put("/users/<int:user_id>")
@roles_required("admin")
def update_user(user_id: int):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    if "full_name" in data and safe_str(data["full_name"]):
        user.full_name = safe_str(data["full_name"], 120)
    if "role" in data and data["role"] in ("admin", "welfare_officer", "personnel"):
        user.role = data["role"]
    if "is_active" in data:
        user.is_active = bool(data["is_active"])
    if data.get("password"):
        if len(str(data["password"])) < 6:
            return jsonify({"error": "Password must be at least 6 characters."}), 400
        user.password_hash = generate_password_hash(str(data["password"]))

    db.session.commit()
    log_activity("UPDATE_USER", "user", user.id, f"Updated user {user.username}")
    return jsonify({"user": user.to_dict()})
