from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import TrainingCourse, EmployeeTraining, Employee

training_bp = Blueprint('training', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _emp_uid(jwt_uid):
    e = Employee.objects(user_uid=jwt_uid).first()
    return e.uid if e else None


def _dt(s, fmt='%Y-%m-%d'):
    if not s:
        return None
    try:
        return datetime.strptime(s, fmt)
    except (ValueError, TypeError):
        return None


@training_bp.route('/courses', methods=['GET'])
@jwt_required()
def list_courses():
    q = TrainingCourse.objects
    status = request.args.get('status')
    if status:
        q = q.filter(status=status)
    return jsonify({'courses': [c.to_dict() for c in q.order_by('-created_at')]}), 200


@training_bp.route('/courses', methods=['POST'])
@jwt_required()
def create_course():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('title'):
        return jsonify({'error': 'title is required'}), 400
    uid = int(get_jwt_identity())
    c = TrainingCourse(
        title=data['title'],
        description=data.get('description'),
        instructor=data.get('instructor'),
        category=data.get('category'),
        duration_hours=float(data.get('duration_hours', 1)),
        mode=data.get('mode') or data.get('type', 'online'),
        max_participants=_int(data.get('max_participants')),
        start_date=_dt(data.get('start_date')),
        end_date=_dt(data.get('end_date')),
        status=data.get('status', 'upcoming'),
        pass_score=float(data.get('pass_score', 70)),
        certificate_available=bool(data.get('certificate_available', False)),
        created_by=uid
    )
    c.save()
    return jsonify(c.to_dict()), 201


@training_bp.route('/courses/<int:cid>', methods=['GET'])
@jwt_required()
def get_course(cid):
    c = TrainingCourse.objects(uid=cid).first()
    if not c:
        return jsonify({'error': 'Course not found'}), 404
    return jsonify(c.to_dict()), 200


@training_bp.route('/courses/<int:cid>', methods=['PUT'])
@jwt_required()
def update_course(cid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    c = TrainingCourse.objects(uid=cid).first()
    if not c:
        return jsonify({'error': 'Course not found'}), 404
    data = request.get_json()
    for f in ('title', 'description', 'instructor', 'category', 'duration_hours',
              'mode', 'max_participants', 'status', 'pass_score', 'certificate_available'):
        if f in data:
            setattr(c, f, data[f])
    c.save()
    return jsonify(c.to_dict()), 200


@training_bp.route('/courses/<int:cid>', methods=['DELETE'])
@jwt_required()
def delete_course(cid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    c = TrainingCourse.objects(uid=cid).first()
    if not c:
        return jsonify({'error': 'Course not found'}), 404
    c.delete()
    return jsonify({'message': 'Deleted'}), 200


@training_bp.route('/enrollments', methods=['GET'])
@jwt_required()
def list_enrollments():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = EmployeeTraining.objects
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        course_id = request.args.get('course_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
        if course_id:
            q = q.filter(course_id=_int(course_id))
    status = request.args.get('status')
    if status:
        q = q.filter(status=status)
    return jsonify({'enrollments': [e.to_dict() for e in q.order_by('-enrolled_at')]}), 200


@training_bp.route('/enroll', methods=['POST'])
@jwt_required()
def enroll():
    uid = int(get_jwt_identity())
    data = request.get_json()
    if not data or not data.get('course_id'):
        return jsonify({'error': 'course_id is required'}), 400
    claims = get_jwt()
    if claims.get('role') == 'employee':
        emp_id = _emp_uid(uid)
    else:
        emp_id = _int(data.get('employee_id')) or _emp_uid(uid)
    if not emp_id:
        return jsonify({'error': 'Employee not found'}), 404

    course_id = _int(data['course_id'])
    course = TrainingCourse.objects(uid=course_id).first()
    if not course:
        return jsonify({'error': 'Course not found'}), 404

    # Prevent duplicate enrollment
    existing = EmployeeTraining.objects(employee_id=emp_id, course_id=course_id).first()
    if existing:
        return jsonify({'error': 'Already enrolled in this course', 'enrollment': existing.to_dict()}), 400

    # Check capacity if set
    if course.max_participants:
        enrolled_count = EmployeeTraining.objects(course_id=course_id).count()
        if enrolled_count >= course.max_participants:
            return jsonify({'error': 'Course is at full capacity'}), 400

    e = EmployeeTraining(
        employee_id=emp_id,
        course_id=course_id,
        status='enrolled'
    )
    e.save()
    return jsonify(e.to_dict()), 201


@training_bp.route('/enrollments/<int:eid>', methods=['GET'])
@jwt_required()
def get_enrollment(eid):
    e = EmployeeTraining.objects(uid=eid).first()
    if not e:
        return jsonify({'error': 'Enrollment not found'}), 404
    claims = get_jwt()
    if claims.get('role') == 'employee':
        uid = int(get_jwt_identity())
        if e.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
    return jsonify(e.to_dict()), 200


@training_bp.route('/enrollments/<int:eid>', methods=['PUT'])
@jwt_required()
def update_enrollment(eid):
    e = EmployeeTraining.objects(uid=eid).first()
    if not e:
        return jsonify({'error': 'Enrollment not found'}), 404
    data = request.get_json()
    for f in ('status', 'score', 'feedback', 'certificate_url'):
        if f in data:
            setattr(e, f, data[f])
    if data.get('status') == 'completed' and not e.completed_at:
        e.completed_at = datetime.utcnow()
    e.save()
    return jsonify(e.to_dict()), 200


@training_bp.route('/stats', methods=['GET'])
@jwt_required()
def training_stats():
    return jsonify({
        'total_courses': TrainingCourse.objects.count(),
        'total_enrollments': EmployeeTraining.objects.count(),
        'completed': EmployeeTraining.objects(status='completed').count(),
        'in_progress': EmployeeTraining.objects(status='in_progress').count(),
    }), 200