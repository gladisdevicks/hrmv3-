from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timedelta, timezone
from app.models import (
    Employee, Attendance, LeaveRequest, JobPosting, HelpdeskTicket,
    Expense, Payroll, Announcement, AuditLog
)

dashboard_bp = Blueprint('dashboard', __name__)

IST = timezone(timedelta(hours=5, minutes=30))

def now_ist():
    return datetime.now(IST).replace(tzinfo=None)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


@dashboard_bp.route('/overview', methods=['GET'])
@jwt_required()
def overview():
    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = today.replace(day=1)

    total_emp = Employee.objects(status='active').count()
    present = Attendance.objects(
        date__gte=today,
        date__lt=today + timedelta(days=1),
        status__in=['present', 'late']
    ).count()
    att_rate = round(present / total_emp * 100, 1) if total_emp else 0
    pending_lv = LeaveRequest.objects(status='pending').count()
    open_jobs = JobPosting.objects(status='open').count()
    open_tickets = HelpdeskTicket.objects(status__in=['open', 'in_progress']).count()
    pending_exp = Expense.objects(status='pending').count()
    month_pay = sum(
        p.net_salary or 0
        for p in Payroll.objects(month=now.month, year=now.year, status__in=['processed', 'paid'])
    )
    new_hires = Employee.objects(date_of_joining__gte=month_start).count()

    by_dept = []
    from app.models import Department
    for d in Department.objects(is_active=True):
        cnt = Employee.objects(department_id=d.uid, status='active').count()
        by_dept.append({'department': d.name, 'count': cnt})

    return jsonify({
        'total_employees': total_emp,
        'present_today': present,
        'attendance_rate': att_rate,
        'pending_leaves': pending_lv,
        'open_jobs': open_jobs,
        'open_tickets': open_tickets,
        'pending_expenses': pending_exp,
        'monthly_payroll': month_pay,
        'new_hires_this_month': new_hires,
        'by_department': by_dept
    }), 200


@dashboard_bp.route('/attendance-trend', methods=['GET'])
@jwt_required()
def attendance_trend():
    days = _int(request.args.get('days', 30), 30)
    end = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    start = end - timedelta(days=days)
    result = []
    cur = start
    while cur < end:
        nxt = cur + timedelta(days=1)
        recs = list(Attendance.objects(date__gte=cur, date__lt=nxt))
        result.append({
            'date': cur.date().isoformat(),
            'present': sum(1 for r in recs if r.status in ('present', 'late')),
            'absent': sum(1 for r in recs if r.status == 'absent'),
            'late': sum(1 for r in recs if r.status == 'late'),
        })
        cur = nxt
    return jsonify(result), 200


@dashboard_bp.route('/payroll-trend', methods=['GET'])
@jwt_required()
def payroll_trend():
    months = _int(request.args.get('months', 6), 6)
    now = datetime.utcnow()
    result = []
    for i in range(months - 1, -1, -1):
        m = (now.month - i - 1) % 12 + 1
        y = now.year - ((now.month - i - 1) // 12)
        total = sum(
            p.net_salary or 0
            for p in Payroll.objects(month=m, year=y, status__in=['processed', 'paid'])
        )
        result.append({'label': f'{datetime(y, m, 1):%b %Y}', 'total': total})
    return jsonify(result), 200


@dashboard_bp.route('/headcount-trend', methods=['GET'])
@jwt_required()
def headcount_trend():
    months = _int(request.args.get('months', 6), 6)
    now = datetime.utcnow()
    result = []
    for i in range(months - 1, -1, -1):
        m = (now.month - i - 1) % 12 + 1
        y = now.year - ((now.month - i - 1) // 12)
        end_of_month = datetime(y, m + 1, 1) if m < 12 else datetime(y + 1, 1, 1)
        cnt = Employee.objects(
            created_at__lt=end_of_month,
            status__in=['active', 'on_leave']
        ).count()
        result.append({'label': f'{datetime(y, m, 1):%b %Y}', 'headcount': cnt})
    return jsonify(result), 200


@dashboard_bp.route('/announcements', methods=['GET'])
@jwt_required()
def get_announcements():
    anns = Announcement.objects(is_active=True).order_by('-published_at').limit(10)
    return jsonify([a.to_dict() for a in anns]), 200


@dashboard_bp.route('/announcements', methods=['POST'])
@jwt_required()
def create_announcement():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('title'):
        return jsonify({'error': 'title is required'}), 400
    ann = Announcement(
        title=data['title'],
        content=data.get('content'),
        category=data.get('category', 'general'),
        priority=data.get('priority', 'normal'),
        created_by=int(get_jwt_identity())
    )
    ann.save()
    return jsonify(ann.to_dict()), 201


@dashboard_bp.route('/recent-activities', methods=['GET'])
@jwt_required()
def recent_activities():
    logs = AuditLog.objects.order_by('-timestamp').limit(20)
    return jsonify([l.to_dict() for l in logs]), 200


@dashboard_bp.route('/my-dashboard', methods=['GET'])
@jwt_required()
def my_dashboard():
    uid = int(get_jwt_identity())
    emp = Employee.objects(user_uid=uid).first()
    if not emp:
        return jsonify({}), 200
    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    att = Attendance.objects(
        employee_id=emp.uid,
        date__gte=today,
        date__lt=today + timedelta(days=1)
    ).first()
    return jsonify({
        'employee': emp.to_dict(),
        'today_attendance': att.to_dict() if att else None,
        'pending_leaves': LeaveRequest.objects(employee_id=emp.uid, status='pending').count()
    }), 200