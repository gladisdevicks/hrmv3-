from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timedelta, timezone
from app.models import Attendance, Employee, Holiday

IST = timezone(timedelta(hours=5, minutes=30))

def now_ist():
    """Return current datetime in IST."""
    return datetime.now(IST).replace(tzinfo=None)

attendance_bp = Blueprint('attendance', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _get_emp_uid(jwt_uid):
    emp = Employee.objects(user_uid=jwt_uid).first()
    return emp.uid if emp else None


def _parse_hhmm(s):
    """Parse HH:MM string, return datetime on a fixed base date for arithmetic."""
    return datetime.strptime(s, '%H:%M')


def _calc_working_hours(check_in_str, check_out_str, break_mins=0):
    """
    Calculate net working hours handling midnight crossings.
    check_in / check_out are 'HH:MM' strings.
    Returns (working_hours, overtime_hours) as floats.
    """
    ci = _parse_hhmm(check_in_str)
    co = _parse_hhmm(check_out_str)
    diff = co - ci
    # Handle overnight shift (negative diff means past midnight)
    if diff.total_seconds() < 0:
        diff += timedelta(days=1)
    total_minutes = int(diff.total_seconds()) // 60
    net_minutes = max(0, total_minutes - (break_mins or 0))
    working_hours = round(net_minutes / 60, 2)
    overtime_hours = round(max(0.0, working_hours - 8), 2)
    return working_hours, overtime_hours


@attendance_bp.route('', methods=['GET'])
@jwt_required()
def list_attendance():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = Attendance.objects

    if role == 'employee':
        emp_uid = _get_emp_uid(uid)
        q = q.filter(employee_id=emp_uid)
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))

    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    if date_from:
        q = q.filter(date__gte=datetime.strptime(date_from, '%Y-%m-%d'))
    if date_to:
        q = q.filter(date__lte=datetime.strptime(date_to, '%Y-%m-%d') + timedelta(days=1))

    month = request.args.get('month')
    year = request.args.get('year')
    if month and year:
        m = int(month)
        y = int(year)
        start = datetime(y, m, 1)
        end = datetime(y, m + 1, 1) if m < 12 else datetime(y + 1, 1, 1)
        q = q.filter(date__gte=start, date__lt=end)

    page = _int(request.args.get('page', 1), 1)
    per_page = _int(request.args.get('per_page', 50), 50)
    all_recs = [r.to_dict() for r in q.order_by('-date')]
    total = len(all_recs)
    return jsonify({
        'attendance': all_recs[(page - 1) * per_page: page * per_page],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    }), 200


@attendance_bp.route('/today', methods=['GET'])
@jwt_required()
def today_attendance():
    today = now_ist().replace(hour=0, minute=0, second=0, microsecond=0)
    records = Attendance.objects(date__gte=today, date__lt=today + timedelta(days=1))
    return jsonify([r.to_dict() for r in records]), 200


@attendance_bp.route('/checkin', methods=['POST'])
@jwt_required()
def checkin():
    uid = int(get_jwt_identity())
    emp_uid = _get_emp_uid(uid)
    if not emp_uid:
        return jsonify({'error': 'Employee not found'}), 404

    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)

    existing = Attendance.objects(
        employee_id=emp_uid, date__gte=today, date__lt=today + timedelta(days=1)
    ).first()
    if existing:
        return jsonify({'error': 'Already checked in today', 'attendance': existing.to_dict()}), 400

    rec = Attendance(
        employee_id=emp_uid,
        date=today,
        check_in=now.strftime('%H:%M'),
        status='present',
        source='web'
    )
    rec.save()
    return jsonify({'message': 'Checked in', 'time': rec.check_in, 'attendance': rec.to_dict()}), 201


