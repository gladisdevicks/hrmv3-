from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from werkzeug.security import generate_password_hash
from mongoengine.errors import NotUniqueError
from datetime import datetime
from app.models import Employee, User, Department, Designation

employees_bp = Blueprint('employees', __name__)


def _int(v, default=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return default


def _date(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, '%Y-%m-%d')
    except (ValueError, TypeError):
        return None


@employees_bp.route('', methods=['GET'])
@jwt_required()
def list_employees():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())

    q = Employee.objects
    if role == 'employee':
        q = q.filter(user_uid=uid)

    search = request.args.get('search', '').strip()
    if search:
        import re
        rx = re.compile(re.escape(search), re.IGNORECASE)
        q = q.filter(__raw__={'$or': [
            {'first_name': rx},
            {'last_name': rx},
            {'email': rx},
            {'employee_id': rx}
        ]})

    dept = request.args.get('department_id')
    if dept:
        q = q.filter(department_id=_int(dept))

    status = request.args.get('status')
    if status:
        q = q.filter(status=status)

    page = _int(request.args.get('page', 1), 1)
    per_page = _int(request.args.get('per_page', 20), 20)
    total = q.count()
    emps = q.skip((page - 1) * per_page).limit(per_page)

    return jsonify({
        'employees': [e.to_dict() for e in emps],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    }), 200


@employees_bp.route('/stats', methods=['GET'])
@jwt_required()
def stats():
    total = Employee.objects.count()
    active = Employee.objects(status='active').count()
    by_dept = []
    for dept in Department.objects(is_active=True):
        cnt = Employee.objects(department_id=dept.uid, status='active').count()
        by_dept.append({'department': dept.name, 'count': cnt})
    by_type = [
        {'type': t, 'count': Employee.objects(employment_type=t, status='active').count()}
        for t in ['full_time', 'part_time', 'contract']
    ]
    return jsonify({'total': total, 'active': active, 'total_active': active, 'by_department': by_dept, 'by_type': by_type}), 200


@employees_bp.route('/departments', methods=['GET'])
@jwt_required()
def get_departments():
    depts = Department.objects(is_active=True)
    result = []
    for d in depts:
        dd = d.to_dict()
        dd['employee_count'] = Employee.objects(department_id=d.uid, status='active').count()
        result.append(dd)
    return jsonify(result), 200


@employees_bp.route('/departments', methods=['POST'])
@jwt_required()
def create_department():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('name'):
        return jsonify({'error': 'name is required'}), 400
    dept = Department(
        name=data['name'],
        code=data.get('code'),
        description=data.get('description')
    )
    dept.save()
    return jsonify(dept.to_dict()), 201


@employees_bp.route('/departments/<int:did>', methods=['PUT'])
@jwt_required()
def update_department(did):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    dept = Department.objects(uid=did).first()
    if not dept:
        return jsonify({'error': 'Department not found'}), 404
    data = request.get_json()
    for f in ('name', 'code', 'description', 'is_active'):
        if f in data:
            setattr(dept, f, data[f])
    dept.save()
    return jsonify(dept.to_dict()), 200


@employees_bp.route('/designations', methods=['GET'])
@jwt_required()
def get_designations():
    dept_id = request.args.get('department_id')
    q = Designation.objects(is_active=True)
    if dept_id:
        q = q.filter(department_id=_int(dept_id))
    return jsonify([d.to_dict() for d in q]), 200


@employees_bp.route('/designations', methods=['POST'])
@jwt_required()
def create_designation():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('name'):
        return jsonify({'error': 'name is required'}), 400
    desig = Designation(
        name=data['name'],
        department_id=data.get('department_id'),
        level=data.get('level', 1)
    )
    desig.save()
    return jsonify(desig.to_dict()), 201


@employees_bp.route('/<int:eid>', methods=['GET'])
@jwt_required()
def get_employee(eid):
    emp = Employee.objects(uid=eid).first()
    if not emp:
        return jsonify({'error': 'Employee not found'}), 404
    return jsonify(emp.to_dict(full=True)), 200


