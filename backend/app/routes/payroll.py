from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timedelta, timezone
from app.models import Payroll, Employee, Attendance, LeaveBalance, LeaveType, SalaryStructure

payroll_bp = Blueprint('payroll', __name__)

IST = timezone(timedelta(hours=5, minutes=30))

def now_ist():
    return datetime.now(IST).replace(tzinfo=None)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _emp_uid(jwt_uid):
    e = Employee.objects(user_uid=jwt_uid).first()
    return e.uid if e else None


@payroll_bp.route('', methods=['GET'])
@jwt_required()
def list_payroll():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = Payroll.objects
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
    month = request.args.get('month')
    year = request.args.get('year')
    status = request.args.get('status')
    if month:
        q = q.filter(month=_int(month))
    if year:
        q = q.filter(year=_int(year))
    if status:
        q = q.filter(status=status)
    page = _int(request.args.get('page', 1), 1)
    per_page = _int(request.args.get('per_page', 20), 20)
    all_recs = [r.to_dict() for r in q.order_by('-year', '-month')]
    total = len(all_recs)
    return jsonify({
        'payroll': all_recs[(page - 1) * per_page: page * per_page],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    }), 200


@payroll_bp.route('/process', methods=['POST'])
@jwt_required()
def process_payroll():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403

    data = request.get_json() or {}
    month = _int(data.get('month', datetime.utcnow().month))
    year = _int(data.get('year', datetime.utcnow().year))
    emp_ids = data.get('employee_ids')

    emps = Employee.objects(status='active')
    if emp_ids:
        emps = emps.filter(uid__in=emp_ids)

    WORKING_DAYS = 26
    STD_HOURS = 8
    TOTAL_HOURS = WORKING_DAYS * STD_HOURS
    start = datetime(year, month, 1)
    end = datetime(year, month + 1, 1) if month < 12 else datetime(year + 1, 1, 1)

    cl_type = LeaveType.objects(code='CL').first()
    sl_type = LeaveType.objects(code='SL').first()
    cl_id = cl_type.uid if cl_type else None
    sl_id = sl_type.uid if sl_type else None

    # Load salary structure once for all employees
    ss = SalaryStructure.objects(is_active=True).first()
    bp = ss.basic_percent / 100 if ss else 0.50
    hp = ss.hra_percent / 100 if ss else 0.20
    sp = ss.special_allowance_percent / 100 if ss else 0.10
    ta = ss.transport_allowance if ss else 1600
    ma = ss.medical_allowance if ss else 1250
    pf = ss.pf_percent / 100 if ss else 0.12
    ep = ss.esi_percent / 100 if ss else 0.0075
    pt = ss.professional_tax if ss else 200

    created = []
    for emp in emps:
        if Payroll.objects(employee_id=emp.uid, month=month, year=year).first():
            continue
        gross = emp.basic_salary or 0
        if gross <= 0:
            continue

        att_records = list(Attendance.objects(employee_id=emp.uid, date__gte=start, date__lt=end))
        present_days = sum(1 for r in att_records if r.status in ('present', 'late'))
        absent_days = max(0, WORKING_DAYS - present_days)
        working_hours = sum(r.working_hours or 0 for r in att_records)
        expected_hours = present_days * STD_HOURS
        short_hours = max(0, expected_hours - working_hours)
        overtime_hours = sum(r.overtime_hours or 0 for r in att_records)

        def _bal(lt_id):
            if not lt_id:
                return 0
            b = LeaveBalance.objects(employee_id=emp.uid, leave_type_id=lt_id, year=year).first()
            return b.balance if b else 0

        cl_bal = _bal(cl_id)
        sl_bal = _bal(sl_id)
        absent_after = absent_days
        cl_used = min(cl_bal, absent_after)
        absent_after -= cl_used
        sl_used = min(sl_bal, absent_after)
        absent_after -= sl_used

        per_day = gross / WORKING_DAYS
        per_hour = gross / TOTAL_HOURS
        absent_deduction = per_day * absent_after
        hour_deduction = per_hour * short_hours
        ot_earning = per_hour * overtime_hours * 1.5

        basic = gross * bp
        hra = gross * hp
        special = gross * sp
        gross_pay = basic + hra + special + ta + ma + ot_earning - absent_deduction - hour_deduction
        gross_pay = max(0, gross_pay)
        pf_ded = basic * pf
        esi_ded = gross_pay * ep if gross_pay <= 21000 else 0
        total_ded = pf_ded + esi_ded + pt
        net = max(0, gross_pay - total_ded)

        # Deduct used leave from balance AFTER salary calculation to avoid double-mutation
        def _deduct(lt_id, used):
            if lt_id and used > 0:
                b = LeaveBalance.objects(
                    employee_id=emp.uid, leave_type_id=lt_id, year=year
                ).first()
                if b:
                    b.used += used
                    b.save()

        _deduct(cl_id, cl_used)
        _deduct(sl_id, sl_used)

        p = Payroll(
            employee_id=emp.uid,
            month=month,
            year=year,
            working_days=WORKING_DAYS,
            present_days=present_days,
            basic=round(basic, 2),
            hra=round(hra, 2),
            transport=round(ta, 2),
            medical=round(ma, 2),
            special_allowance=round(special, 2),
            other_earnings=round(ot_earning, 2),
            gross_salary=round(gross_pay, 2),
            pf_deduction=round(pf_ded, 2),
            esi_deduction=round(esi_ded, 2),
            professional_tax=round(pt, 2),
            total_deductions=round(total_ded, 2),
            net_salary=round(net, 2),
            status='processed',
            processed_by=int(get_jwt_identity()),
            processed_at=datetime.utcnow()
        )
        p.save()
        created.append(p.to_dict())

    return jsonify({'message': f'{len(created)} payroll records processed', 'payroll': created}), 201