@attendance_bp.route('/checkout', methods=['POST'])
@jwt_required()
def checkout():
    uid = int(get_jwt_identity())
    emp_uid = _get_emp_uid(uid)
    if not emp_uid:
        return jsonify({'error': 'Employee not found'}), 404

    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)

    rec = Attendance.objects(
        employee_id=emp_uid, date__gte=today, date__lt=today + timedelta(days=1)
    ).first()
    if not rec:
        return jsonify({'error': 'No check-in found for today'}), 404
    if rec.check_out:
        return jsonify({'error': 'Already checked out'}), 400

    # If an open break exists, auto-close it before checking out
    if rec.break_start and not rec.break_end:
        rec.break_end = now.strftime('%H:%M')
        bs = _parse_hhmm(rec.break_start)
        be = _parse_hhmm(rec.break_end)
        diff = be - bs
        if diff.total_seconds() < 0:
            diff += timedelta(days=1)
        rec.break_duration_minutes = (rec.break_duration_minutes or 0) + int(diff.total_seconds()) // 60

    rec.check_out = now.strftime('%H:%M')
    rec.working_hours, rec.overtime_hours = _calc_working_hours(
        rec.check_in, rec.check_out, rec.break_duration_minutes or 0
    )
    rec.save()
    return jsonify({'message': 'Checked out', 'time': rec.check_out, 'hours': rec.working_hours, 'break_minutes': rec.break_duration_minutes or 0, 'attendance': rec.to_dict()}), 200


@attendance_bp.route('/break/start', methods=['POST'])
@jwt_required()
def break_start():
    uid = int(get_jwt_identity())
    emp_uid = _get_emp_uid(uid)
    if not emp_uid:
        return jsonify({'error': 'Employee not found'}), 404
    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    rec = Attendance.objects(
        employee_id=emp_uid, date__gte=today, date__lt=today + timedelta(days=1)
    ).first()
    if not rec or not rec.check_in:
        return jsonify({'error': 'Not checked in'}), 400
    if rec.check_out:
        return jsonify({'error': 'Already checked out'}), 400
    if rec.break_start and not rec.break_end:
        return jsonify({'error': 'Break already started'}), 400
    rec.break_start = now.strftime('%H:%M')
    rec.break_end = None
    rec.save()
    return jsonify({'message': 'Break started', 'time': rec.break_start, 'break_start': rec.break_start}), 200


@attendance_bp.route('/break/end', methods=['POST'])
@jwt_required()
def break_end():
    uid = int(get_jwt_identity())
    emp_uid = _get_emp_uid(uid)
    if not emp_uid:
        return jsonify({'error': 'Employee not found'}), 404
    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    rec = Attendance.objects(
        employee_id=emp_uid, date__gte=today, date__lt=today + timedelta(days=1)
    ).first()
    if not rec or not rec.break_start:
        return jsonify({'error': 'Break not started'}), 400
    if rec.break_end:
        return jsonify({'error': 'Break already ended'}), 400
    rec.break_end = now.strftime('%H:%M')
    bs = _parse_hhmm(rec.break_start)
    be = _parse_hhmm(rec.break_end)
    diff = be - bs
    if diff.total_seconds() < 0:
        diff += timedelta(days=1)
    rec.break_duration_minutes = (rec.break_duration_minutes or 0) + int(diff.total_seconds()) // 60
    rec.save()
    return jsonify({'message': 'Break ended', 'time': rec.break_end, 'break_minutes': rec.break_duration_minutes, 'break_duration_minutes': rec.break_duration_minutes}), 200


@attendance_bp.route('/break/status', methods=['GET'])
@jwt_required()
def break_status():
    uid = int(get_jwt_identity())
    emp_uid = _get_emp_uid(uid)
    if not emp_uid:
        return jsonify({'error': 'Employee not found'}), 404
    now = now_ist()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    rec = Attendance.objects(
        employee_id=emp_uid, date__gte=today, date__lt=today + timedelta(days=1)
    ).first()
    if not rec:
        return jsonify({'on_break': False, 'break_minutes': 0, 'break_duration_minutes': 0}), 200
    on_break = bool(rec.break_start and not rec.break_end)
    return jsonify({
        'on_break': on_break,
        'break_start': rec.break_start,
        'break_minutes': rec.break_duration_minutes or 0,
        'break_duration_minutes': rec.break_duration_minutes or 0
    }), 200


