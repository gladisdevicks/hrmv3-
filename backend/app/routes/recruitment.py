from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import JobPosting, Application

recruitment_bp = Blueprint('recruitment', __name__)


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


@recruitment_bp.route('/jobs', methods=['GET'])
@jwt_required()
def list_jobs():
    q = JobPosting.objects
    status = request.args.get('status')
    if status:
        q = q.filter(status=status)
    jobs = [j.to_dict() for j in q.order_by('-posted_at')]
    return jsonify({'jobs': jobs, 'total': len(jobs)}), 200


@recruitment_bp.route('/jobs', methods=['POST'])
@jwt_required()
def create_job():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('title'):
        return jsonify({'error': 'title is required'}), 400
    uid = int(get_jwt_identity())
    j = JobPosting(
        title=data['title'],
        department_id=_int(data.get('department_id')),
        description=data.get('description'),
        requirements=data.get('requirements'),
        responsibilities=data.get('responsibilities'),
        location=data.get('location'),
        job_type=data.get('job_type', 'full_time'),
        experience_min=_int(data.get('experience_min'), 0),
        experience_max=_int(data.get('experience_max'), 5),
        salary_min=data.get('salary_min'),
        salary_max=data.get('salary_max'),
        openings=_int(data.get('openings'), 1),
        status=data.get('status', 'open'),
        deadline=_dt(data.get('deadline')),
        created_by=uid
    )
    j.save()
    return jsonify(j.to_dict()), 201


@recruitment_bp.route('/jobs/<int:jid>', methods=['GET'])
@jwt_required()
def get_job(jid):
    j = JobPosting.objects(uid=jid).first()
    if not j:
        return jsonify({'error': 'Job not found'}), 404
    return jsonify(j.to_dict()), 200


@recruitment_bp.route('/jobs/<int:jid>', methods=['PUT'])
@jwt_required()
def update_job(jid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    j = JobPosting.objects(uid=jid).first()
    if not j:
        return jsonify({'error': 'Job not found'}), 404
    data = request.get_json()
    for f in ('title', 'description', 'requirements', 'responsibilities',
              'location', 'job_type', 'openings', 'status', 'salary_min', 'salary_max'):
        if f in data:
            setattr(j, f, data[f])
    j.save()
    return jsonify(j.to_dict()), 200


@recruitment_bp.route('/jobs/<int:jid>', methods=['DELETE'])
@jwt_required()
def delete_job(jid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    j = JobPosting.objects(uid=jid).first()
    if not j:
        return jsonify({'error': 'Job not found'}), 404
    j.delete()
    return jsonify({'message': 'Deleted'}), 200


@recruitment_bp.route('/applications', methods=['GET'])
@jwt_required()
def list_applications():
    q = Application.objects
    job_id = request.args.get('job_id')
    status = request.args.get('status')
    if job_id:
        q = q.filter(job_id=_int(job_id))
    if status:
        q = q.filter(status=status)
    applications = [a.to_dict() for a in q.order_by('-applied_at')]
    return jsonify({'applications': applications, 'total': len(applications)}), 200


@recruitment_bp.route('/applications', methods=['POST'])
@jwt_required()
def create_application():
    data = request.get_json()
    if not data or not data.get('job_id') or not data.get('candidate_name') or not data.get('candidate_email'):
        return jsonify({'error': 'job_id, candidate_name, and candidate_email are required'}), 400
    # Validate job exists
    job = JobPosting.objects(uid=_int(data['job_id'])).first()
    if not job:
        return jsonify({'error': 'Job not found'}), 404
    if job.status != 'open':
        return jsonify({'error': 'Job is no longer accepting applications'}), 400
    a = Application(
        job_id=_int(data['job_id']),
        candidate_name=data['candidate_name'],
        candidate_email=data['candidate_email'],
        candidate_phone=data.get('candidate_phone'),
        resume_url=data.get('resume_url'),
        cover_letter=data.get('cover_letter'),
        experience_years=float(data.get('experience_years', 0)),
        current_company=data.get('current_company'),
        current_ctc=data.get('current_ctc'),
        expected_ctc=data.get('expected_ctc'),
        notice_period=_int(data.get('notice_period'), 0),
        skills=data.get('skills'),
        status=data.get('status', 'applied')
    )
    a.save()
    return jsonify(a.to_dict()), 201


@recruitment_bp.route('/applications/<int:aid>', methods=['GET'])
@jwt_required()
def get_application(aid):
    a = Application.objects(uid=aid).first()
    if not a:
        return jsonify({'error': 'Application not found'}), 404
    return jsonify(a.to_dict()), 200


@recruitment_bp.route('/applications/<int:aid>', methods=['PUT'])
@jwt_required()
def update_application(aid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    a = Application.objects(uid=aid).first()
    if not a:
        return jsonify({'error': 'Application not found'}), 404
    data = request.get_json()
    for f in ('status', 'interview_notes', 'rating', 'interview_date', 'assigned_to'):
        if f in data:
            setattr(a, f, data[f])
    a.save()
    return jsonify(a.to_dict()), 200


@recruitment_bp.route('/pipeline', methods=['GET'])
@jwt_required()
def pipeline():
    stages = [
        'applied', 'screening', 'interview_scheduled',
        'interviewed', 'shortlisted', 'offered', 'hired', 'rejected'
    ]
    pipeline_counts = {s: Application.objects(status=s).count() for s in stages}
    open_jobs = JobPosting.objects(status='open').count()
    total_applications = Application.objects.count()
    total_hired = pipeline_counts.get('hired', 0)
    conversion_rate = round((total_hired / total_applications * 100), 1) if total_applications else 0

    return jsonify({
        'open_jobs': open_jobs,
        'total_applications': total_applications,
        'total_hired': total_hired,
        'conversion_rate': conversion_rate,
        'pipeline': pipeline_counts
    }), 200