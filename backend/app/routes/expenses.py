from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import Expense, Employee

expenses_bp = Blueprint('expenses', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _emp_uid(jwt_uid):
    e = Employee.objects(user_uid=jwt_uid).first()
    return e.uid if e else None


def _dt(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, '%Y-%m-%d')
    except (ValueError, TypeError):
        return None


@expenses_bp.route('', methods=['GET'])
@jwt_required()
def list_expenses():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = Expense.objects
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        status = request.args.get('status')
        category = request.args.get('category')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
        if status:
            q = q.filter(status=status)
        if category:
            q = q.filter(category=category)
    expenses = [e.to_dict() for e in q.order_by('-submitted_at')]
    return jsonify({'expenses': expenses, 'total': len(expenses)}), 200


@expenses_bp.route('', methods=['POST'])
@jwt_required()
def create_expense():
    uid = int(get_jwt_identity())
    data = request.get_json()
    if not data or not data.get('title') or not data.get('amount'):
        return jsonify({'error': 'title and amount are required'}), 400
    claims = get_jwt()
    # Employees can only create for themselves
    if claims.get('role') == 'employee':
        emp_id = _emp_uid(uid)
    else:
        emp_id = _int(data.get('employee_id')) or _emp_uid(uid)
    count = Expense.objects.count()
    e = Expense(
        expense_no=f'EXP{(count + 1):04d}',
        employee_id=emp_id,
        title=data['title'],
        amount=float(data['amount']),
        category=data.get('category'),
        expense_date=_dt(data.get('expense_date')) or datetime.utcnow(),
        receipt_url=data.get('receipt_url'),
        description=data.get('description'),
        project=data.get('project'),
        status='pending'
    )
    e.save()
    return jsonify(e.to_dict()), 201


@expenses_bp.route('/<int:eid>', methods=['GET'])
@jwt_required()
def get_expense(eid):
    e = Expense.objects(uid=eid).first()
    if not e:
        return jsonify({'error': 'Expense not found'}), 404
    # Employees can only view their own
    claims = get_jwt()
    if claims.get('role') == 'employee':
        uid = int(get_jwt_identity())
        if e.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
    return jsonify(e.to_dict()), 200


@expenses_bp.route('/<int:eid>', methods=['PUT'])
@jwt_required()
def update_expense(eid):
    e = Expense.objects(uid=eid).first()
    if not e:
        return jsonify({'error': 'Expense not found'}), 404
    claims = get_jwt()
    uid = int(get_jwt_identity())
    # Employees can only edit their own pending expenses
    if claims.get('role') == 'employee':
        if e.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
        if e.status != 'pending':
            return jsonify({'error': 'Cannot edit a non-pending expense'}), 400
    data = request.get_json()
    for f in ('title', 'amount', 'category', 'description', 'project', 'receipt_url'):
        if f in data:
            setattr(e, f, data[f])
    e.save()
    return jsonify(e.to_dict()), 200


@expenses_bp.route('/<int:eid>', methods=['DELETE'])
@jwt_required()
def delete_expense(eid):
    e = Expense.objects(uid=eid).first()
    if not e:
        return jsonify({'error': 'Expense not found'}), 404
    claims = get_jwt()
    uid = int(get_jwt_identity())
    # Employees can only delete their own pending expenses
    if claims.get('role') == 'employee':
        if e.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
        if e.status != 'pending':
            return jsonify({'error': 'Cannot delete a non-pending expense'}), 400
    e.delete()
    return jsonify({'message': 'Deleted'}), 200


@expenses_bp.route('/<int:eid>/<action>', methods=['POST'])
@jwt_required()
def expense_action(eid, action):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    if action not in ('approve', 'reject', 'pay'):
        return jsonify({'error': 'Invalid action'}), 400
    e = Expense.objects(uid=eid).first()
    if not e:
        return jsonify({'error': 'Expense not found'}), 404
    uid = int(get_jwt_identity())
    data = request.get_json() or {}
    if action == 'approve':
        e.status = 'approved'
        e.approved_by = uid
        e.approved_at = datetime.utcnow()
    elif action == 'reject':
        e.status = 'rejected'
        e.approved_by = uid
        e.approved_at = datetime.utcnow()
        e.rejection_reason = data.get('rejection_reason')
    elif action == 'pay':
        if e.status != 'approved':
            return jsonify({'error': 'Only approved expenses can be marked paid'}), 400
        e.status = 'paid'
        e.paid_at = datetime.utcnow()
        e.payment_mode = data.get('payment_mode', 'bank_transfer')
    e.save()
    return jsonify(e.to_dict()), 200


@expenses_bp.route('/stats', methods=['GET'])
@jwt_required()
def expense_stats():
    return jsonify({
        'pending': Expense.objects(status='pending').count(),
        'approved': Expense.objects(status='approved').count(),
        'rejected': Expense.objects(status='rejected').count(),
        'paid': Expense.objects(status='paid').count(),
        'total': Expense.objects.count(),
        'approved_amount': sum(e.amount or 0 for e in Expense.objects(status='approved')),
        'paid_amount': sum(e.amount or 0 for e in Expense.objects(status='paid')),
    }), 200


@expenses_bp.route('/categories', methods=['GET'])
@jwt_required()
def expense_categories():
    return jsonify([
        'Travel', 'Meals', 'Accommodation', 'Office Supplies',
        'Software', 'Hardware', 'Training', 'Medical', 'Other'
    ]), 200