@attendance_bp.route('', methods=['POST'])
@jwt_required()
def mark_attendance():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr', 'manager'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or 'employee_id' not in data:
        return jsonify({'error': 'employee_id is required'}), 400

    def _date(s):
        try:
            return datetime.strptime(s, '%Y-%m-%d')
        except (ValueError, TypeError):
            return datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

    check_in = data.get('check_in')
    check_out = data.get('check_out')
    working_hours = float(data.get('working_hours') or 0)
    overtime_hours = 0.0
    # Auto-compute hours if both times provided
    if check_in and check_out and working_hours == 0:
        try:
            working_hours, overtime_hours = _calc_working_hours(check_in, check_out)
        except ValueError:
            pass

    rec = Attendance(
        employee_id=_int(data['employee_id']),
        date=_date(data.get('date')),
        check_in=check_in,
        check_out=check_out,
        status=data.get('status', 'present'),
        working_hours=working_hours,
        overtime_hours=overtime_hours,
        notes=data.get('notes'),
        source='manual'
    )
    rec.save()
    return jsonify(rec.to_dict()), 201

@attendance_bp.route('/<int:aid>', methods=['GET'])
@jwt_required()
def get_attendance(aid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr', 'manager'):
        return jsonify({'error': 'Forbidden'}), 403
    rec = Attendance.objects(uid=aid).first()
    if not rec:
        return jsonify({'error': 'Attendance record not found'}), 404
    return jsonify(rec.to_dict()), 200

@attendance_bp.route('/<int:aid>', methods=['PUT'])
@jwt_required()
def update_attendance(aid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr', 'manager'):
        return jsonify({'error': 'Forbidden'}), 403
    rec = Attendance.objects(uid=aid).first()
    if not rec:
        return jsonify({'error': 'Attendance record not found'}), 404
    data = request.get_json()
    for f in ('check_in', 'check_out', 'status', 'working_hours', 'notes', 'overtime_hours'):
        if f in data:
            setattr(rec, f, data[f] if data[f] != '' else None)
    # Recompute hours if times changed and not explicitly provided
    if ('check_in' in data or 'check_out' in data):
        ci = rec.check_in
        co = rec.check_out
        if ci and co and 'working_hours' not in data:
            try:
                rec.working_hours, rec.overtime_hours = _calc_working_hours(
                    ci, co, rec.break_duration_minutes or 0
                )
            except ValueError:
                pass
    rec.save()
    return jsonify(rec.to_dict()), 200


@attendance_bp.route('/summary', methods=['GET'])
@jwt_required()
def summary():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    month = _int(request.args.get('month', now_ist().month))
    year = _int(request.args.get('year', now_ist().year))
    start = datetime(year, month, 1)
    end = datetime(year, month + 1, 1) if month < 12 else datetime(year + 1, 1, 1)
    q = Attendance.objects(date__gte=start, date__lt=end)
    if role == 'employee':
        q = q.filter(employee_id=_get_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
    records = list(q)
    return jsonify({
        'total': len(records),
        'present': sum(1 for r in records if r.status == 'present'),
        'absent': sum(1 for r in records if r.status == 'absent'),
        'late': sum(1 for r in records if r.status == 'late'),
        'half_day': sum(1 for r in records if r.status == 'half_day'),
        'working_hours': round(sum(r.working_hours or 0 for r in records), 2),
        'overtime_hours': round(sum(r.overtime_hours or 0 for r in records), 2),
    }), 200


@attendance_bp.route('/holidays', methods=['GET'])
@jwt_required()
def get_holidays():
    year = _int(request.args.get('year', datetime.utcnow().year))
    return jsonify([h.to_dict() for h in Holiday.objects(year=year)]), 200


@attendance_bp.route('/holidays', methods=['POST'])
@jwt_required()
def create_holiday():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('date') or not data.get('name'):
        return jsonify({'error': 'name and date are required'}), 400
    dt = datetime.strptime(data['date'], '%Y-%m-%d')
    h = Holiday(
        name=data['name'],
        date=dt,
        type=data.get('type', 'national'),
        description=data.get('description'),
        year=dt.year,
        is_active=True
    )
    h.save()
    return jsonify(h.to_dict()), 201