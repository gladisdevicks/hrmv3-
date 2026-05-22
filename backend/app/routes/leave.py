from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import LeaveType, LeaveBalance, LeaveRequest, Employee

leave_bp = Blueprint('leave', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _emp_uid(jwt_uid):
    e = Employee.objects(user_uid=jwt_uid).first()
    return e.uid if e else None


@leave_bp.route('/types', methods=['GET'])
@jwt_required()
def get_types():
    return jsonify([t.to_dict() for t in LeaveType.objects(is_active=True)]), 200


@leave_bp.route('/types', methods=['POST'])
@jwt_required()
def create_type():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('name'):
        return jsonify({'error': 'name is required'}), 400
    lt = LeaveType(
        name=data['name'],
        code=data.get('code'),
        days_allowed=data.get('days_allowed', 0),
        carry_forward=data.get('carry_forward', False),
        max_carry_forward=data.get('max_carry_forward', 0),
        is_paid=data.get('is_paid', True),
        description=data.get('description')
    )
    lt.save()
    return jsonify(lt.to_dict()), 201


@leave_bp.route('/requests', methods=['GET'])
@jwt_required()
def get_requests():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = LeaveRequest.objects

    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))

    status = request.args.get('status')
    if status:
        q = q.filter(status=status)

    requests_list = [r.to_dict() for r in q.order_by('-applied_at')]
    return jsonify({'requests': requests_list, 'total': len(requests_list)}), 200


@leave_bp.route('/requests', methods=['POST'])
@jwt_required()
def apply_leave():
    uid = int(get_jwt_identity())
    emp_id = _emp_uid(uid)
    if not emp_id:
        return jsonify({'error': 'Employee not found'}), 404

    data = request.get_json()
    if not data or not data.get('start_date') or not data.get('end_date') or not data.get('leave_type_id'):
        return jsonify({'error': 'start_date, end_date, and leave_type_id are required'}), 400

    try:
        start = datetime.strptime(data['start_date'], '%Y-%m-%d')
        end = datetime.strptime(data['end_date'], '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Invalid date format, use YYYY-MM-DD'}), 400

    if end < start:
        return jsonify({'error': 'end_date must be on or after start_date'}), 400

    days = float(data.get('days') or (end - start).days + 1)

    # Check sufficient balance
    year = start.year
    bal = LeaveBalance.objects(
        employee_id=emp_id,
        leave_type_id=_int(data['leave_type_id']),
        year=year
    ).first()
    if bal and bal.balance < days:
        return jsonify({'error': f'Insufficient leave balance. Available: {bal.balance}, Requested: {days}'}), 400

    lr = LeaveRequest(
        employee_id=emp_id,
        leave_type_id=_int(data['leave_type_id']),
        start_date=start,
        end_date=end,
        days=days,
        reason=data.get('reason'),
        status='pending'
    )
    lr.save()

    year = start.year
    bal = LeaveBalance.objects(
        employee_id=emp_id,
        leave_type_id=_int(data['leave_type_id']),
        year=year
    ).first()
    if bal:
        bal.pending += days
        bal.save()

    return jsonify(lr.to_dict()), 201


@leave_bp.route('/requests/<int:rid>', methods=['PUT'])
@jwt_required()
def update_request(rid):
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    lr = LeaveRequest.objects(uid=rid).first()
    if not lr:
        return jsonify({'error': 'Leave request not found'}), 404
    data = request.get_json() or {}
    action = data.get('action') or data.get('status')

    if role == 'employee':
        emp_id = _emp_uid(uid)
        if lr.employee_id != emp_id:
            return jsonify({'error': 'Forbidden'}), 403
        if action in ('cancel', 'cancelled'):
            if lr.status != 'pending':
                return jsonify({'error': 'Only pending requests can be cancelled'}), 400
            lr.status = 'cancelled'
            bal = LeaveBalance.objects(
                employee_id=lr.employee_id,
                leave_type_id=lr.leave_type_id,
                year=lr.start_date.year
            ).first()
            if bal:
                bal.pending = max(0, bal.pending - lr.days)
                bal.save()
            lr.save()
        return jsonify(lr.to_dict()), 200

    if action in ('approve', 'approved'):
        if lr.status != 'pending':
            return jsonify({'error': 'Only pending requests can be approved'}), 400
        lr.approved_by = uid
        lr.approved_at = datetime.utcnow()
        lr.status = 'approved'
        bal = LeaveBalance.objects(
            employee_id=lr.employee_id,
            leave_type_id=lr.leave_type_id,
            year=lr.start_date.year
        ).first()
        if bal:
            bal.pending = max(0, bal.pending - lr.days)
            bal.used += lr.days
            bal.save()

    elif action in ('reject', 'rejected'):
        if lr.status != 'pending':
            return jsonify({'error': 'Only pending requests can be rejected'}), 400
        lr.approved_by = uid
        lr.approved_at = datetime.utcnow()
        lr.status = 'rejected'
        if 'rejection_reason' in data:
            lr.rejection_reason = data['rejection_reason']
        bal = LeaveBalance.objects(
            employee_id=lr.employee_id,
            leave_type_id=lr.leave_type_id,
            year=lr.start_date.year
        ).first()
        if bal:
            bal.pending = max(0, bal.pending - lr.days)
            bal.save()

    lr.save()
    return jsonify(lr.to_dict()), 200


@leave_bp.route('/balances', methods=['GET'])
@jwt_required()
def get_balances():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    year = _int(request.args.get('year', datetime.utcnow().year))

    q = LeaveBalance.objects(year=year)
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))

    return jsonify([b.to_dict() for b in q]), 200


@leave_bp.route('/balances/allocate', methods=['POST'])
@jwt_required()
def allocate():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or 'employee_id' not in data or 'leave_type_id' not in data:
        return jsonify({'error': 'employee_id and leave_type_id are required'}), 400
    year = _int(data.get('year', datetime.utcnow().year))

    bal = LeaveBalance.objects(
        employee_id=_int(data['employee_id']),
        leave_type_id=_int(data['leave_type_id']),
        year=year
    ).first()

    if bal:
        bal.allocated = float(data.get('allocated', bal.allocated))
        bal.save()
    else:
        bal = LeaveBalance(
            employee_id=_int(data['employee_id']),
            leave_type_id=_int(data['leave_type_id']),
            year=year,
            allocated=float(data.get('allocated', 0))
        )
        bal.save()

    return jsonify(bal.to_dict()), 200


@leave_bp.route('/pending-approvals', methods=['GET'])
@jwt_required()
def pending_approvals():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr', 'manager'):
        return jsonify({'error': 'Forbidden'}), 403
    reqs = LeaveRequest.objects(status='pending').order_by('-applied_at')
    return jsonify([r.to_dict() for r in reqs]), 200