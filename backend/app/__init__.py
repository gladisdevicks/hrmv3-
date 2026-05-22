from flask import Flask
from flask_mongoengine import MongoEngine
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_mail import Mail
import os

db  = MongoEngine()
jwt = JWTManager()
mail = Mail()

def create_app(config_name=None):
    app = Flask(__name__)

    env = config_name or os.getenv('FLASK_ENV', 'development')
    from app.config import config
    app.config.from_object(config.get(env, config['default']))

    os.makedirs(app.config.get('UPLOAD_FOLDER', 'uploads'), exist_ok=True)

    db.init_app(app)
    jwt.init_app(app)

    @jwt.user_identity_loader
    def user_identity_lookup(identity):
        return identity

    @jwt.user_lookup_loader
    def user_lookup_callback(_jwt_header, jwt_data):
        return jwt_data["sub"]

    mail.init_app(app)
    CORS(app,
         origins=['http://localhost:5500', 'http://127.0.0.1:5500',
                  'http://localhost:3000'],
         supports_credentials=True,
         allow_headers=['Content-Type', 'Authorization'],
         methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'])

    # Register blueprints
    from app.routes.auth        import auth_bp
    from app.routes.employees   import employees_bp
    from app.routes.attendance  import attendance_bp
    from app.routes.leave       import leave_bp
    from app.routes.payroll     import payroll_bp
    from app.routes.performance import performance_bp
    from app.routes.recruitment import recruitment_bp
    from app.routes.onboarding  import onboarding_bp
    from app.routes.training    import training_bp
    from app.routes.documents   import documents_bp
    from app.routes.helpdesk    import helpdesk_bp
    from app.routes.assets      import assets_bp
    from app.routes.expenses    import expenses_bp
    from app.routes.dashboard   import dashboard_bp
    from app.routes.settings    import settings_bp

    app.register_blueprint(auth_bp,        url_prefix='/api/auth')
    app.register_blueprint(employees_bp,   url_prefix='/api/employees')
    app.register_blueprint(attendance_bp,  url_prefix='/api/attendance')
    app.register_blueprint(leave_bp,       url_prefix='/api/leave')
    app.register_blueprint(payroll_bp,     url_prefix='/api/payroll')
    app.register_blueprint(performance_bp, url_prefix='/api/performance')
    app.register_blueprint(recruitment_bp, url_prefix='/api/recruitment')
    app.register_blueprint(onboarding_bp,  url_prefix='/api/onboarding')
    app.register_blueprint(training_bp,    url_prefix='/api/training')
    app.register_blueprint(documents_bp,   url_prefix='/api/documents')
    app.register_blueprint(helpdesk_bp,    url_prefix='/api/helpdesk')
    app.register_blueprint(assets_bp,      url_prefix='/api/assets')
    app.register_blueprint(expenses_bp,    url_prefix='/api/expenses')
    app.register_blueprint(dashboard_bp,   url_prefix='/api/dashboard')
    app.register_blueprint(settings_bp,    url_prefix='/api/settings')

    from flask import send_from_directory
    @app.route('/uploads/<path:filename>')
    def uploaded_file(filename):
        return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

    @app.route('/api/health')
    def health():
        return {'status': 'ok', 'version': '1.0.0'}

    return app
