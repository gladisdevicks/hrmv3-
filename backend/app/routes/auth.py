from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token, jwt_required, get_jwt_identity, get_jwt
)
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime
from app.models import User, Employee

auth_bp = Blueprint('auth', __name__)


def _make_token(user):
    token = create_access_token(
        identity=str(user.uid),
        additional_claims={'role': user.role, 'email': user.email}
    )
    return token


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400
    email = (data.get('email') or '').strip().lower()
    pwd = data.get('password', '')

    if not email or not pwd:
        return jsonify({'error': 'Email and password are required'}), 400

    # Check allowed domain from settings
    from app.routes.settings import load_settings
    _settings = load_settings()
    _domain = (_settings.get('allowed_domain') or '').strip().lower()
    if _domain and not email.endswith('@' + _domain):
        return jsonify({'error': f'Only @{_domain} email addresses are allowed'}), 403

    user = User.objects(email=email, is_active=True).first()
    if not user or not check_password_hash(user.password_hash, pwd):
        return jsonify({'error': 'Invalid credentials'}), 401

    user.last_login = datetime.utcnow()
    user.save()

    emp = Employee.objects(user_uid=user.uid).first()
    return jsonify({
        'access_token': _make_token(user),
        'user': {
            'id': user.uid,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'role': user.role,
            'employee_id': emp.uid if emp else None
        }
    }), 200


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    uid = int(get_jwt_identity())
    user = User.objects(uid=uid).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    emp = Employee.objects(user_uid=uid).first()
    d = user.to_dict()
    if emp:
        d['employee_id'] = emp.uid
    return jsonify(d), 200


@auth_bp.route('/change-password', methods=['POST'])
@jwt_required()
def change_password():
    uid = int(get_jwt_identity())
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400
    user = User.objects(uid=uid).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    if not check_password_hash(user.password_hash, data.get('current_password', '')):
        return jsonify({'error': 'Current password is incorrect'}), 400
    new_pwd = data.get('new_password', '')
    if len(new_pwd) < 6:
        return jsonify({'error': 'New password must be at least 6 characters'}), 400
    user.password_hash = generate_password_hash(new_pwd)
    user.save()
    return jsonify({'message': 'Password changed'}), 200


@auth_bp.route('/users', methods=['GET'])
@jwt_required()
def get_users():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    return jsonify([u.to_dict() for u in User.objects.all()]), 200


@auth_bp.route('/users', methods=['POST'])
@jwt_required()
def create_user():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    data = request.get_json()
    if not data or not data.get('email'):
        return jsonify({'error': 'Email is required'}), 400
    email = data['email'].strip().lower()

    from app.routes.settings import load_settings
    _settings = load_settings()
    _domain = (_settings.get('allowed_domain') or '').strip().lower()
    if _domain and not email.endswith('@' + _domain):
        return jsonify({'error': f'Only @{_domain} email addresses are allowed'}), 400
    
    if User.objects(email=email).first():
        return jsonify({'error': 'Email already exists'}), 400
    user = User(
        username=data.get('username', email.split('@')[0]),
        email=email,
        password_hash=generate_password_hash(data.get('password', 'HRMPass@123')),
        role=data.get('role', 'employee'),
        first_name=data.get('first_name', ''),
        last_name=data.get('last_name', '')
    )
    user.save()
    return jsonify(user.to_dict()), 201


@auth_bp.route('/users/<int:uid>', methods=['PUT'])
@jwt_required()
def update_user(uid):
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    user = User.objects(uid=uid).first()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    data = request.get_json()
    for f in ('first_name', 'last_name', 'role', 'is_active'):
        if f in data:
            setattr(user, f, data[f])
    if 'password' in data:
        user.password_hash = generate_password_hash(data['password'])
    user.save()
    return jsonify(user.to_dict()), 200


@auth_bp.route('/permissions', methods=['GET'])
@jwt_required()
def permissions():
    claims = get_jwt()
    role = claims.get('role', 'employee')
    perms = {
        'admin': ['all'],
        'hr': [
            'employees', 'attendance', 'leave', 'payroll', 'recruitment',
            'onboarding', 'training', 'documents', 'helpdesk', 'assets',
            'expenses', 'performance'
        ],
        'manager': ['employees_read', 'attendance', 'leave_approve', 'performance'],
        'employee': ['attendance_self', 'leave_self', 'payroll_self', 'helpdesk_self']
    }
    return jsonify({'role': role, 'permissions': perms.get(role, [])}), 200


@auth_bp.route('/permissions/me', methods=['GET'])
@jwt_required()
def my_permissions():
    return permissions()