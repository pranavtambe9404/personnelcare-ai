"""Flask application factory for PersonnelCare AI."""

from __future__ import annotations

from flask import Flask, jsonify
from flask_cors import CORS

from app.config.settings import Config
from app.models import db
from app.routes.alerts import alerts_bp
from app.routes.analytics import analytics_bp
from app.routes.auth import auth_bp
from app.routes.ml import ml_bp
from app.routes.operations import operations_bp
from app.routes.personnel import personnel_bp
from app.routes.wellness import wellness_bp


def create_app() -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    db.init_app(app)

    # Register modular blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(personnel_bp)
    app.register_blueprint(operations_bp)
    app.register_blueprint(wellness_bp)
    app.register_blueprint(ml_bp)
    app.register_blueprint(alerts_bp)
    app.register_blueprint(analytics_bp)

    @app.get("/api/health")
    def health():
        return jsonify(
            {
                "status": "ok",
                "service": "PersonnelCare AI Backend",
                "database_mode": app.config.get("DATABASE_MODE"),
                "demo_data_only": True,
            }
        )

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"error": "Requested API endpoint was not found."}), 404

    @app.errorhandler(405)
    def handle_405(_err):
        return jsonify({"error": "HTTP method not allowed for this endpoint."}), 405

    @app.errorhandler(500)
    def handle_500(_err):
        db.session.rollback()
        return jsonify({"error": "An unexpected server error occurred."}), 500

    with app.app_context():
        db.create_all()

    return app
