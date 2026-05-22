from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import OnboardingTask, Employee

onboarding_bp = Blueprint('onboarding', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _dt(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, '%Y-%m-%d')
    except (ValueError, TypeError):
        return None


@onboarding_bp.route('/tasks', methods=['GET'])
@jwt_required()
def list_tasks():
    q = OnboardingTask.objects
    emp_id = request.args.get('employee_id')
    if emp_id:
        q = q.filter(employee_id=_int(emp_id))
    status = request.args.get('status')
    if status:
        q = q.filter(status=status)
    tasks = [t.to_dict() for t in q.order_by('due_date')]
    return jsonify({'tasks': tasks, 'total': len(tasks)}), 200


@onboarding_bp.route('/tasks', methods=['POST'])
@jwt_required()
def create_task():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('employee_id') or not data.get('task_name'):
        return jsonify({'error': 'employee_id and task_name are required'}), 400
    t = OnboardingTask(
        employee_id=_int(data['employee_id']),
        task_name=data['task_name'],
        description=data.get('description'),
        category=data.get('category', 'general'),
        assigned_to=_int(data.get('assigned_to')),
        due_date=_dt(data.get('due_date')),
        status=data.get('status', 'pending'),
        priority=data.get('priority', 'medium'),
        notes=data.get('notes')
    )
    t.save()
    return jsonify(t.to_dict()), 201


@onboarding_bp.route('/tasks/<int:tid>', methods=['PUT'])
@jwt_required()
def update_task(tid):
    t = OnboardingTask.objects(uid=tid).first()
    if not t:
        return jsonify({'error': 'Task not found'}), 404
    data = request.get_json()
    for f in ('task_name', 'description', 'status', 'priority', 'notes', 'assigned_to'):
        if f in data:
            setattr(t, f, data[f])
    if data.get('status') == 'completed' and not t.completed_at:
        t.completed_at = datetime.utcnow()
    t.save()
    return jsonify(t.to_dict()), 200


@onboarding_bp.route('/tasks/<int:tid>', methods=['DELETE'])
@jwt_required()
def delete_task(tid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    t = OnboardingTask.objects(uid=tid).first()
    if not t:
        return jsonify({'error': 'Task not found'}), 404
    t.delete()
    return jsonify({'message': 'Deleted'}), 200


@onboarding_bp.route('/initialize/<int:emp_id>', methods=['POST'])
@jwt_required()
def initialize(emp_id):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    emp = Employee.objects(uid=emp_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found'}), 404
    default_tasks = [
        ('Complete personal details form', 'documentation', 'high'),
        ('Submit ID proof documents', 'documentation', 'high'),
        ('IT equipment setup', 'it', 'medium'),
        ('Email & system access', 'it', 'high'),
        ('Office tour & introduction', 'general', 'medium'),
        ('HR policy orientation', 'hr', 'medium'),
        ('Meet the team', 'general', 'low'),
        ('Complete compliance training', 'training', 'high'),
    ]
    created = []
    for name, cat, priority in default_tasks:
        t = OnboardingTask(employee_id=emp_id, task_name=name, category=cat, priority=priority)
        t.save()
        created.append(t.to_dict())
    return jsonify({'message': f'{len(created)} tasks created', 'tasks': created}), 201


@onboarding_bp.route('/progress/<int:emp_id>', methods=['GET'])
@jwt_required()
def progress(emp_id):
    emp = Employee.objects(uid=emp_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found'}), 404
    tasks = list(OnboardingTask.objects(employee_id=emp_id))
    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == 'completed')
    pct = round(completed / total * 100) if total else 0
    return jsonify({
        'employee_name': f'{emp.first_name} {emp.last_name}',
        'total': total,
        'completed': completed,
        'pending': total - completed,
        'completion_percentage': pct,
        'completed_tasks': completed,
        'total_tasks': total,
        'tasks': [t.to_dict() for t in tasks]
    }), 200


@onboarding_bp.route('/employees', methods=['GET'])
@jwt_required()
def onboarding_employees():
    emp_ids = list(set(t.employee_id for t in OnboardingTask.objects.only('employee_id')))
    result = []
    for eid in emp_ids:
        emp = Employee.objects(uid=eid).first()
        if not emp:
            continue
        tasks = list(OnboardingTask.objects(employee_id=eid))
        total = len(tasks)
        done = sum(1 for t in tasks if t.status == 'completed')
        pct = round(done / total * 100) if total else 0
        d = emp.to_dict()
        d.update({
            'name': f'{emp.first_name} {emp.last_name}',
            'completion_percentage': pct,
            'completed_tasks': done,
            'total_tasks': total,
        })
        result.append(d)
    return jsonify({'employees': result}), 200