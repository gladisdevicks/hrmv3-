from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import PerformanceReview, Goal, Employee

performance_bp = Blueprint('performance', __name__)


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


@performance_bp.route('/reviews', methods=['GET'])
@jwt_required()
def list_reviews():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = PerformanceReview.objects
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
    reviews = [r.to_dict() for r in q.order_by('-created_at')]
    return jsonify({'reviews': reviews, 'total': len(reviews)}), 200


@performance_bp.route('/reviews', methods=['POST'])
@jwt_required()
def create_review():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr', 'manager'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('employee_id'):
        return jsonify({'error': 'employee_id is required'}), 400
    uid = int(get_jwt_identity())
    r = PerformanceReview(
        employee_id=_int(data['employee_id']),
        reviewer_id=uid,
        review_period=data.get('review_period'),
        review_type=data.get('review_type', 'annual'),
        overall_rating=float(data.get('overall_rating', 0)),
        technical_rating=float(data.get('technical_rating', 0)),
        communication_rating=float(data.get('communication_rating', 0)),
        teamwork_rating=float(data.get('teamwork_rating', 0)),
        leadership_rating=float(data.get('leadership_rating', 0)),
        achievements=data.get('achievements'),
        improvements=data.get('improvements'),
        goals_next_period=data.get('goals_next_period'),
        manager_comments=data.get('manager_comments'),
        status=data.get('status', 'draft'),
        due_date=_dt(data.get('due_date'))
    )
    r.save()
    return jsonify(r.to_dict()), 201


@performance_bp.route('/reviews/<int:rid>', methods=['GET'])
@jwt_required()
def get_review(rid):
    r = PerformanceReview.objects(uid=rid).first()
    if not r:
        return jsonify({'error': 'Review not found'}), 404
    claims = get_jwt()
    if claims.get('role') == 'employee':
        uid = int(get_jwt_identity())
        if r.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
    return jsonify(r.to_dict()), 200


@performance_bp.route('/reviews/<int:rid>', methods=['PUT'])
@jwt_required()
def update_review(rid):
    r = PerformanceReview.objects(uid=rid).first()
    if not r:
        return jsonify({'error': 'Review not found'}), 404
    data = request.get_json()
    for f in (
        'overall_rating', 'technical_rating', 'communication_rating',
        'teamwork_rating', 'leadership_rating', 'achievements',
        'improvements', 'goals_next_period', 'manager_comments',
        'employee_comments', 'status'
    ):
        if f in data:
            setattr(r, f, data[f])
    r.save()
    return jsonify(r.to_dict()), 200


@performance_bp.route('/reviews/<int:rid>', methods=['DELETE'])
@jwt_required()
def delete_review(rid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    r = PerformanceReview.objects(uid=rid).first()
    if not r:
        return jsonify({'error': 'Review not found'}), 404
    r.delete()
    return jsonify({'message': 'Deleted'}), 200


@performance_bp.route('/goals', methods=['GET'])
@jwt_required()
def list_goals():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = Goal.objects
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
    return jsonify([g.to_dict() for g in q.order_by('-created_at')]), 200


@performance_bp.route('/goals', methods=['POST'])
@jwt_required()
def create_goal():
    data = request.get_json()
    if not data or not data.get('title'):
        return jsonify({'error': 'title is required'}), 400
    uid = int(get_jwt_identity())
    emp_id = _int(data.get('employee_id')) or _emp_uid(uid)
    g = Goal(
        employee_id=emp_id,
        title=data['title'],
        description=data.get('description'),
        target_value=data.get('target_value'),
        current_value=data.get('current_value'),
        progress=float(data.get('progress', 0)),
        priority=data.get('priority', 'medium'),
        status=data.get('status', 'active'),
        due_date=_dt(data.get('due_date')),
        period=data.get('period')
    )
    g.save()
    return jsonify(g.to_dict()), 201

@performance_bp.route('/goals/<int:gid>', methods=['GET'])
@jwt_required()
def get_goal(gid):
    g = Goal.objects(uid=gid).first()
    if not g:
        return jsonify({'error': 'Goal not found'}), 404
    return jsonify(g.to_dict()), 200

@performance_bp.route('/goals/<int:gid>', methods=['PUT'])
@jwt_required()
def update_goal(gid):
    g = Goal.objects(uid=gid).first()
    if not g:
        return jsonify({'error': 'Goal not found'}), 404
    claims = get_jwt()
    if claims.get('role') == 'employee':
        uid = int(get_jwt_identity())
        if g.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    for f in ('title', 'description', 'target_value', 'current_value',
              'progress', 'priority', 'status', 'period'):
        if f in data:
            setattr(g, f, data[f])
    g.save()
    return jsonify(g.to_dict()), 200


@performance_bp.route('/goals/<int:gid>', methods=['DELETE'])
@jwt_required()
def delete_goal(gid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr', 'manager'):
        return jsonify({'error': 'Forbidden'}), 403
    g = Goal.objects(uid=gid).first()
    if not g:
        return jsonify({'error': 'Goal not found'}), 404
    g.delete()
    return jsonify({'message': 'Deleted'}), 200


@performance_bp.route('/stats', methods=['GET'])
@jwt_required()
def stats():
    emp_id = request.args.get('employee_id')
    qr = PerformanceReview.objects
    qg = Goal.objects
    if emp_id:
        qr = qr.filter(employee_id=_int(emp_id))
        qg = qg.filter(employee_id=_int(emp_id))
    reviews = list(qr)
    avg = round(sum(r.overall_rating for r in reviews) / len(reviews), 2) if reviews else 0
    return jsonify({
        'total_reviews': len(reviews),
        'avg_rating': avg,
        'total_goals': qg.count()
    }), 200