from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import HelpdeskTicket, Employee

helpdesk_bp = Blueprint('helpdesk', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _emp_uid(jwt_uid):
    e = Employee.objects(user_uid=jwt_uid).first()
    return e.uid if e else None


@helpdesk_bp.route('/tickets', methods=['GET'])
@jwt_required()
def list_tickets():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = HelpdeskTicket.objects
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        status = request.args.get('status')
        category = request.args.get('category')
        if status:
            q = q.filter(status=status)
        if category:
            q = q.filter(category=category)
    tickets = [t.to_dict() for t in q.order_by('-created_at')]
    return jsonify({'tickets': tickets, 'total': len(tickets)}), 200


@helpdesk_bp.route('/tickets', methods=['POST'])
@jwt_required()
def create_ticket():
    uid = int(get_jwt_identity())
    data = request.get_json()
    if not data or not data.get('subject'):
        return jsonify({'error': 'subject is required'}), 400
    emp_id = _emp_uid(uid)
    claims = get_jwt()
    # Admins/HR can create on behalf of any employee
    if claims.get('role') not in ('employee',) and data.get('employee_id'):
        emp_id = _int(data.get('employee_id'))
    count = HelpdeskTicket.objects.count()
    t = HelpdeskTicket(
        ticket_no=f'TKT{(count + 1):04d}',
        employee_id=emp_id,
        subject=data['subject'],
        description=data.get('description'),
        category=data.get('category'),
        priority=data.get('priority', 'medium'),
        status='open'
    )
    t.save()
    return jsonify(t.to_dict()), 201


@helpdesk_bp.route('/tickets/<int:tid>', methods=['GET'])
@jwt_required()
def get_ticket(tid):
    t = HelpdeskTicket.objects(uid=tid).first()
    if not t:
        return jsonify({'error': 'Ticket not found'}), 404
    claims = get_jwt()
    if claims.get('role') == 'employee':
        uid = int(get_jwt_identity())
        if t.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
    return jsonify(t.to_dict()), 200


@helpdesk_bp.route('/tickets/<int:tid>', methods=['PUT'])
@jwt_required()
def update_ticket(tid):
    t = HelpdeskTicket.objects(uid=tid).first()
    if not t:
        return jsonify({'error': 'Ticket not found'}), 404
    claims = get_jwt()
    uid = int(get_jwt_identity())
    data = request.get_json()
    # Employees can only update their own tickets and only limited fields
    if claims.get('role') == 'employee':
        if t.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
        # Employees can only close/provide info, not assign or resolve
        allowed = ('description',)
        for f in allowed:
            if f in data:
                setattr(t, f, data[f])
    else:
        for f in ('status', 'priority', 'assigned_to', 'resolution', 'category'):
            if f in data:
                setattr(t, f, data[f])
        if data.get('status') == 'resolved' and not t.resolved_at:
            t.resolved_at = datetime.utcnow()
        if data.get('status') == 'closed' and not t.closed_at:
            t.closed_at = datetime.utcnow()
    t.save()
    return jsonify(t.to_dict()), 200


@helpdesk_bp.route('/tickets/<int:tid>', methods=['DELETE'])
@jwt_required()
def delete_ticket(tid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    t = HelpdeskTicket.objects(uid=tid).first()
    if not t:
        return jsonify({'error': 'Ticket not found'}), 404
    t.delete()
    return jsonify({'message': 'Deleted'}), 200


@helpdesk_bp.route('/stats', methods=['GET'])
@jwt_required()
def helpdesk_stats():
    return jsonify({
        'open': HelpdeskTicket.objects(status='open').count(),
        'in_progress': HelpdeskTicket.objects(status='in_progress').count(),
        'resolved': HelpdeskTicket.objects(status='resolved').count(),
        'closed': HelpdeskTicket.objects(status='closed').count(),
        'total': HelpdeskTicket.objects.count(),
    }), 200


@helpdesk_bp.route('/categories', methods=['GET'])
@jwt_required()
def helpdesk_categories():
    return jsonify(['IT', 'HR', 'Finance', 'Admin', 'Payroll', 'Leave', 'Other']), 200