@employees_bp.route('', methods=['POST'])
@jwt_required()
def create_employee():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400

    email = data.get('email', '').strip().lower()
    if not email:
        return jsonify({'error': 'Email is required'}), 400
    if not data.get('first_name'):
        return jsonify({'error': 'first_name is required'}), 400
    if not data.get('last_name'):
        return jsonify({'error': 'last_name is required'}), 400

    if User.objects(email=email).first():
        return jsonify({'error': 'An employee with this email already exists'}), 400

    count = Employee.objects.count()
    emp_id = data.get('employee_id') or f'EMP{(count + 1):04d}'

    user = User(
        username=email,
        email=email,
        password_hash=generate_password_hash('HRMPass@123'),
        role=data.get('role', 'employee'),
        first_name=data['first_name'],
        last_name=data['last_name']
    )
    try:
        user.save()
    except NotUniqueError:
        return jsonify({'error': 'An employee with this email already exists'}), 400

    emp = Employee(
        employee_id=emp_id,
        user_uid=user.uid,
        first_name=data['first_name'],
        last_name=data['last_name'],
        email=email,
        phone=data.get('phone'),
        department_id=_int(data.get('department_id')),
        designation_id=_int(data.get('designation_id')),
        manager_id=_int(data.get('manager_id')),
        date_of_joining=_date(data.get('date_of_joining')),
        date_of_birth=_date(data.get('date_of_birth')),
        gender=data.get('gender'),
        address=data.get('address'),
        city=data.get('city'),
        state=data.get('state'),
        country=data.get('country', 'India'),
        pincode=data.get('pincode'),
        emergency_contact_name=data.get('emergency_contact_name'),
        emergency_contact_phone=data.get('emergency_contact_phone'),
        employment_type=data.get('employment_type', 'full_time'),
        status=data.get('status', 'active'),
        basic_salary=float(data.get('basic_salary') or 0),
        bank_account=data.get('bank_account'),
        bank_name=data.get('bank_name'),
        pan_number=data.get('pan_number'),
        location=data.get('location'),
        work_mode=data.get('work_mode', 'office'),
        notice_period_days=_int(data.get('notice_period_days'), 30)
    )
    emp.save()
    return jsonify(emp.to_dict(full=True)), 201


@employees_bp.route('/<int:eid>', methods=['PUT'])
@jwt_required()
def update_employee(eid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    emp = Employee.objects(uid=eid).first()
    if not emp:
        return jsonify({'error': 'Employee not found'}), 404
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400

    fields = [
        'first_name', 'last_name', 'phone', 'gender', 'address',
        'city', 'state', 'country', 'pincode', 'employment_type',
        'status', 'location', 'work_mode', 'emergency_contact_name',
        'emergency_contact_phone', 'bank_account', 'bank_name', 'pan_number'
    ]
    for f in fields:
        if f in data:
            setattr(emp, f, data[f])

    if 'department_id' in data:
        emp.department_id = _int(data['department_id'])
    if 'designation_id' in data:
        emp.designation_id = _int(data['designation_id'])
    if 'manager_id' in data:
        emp.manager_id = _int(data['manager_id'])
    if 'basic_salary' in data:
        emp.basic_salary = float(data['basic_salary'] or 0)
    if 'date_of_joining' in data:
        emp.date_of_joining = _date(data['date_of_joining'])
    if 'date_of_birth' in data:
        emp.date_of_birth = _date(data['date_of_birth'])

    emp.save()

    # Sync user name / role
    if emp.user_uid:
        u = User.objects(uid=emp.user_uid).first()
        if u:
            if 'first_name' in data:
                u.first_name = data['first_name']
            if 'last_name' in data:
                u.last_name = data['last_name']
            if 'role' in data:
                u.role = data['role']
            u.save()

    return jsonify(emp.to_dict(full=True)), 200


@employees_bp.route('/<int:eid>', methods=['DELETE'])
@jwt_required()
def delete_employee(eid):
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    emp = Employee.objects(uid=eid).first()
    if not emp:
        return jsonify({'error': 'Employee not found'}), 404
    emp.status = 'terminated'
    emp.save()
    return jsonify({'message': 'Employee terminated'}), 200


@employees_bp.route('/<int:eid>/reset-password', methods=['POST'])
@jwt_required()
def reset_password(eid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    emp = Employee.objects(uid=eid).first()
    if not emp:
        return jsonify({'error': 'Employee not found'}), 404
    if not emp.user_uid:
        return jsonify({'error': 'No user account linked'}), 404
    user = User.objects(uid=emp.user_uid).first()
    if not user:
        return jsonify({'error': 'User account not found'}), 404
    new_pwd = (request.get_json() or {}).get('password', 'HRMPass@123')
    user.password_hash = generate_password_hash(new_pwd)
    user.save()
    return jsonify({'message': 'Password reset successfully'}), 200