@payroll_bp.route('/<int:pid>', methods=['GET'])
@jwt_required()
def get_payroll(pid):
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    p = Payroll.objects(uid=pid).first()
    if not p:
        return jsonify({'error': 'Payroll record not found'}), 404
    if role == 'employee' and p.employee_id != _emp_uid(uid):
        return jsonify({'error': 'Forbidden'}), 403
    return jsonify(p.to_dict()), 200


@payroll_bp.route('/<int:pid>', methods=['PUT'])
@jwt_required()
def update_payroll(pid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    p = Payroll.objects(uid=pid).first()
    if not p:
        return jsonify({'error': 'Payroll record not found'}), 404
    data = request.get_json()
    for f in ('status', 'payment_mode', 'remarks', 'paid_at'):
        if f in data:
            setattr(p, f, data[f])
    if data.get('status') == 'paid' and not p.paid_at:
        p.paid_at = datetime.utcnow()
    p.save()
    return jsonify(p.to_dict()), 200


@payroll_bp.route('/<int:pid>/full', methods=['PUT'])
@jwt_required()
def update_payroll_full(pid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    p = Payroll.objects(uid=pid).first()
    if not p:
        return jsonify({'error': 'Payroll record not found'}), 404
    data = request.get_json()
    fields = [
        'basic', 'hra', 'transport', 'medical', 'special_allowance', 'other_earnings',
        'gross_salary', 'pf_deduction', 'esi_deduction', 'professional_tax',
        'tds', 'other_deductions', 'total_deductions', 'net_salary',
        'status', 'payment_mode', 'remarks', 'present_days'
    ]
    for f in fields:
        if f in data:
            setattr(p, f, data[f])
    p.save()
    return jsonify(p.to_dict()), 200


@payroll_bp.route('/payslip/<int:pid>', methods=['GET'])
@jwt_required()
def payslip(pid):
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    p = Payroll.objects(uid=pid).first()
    if not p:
        return jsonify({'error': 'Payroll record not found'}), 404
    if role == 'employee' and p.employee_id != _emp_uid(uid):
        return jsonify({'error': 'Forbidden'}), 403
    return jsonify(p.to_dict()), 200


@payroll_bp.route('/summary', methods=['GET'])
@jwt_required()
def summary():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    month = _int(request.args.get('month', now_ist().month))
    year = _int(request.args.get('year', now_ist().year))
    recs = list(Payroll.objects(month=month, year=year))
    return jsonify({
        'total_employees': len(recs),
        'total_gross': sum(r.gross_salary or 0 for r in recs),
        'total_net': sum(r.net_salary or 0 for r in recs),
        'total_deductions': sum(r.total_deductions or 0 for r in recs),
        'processed': sum(1 for r in recs if r.status == 'processed'),
        'paid': sum(1 for r in recs if r.status == 'paid'),
        'draft': sum(1 for r in recs if r.status == 'draft'),
        'pending': sum(1 for r in recs if r.status in ('draft', 'processed')),
    }), 200


@payroll_bp.route('/structures', methods=['GET'])
@jwt_required()
def get_structures():
    return jsonify([s.to_dict() for s in SalaryStructure.objects(is_active=True)]), 200


@payroll_bp.route('/structures', methods=['POST'])
@jwt_required()
def create_structure():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400
    ss = SalaryStructure(**{k: data[k] for k in data if k != 'id'})
    ss.save()
    return jsonify(ss.to_dict()), 201