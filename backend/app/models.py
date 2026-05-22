from mongoengine import (
    Document, EmbeddedDocument,
    StringField, IntField, FloatField, BooleanField,
    DateTimeField, DateField, ReferenceField, ListField,
    EmbeddedDocumentField, ObjectIdField, SequenceField
)
from datetime import datetime


# ─────────────────────────────────────────────
#  COUNTER (auto-increment replacement)
# ─────────────────────────────────────────────
class Counter(Document):
    name  = StringField(required=True, unique=True)
    value = IntField(default=0)
    meta  = {'collection': 'counters'}

def next_id(name):
    c = Counter.objects(name=name).modify(upsert=True, new=True, inc__value=1)
    return c.value


# ─────────────────────────────────────────────
#  USER
# ─────────────────────────────────────────────
class User(Document):
    uid        = IntField(unique=True)          # replaces integer PK
    username   = StringField(max_length=80, unique=True, required=True)
    email      = StringField(max_length=120, unique=True, required=True)
    password_hash = StringField(max_length=255, required=True)
    role       = StringField(max_length=20, default='employee')  # admin hr manager employee
    first_name = StringField(max_length=80)
    last_name  = StringField(max_length=80)
    is_active  = BooleanField(default=True)
    last_login = DateTimeField()
    created_at = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'users'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('user')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'username': self.username, 'email': self.email,
            'role': self.role, 'first_name': self.first_name,
            'last_name': self.last_name, 'is_active': self.is_active,
            'last_login': self.last_login.isoformat() if self.last_login else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# ─────────────────────────────────────────────
#  DEPARTMENT
# ─────────────────────────────────────────────
class Department(Document):
    uid         = IntField(unique=True)
    name        = StringField(max_length=100, required=True)
    code        = StringField(max_length=20, unique=True, sparse=True)
    description = StringField()
    head_id     = IntField()                    # employee uid
    is_active   = BooleanField(default=True)
    created_at  = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'departments'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('department')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'name': self.name, 'code': self.code,
            'description': self.description, 'head_id': self.head_id,
            'is_active': self.is_active
        }


# ─────────────────────────────────────────────
#  DESIGNATION
# ─────────────────────────────────────────────
class Designation(Document):
    uid           = IntField(unique=True)
    name          = StringField(max_length=100, required=True)
    department_id = IntField()
    level         = IntField(default=1)
    is_active     = BooleanField(default=True)
    created_at    = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'designations'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('designation')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'name': self.name, 'department_id': self.department_id,
            'level': self.level, 'is_active': self.is_active
        }


# ─────────────────────────────────────────────
#  EMPLOYEE
# ─────────────────────────────────────────────
class Employee(Document):
    uid                     = IntField(unique=True)
    employee_id             = StringField(max_length=20, unique=True, required=True)
    user_uid                = IntField()        # references User.uid
    first_name              = StringField(max_length=80, required=True)
    last_name               = StringField(max_length=80, required=True)
    email                   = StringField(max_length=120, required=True)
    phone                   = StringField(max_length=20)
    department_id           = IntField()
    designation_id          = IntField()
    manager_id              = IntField()
    date_of_joining         = DateTimeField()
    date_of_birth           = DateTimeField()
    gender                  = StringField(max_length=10)
    address                 = StringField()
    city                    = StringField(max_length=80)
    state                   = StringField(max_length=80)
    country                 = StringField(max_length=80, default='India')
    pincode                 = StringField(max_length=10)
    emergency_contact_name  = StringField(max_length=100)
    emergency_contact_phone = StringField(max_length=20)
    employment_type         = StringField(max_length=20, default='full_time')
    status                  = StringField(max_length=20, default='active')
    basic_salary            = FloatField(default=0)
    bank_account            = StringField(max_length=30)
    bank_name               = StringField(max_length=100)
    pan_number              = StringField(max_length=20)
    profile_photo           = StringField(max_length=255)
    location                = StringField(max_length=100)
    work_mode               = StringField(max_length=20, default='office')
    probation_end_date      = DateTimeField()
    notice_period_days      = IntField(default=30)
    created_at              = DateTimeField(default=datetime.utcnow)
    updated_at              = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'employees'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('employee')
        self.updated_at = datetime.utcnow()
        return super().save(*args, **kwargs)

    def _dept(self):
        if self.department_id:
            return Department.objects(uid=self.department_id).first()
        return None

    def _desig(self):
        if self.designation_id:
            return Designation.objects(uid=self.designation_id).first()
        return None

    def _manager(self):
        if self.manager_id:
            return Employee.objects(uid=self.manager_id).first()
        return None

    def to_dict(self, full=False):
        dept  = self._dept()
        desig = self._desig()
        mgr   = self._manager()
        d = {
            'id': self.uid, 'employee_id': self.employee_id,
            'first_name': self.first_name, 'last_name': self.last_name,
            'full_name': f'{self.first_name} {self.last_name}',
            'email': self.email, 'phone': self.phone,
            'department_id': self.department_id,
            'department_name': dept.name if dept else None,
            'designation_id': self.designation_id,
            'designation_name': desig.name if desig else None,
            'manager_id': self.manager_id,
            'manager_name': f'{mgr.first_name} {mgr.last_name}' if mgr else None,
            'date_of_joining': self.date_of_joining.date().isoformat() if self.date_of_joining else None,
            'joining_date': self.date_of_joining.date().isoformat() if self.date_of_joining else None,
            'employment_type': self.employment_type,
            'status': self.status, 'employment_status': self.status,
            'gender': self.gender, 'profile_photo': self.profile_photo,
            'location': self.location, 'work_mode': self.work_mode,
            'employee_code': self.employee_id, 'work_email': self.email,
            'work_phone': self.phone,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
        if full:
            d.update({
                'date_of_birth': self.date_of_birth.date().isoformat() if self.date_of_birth else None,
                'blood_group': None, 'personal_email': None,
                'personal_phone': self.phone,
                'address': self.address, 'city': self.city,
                'state': self.state, 'country': self.country, 'pincode': self.pincode,
                'emergency_contact_name': self.emergency_contact_name,
                'emergency_contact_phone': self.emergency_contact_phone,
                'basic_salary': self.basic_salary,
                'bank_account': self.bank_account,
                'bank_account_number': self.bank_account,
                'bank_name': self.bank_name, 'ifsc_code': None,
                'pan_number': self.pan_number, 'aadhar_number': None,
                'pf_number': None, 'uan_number': None,
                'termination_date': None,
                'probation_end_date': self.probation_end_date.date().isoformat() if self.probation_end_date else None,
                'notice_period_days': self.notice_period_days,
                'user_id': self.user_uid
            })
        return d


# ─────────────────────────────────────────────
#  ATTENDANCE
# ─────────────────────────────────────────────
class Attendance(Document):
    uid                    = IntField(unique=True)
    employee_id            = IntField(required=True)   # Employee.uid
    date                   = DateTimeField(required=True)
    check_in               = StringField(max_length=5) # "HH:MM"
    check_out              = StringField(max_length=5)
    status                 = StringField(max_length=20, default='present')
    working_hours          = FloatField(default=0)
    overtime_hours         = FloatField(default=0)
    notes                  = StringField()
    source                 = StringField(max_length=20, default='manual')
    break_start            = StringField(max_length=5)
    break_end              = StringField(max_length=5)
    break_duration_minutes = IntField(default=0)
    created_at             = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'attendance'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('attendance')
        return super().save(*args, **kwargs)

    def _emp(self):
        return Employee.objects(uid=self.employee_id).first()

    def to_dict(self):
        emp = self._emp()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'date': self.date.date().isoformat() if self.date else None,
            'check_in': self.check_in, 'check_out': self.check_out,
            'status': self.status, 'working_hours': self.working_hours,
            'overtime_hours': self.overtime_hours, 'notes': self.notes,
            'source': self.source,
            'break_duration_minutes': self.break_duration_minutes
        }


# ─────────────────────────────────────────────
#  LEAVE TYPE
# ─────────────────────────────────────────────
class LeaveType(Document):
    uid              = IntField(unique=True)
    name             = StringField(max_length=100, required=True)
    code             = StringField(max_length=10, unique=True, sparse=True)
    days_allowed     = IntField(default=0)
    carry_forward    = BooleanField(default=False)
    max_carry_forward= IntField(default=0)
    is_paid          = BooleanField(default=True)
    description      = StringField()
    is_active        = BooleanField(default=True)
    created_at       = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'leave_types'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('leave_type')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'name': self.name, 'code': self.code,
            'days_allowed': self.days_allowed, 'carry_forward': self.carry_forward,
            'max_carry_forward': self.max_carry_forward, 'is_paid': self.is_paid,
            'description': self.description, 'is_active': self.is_active
        }


# ─────────────────────────────────────────────
#  LEAVE BALANCE
# ─────────────────────────────────────────────
class LeaveBalance(Document):
    uid           = IntField(unique=True)
    employee_id   = IntField(required=True)
    leave_type_id = IntField(required=True)
    year          = IntField(required=True)
    allocated     = FloatField(default=0)
    used          = FloatField(default=0)
    pending       = FloatField(default=0)
    carried_forward = FloatField(default=0)
    meta = {'collection': 'leave_balances'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('leave_balance')
        return super().save(*args, **kwargs)

    @property
    def balance(self):
        return self.allocated + self.carried_forward - self.used - self.pending

    def to_dict(self):
        lt = LeaveType.objects(uid=self.leave_type_id).first()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'leave_type_id': self.leave_type_id,
            'leave_type_name': lt.name if lt else None,
            'year': self.year, 'allocated': self.allocated,
            'used': self.used, 'pending': self.pending,
            'carried_forward': self.carried_forward,
            'balance': self.balance
        }


# ─────────────────────────────────────────────
#  LEAVE REQUEST
# ─────────────────────────────────────────────
class LeaveRequest(Document):
    uid              = IntField(unique=True)
    employee_id      = IntField(required=True)
    leave_type_id    = IntField(required=True)
    start_date       = DateTimeField(required=True)
    end_date         = DateTimeField(required=True)
    days             = FloatField(required=True)
    reason           = StringField()
    status           = StringField(max_length=20, default='pending')
    approved_by      = IntField()               # User.uid
    approved_at      = DateTimeField()
    rejection_reason = StringField()
    applied_at       = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'leave_requests'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('leave_request')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first()
        lt  = LeaveType.objects(uid=self.leave_type_id).first()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'leave_type_id': self.leave_type_id,
            'leave_type_name': lt.name if lt else None,
            'start_date': self.start_date.date().isoformat() if self.start_date else None,
            'end_date': self.end_date.date().isoformat() if self.end_date else None,
            'days': self.days, 'reason': self.reason, 'status': self.status,
            'approved_by': self.approved_by,
            'approved_at': self.approved_at.isoformat() if self.approved_at else None,
            'rejection_reason': self.rejection_reason,
            'applied_at': self.applied_at.isoformat() if self.applied_at else None
        }


# ─────────────────────────────────────────────
#  HOLIDAY
# ─────────────────────────────────────────────
class Holiday(Document):
    uid         = IntField(unique=True)
    name        = StringField(max_length=100, required=True)
    date        = DateTimeField(required=True)
    type        = StringField(max_length=20, default='national')
    description = StringField()
    year        = IntField()
    is_active   = BooleanField(default=True)
    meta = {'collection': 'holidays'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('holiday')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'name': self.name,
            'date': self.date.date().isoformat() if self.date else None,
            'type': self.type, 'description': self.description,
            'year': self.year, 'is_active': self.is_active
        }


# ─────────────────────────────────────────────
#  SALARY STRUCTURE
# ─────────────────────────────────────────────
class SalaryStructure(Document):
    uid                      = IntField(unique=True)
    name                     = StringField(max_length=100, required=True)
    basic_percent            = FloatField(default=50)
    hra_percent              = FloatField(default=20)
    transport_allowance      = FloatField(default=1600)
    medical_allowance        = FloatField(default=1250)
    special_allowance_percent= FloatField(default=10)
    pf_percent               = FloatField(default=12)
    esi_percent              = FloatField(default=0.75)
    professional_tax         = FloatField(default=200)
    is_active                = BooleanField(default=True)
    created_at               = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'salary_structures'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('salary_structure')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'name': self.name,
            'basic_percent': self.basic_percent, 'hra_percent': self.hra_percent,
            'transport_allowance': self.transport_allowance,
            'medical_allowance': self.medical_allowance,
            'special_allowance_percent': self.special_allowance_percent,
            'pf_percent': self.pf_percent, 'esi_percent': self.esi_percent,
            'professional_tax': self.professional_tax, 'is_active': self.is_active
        }


# ─────────────────────────────────────────────
#  PAYROLL
# ─────────────────────────────────────────────
class Payroll(Document):
    uid               = IntField(unique=True)
    employee_id       = IntField(required=True)
    month             = IntField(required=True)
    year              = IntField(required=True)
    working_days      = IntField(default=0)
    present_days      = FloatField(default=0)
    basic             = FloatField(default=0)
    hra               = FloatField(default=0)
    transport         = FloatField(default=0)
    medical           = FloatField(default=0)
    special_allowance = FloatField(default=0)
    other_earnings    = FloatField(default=0)
    gross_salary      = FloatField(default=0)
    pf_deduction      = FloatField(default=0)
    esi_deduction     = FloatField(default=0)
    professional_tax  = FloatField(default=0)
    tds               = FloatField(default=0)
    other_deductions  = FloatField(default=0)
    total_deductions  = FloatField(default=0)
    net_salary        = FloatField(default=0)
    status            = StringField(max_length=20, default='draft')
    processed_by      = IntField()
    processed_at      = DateTimeField()
    paid_at           = DateTimeField()
    payment_mode      = StringField(max_length=30, default='bank_transfer')
    remarks           = StringField()
    created_at        = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'payroll'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('payroll')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp  = Employee.objects(uid=self.employee_id).first()
        dept = emp._dept() if emp else None
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'employee_code': emp.employee_id if emp else None,
            'department': dept.name if dept else None,
            'month': self.month, 'year': self.year,
            'working_days': self.working_days, 'present_days': self.present_days,
            'basic': self.basic, 'hra': self.hra, 'transport': self.transport,
            'medical': self.medical, 'special_allowance': self.special_allowance,
            'other_earnings': self.other_earnings, 'gross_salary': self.gross_salary,
            'pf_deduction': self.pf_deduction, 'esi_deduction': self.esi_deduction,
            'professional_tax': self.professional_tax, 'tds': self.tds,
            'other_deductions': self.other_deductions,
            'total_deductions': self.total_deductions,
            'net_salary': self.net_salary, 'status': self.status,
            'processed_at': self.processed_at.isoformat() if self.processed_at else None,
            'paid_at': self.paid_at.isoformat() if self.paid_at else None,
            'payment_mode': self.payment_mode, 'remarks': self.remarks
        }


# ─────────────────────────────────────────────
#  PERFORMANCE REVIEW
# ─────────────────────────────────────────────
class PerformanceReview(Document):
    uid                  = IntField(unique=True)
    employee_id          = IntField(required=True)
    reviewer_id          = IntField(required=True)   # User.uid
    review_period        = StringField(max_length=50)
    review_type          = StringField(max_length=30, default='annual')
    overall_rating       = FloatField(default=0)
    technical_rating     = FloatField(default=0)
    communication_rating = FloatField(default=0)
    teamwork_rating      = FloatField(default=0)
    leadership_rating    = FloatField(default=0)
    achievements         = StringField()
    improvements         = StringField()
    goals_next_period    = StringField()
    manager_comments     = StringField()
    employee_comments    = StringField()
    status               = StringField(max_length=20, default='draft')
    due_date             = DateTimeField()
    submitted_at         = DateTimeField()
    acknowledged_at      = DateTimeField()
    created_at           = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'performance_reviews'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('performance_review')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'reviewer_id': self.reviewer_id,
            'review_period': self.review_period, 'review_type': self.review_type,
            'overall_rating': self.overall_rating,
            'technical_rating': self.technical_rating,
            'communication_rating': self.communication_rating,
            'teamwork_rating': self.teamwork_rating,
            'leadership_rating': self.leadership_rating,
            'achievements': self.achievements, 'improvements': self.improvements,
            'goals_next_period': self.goals_next_period,
            'manager_comments': self.manager_comments,
            'employee_comments': self.employee_comments,
            'status': self.status,
            'due_date': self.due_date.date().isoformat() if self.due_date else None,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# ─────────────────────────────────────────────
#  GOAL
# ─────────────────────────────────────────────
class Goal(Document):
    uid           = IntField(unique=True)
    employee_id   = IntField(required=True)
    title         = StringField(max_length=200, required=True)
    description   = StringField()
    target_value  = StringField(max_length=100)
    current_value = StringField(max_length=100)
    progress      = FloatField(default=0)
    priority      = StringField(max_length=20, default='medium')
    status        = StringField(max_length=20, default='active')
    due_date      = DateTimeField()
    period        = StringField(max_length=30)
    created_at    = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'goals'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('goal')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'title': self.title, 'description': self.description,
            'target_value': self.target_value, 'current_value': self.current_value,
            'progress': self.progress, 'priority': self.priority, 'status': self.status,
            'due_date': self.due_date.date().isoformat() if self.due_date else None,
            'period': self.period,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# ─────────────────────────────────────────────
#  JOB POSTING
# ─────────────────────────────────────────────
class JobPosting(Document):
    uid            = IntField(unique=True)
    title          = StringField(max_length=200, required=True)
    department_id  = IntField()
    description    = StringField()
    requirements   = StringField()
    responsibilities= StringField()
    location       = StringField(max_length=100)
    job_type       = StringField(max_length=30, default='full_time')
    experience_min = IntField(default=0)
    experience_max = IntField(default=5)
    salary_min     = FloatField()
    salary_max     = FloatField()
    openings       = IntField(default=1)
    status         = StringField(max_length=20, default='open')
    posted_at      = DateTimeField(default=datetime.utcnow)
    deadline       = DateTimeField()
    created_by     = IntField()
    meta = {'collection': 'job_postings'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('job_posting')
        return super().save(*args, **kwargs)

    def to_dict(self):
        dept  = Department.objects(uid=self.department_id).first() if self.department_id else None
        count = Application.objects(job_id=self.uid).count()
        return {
            'id': self.uid, 'title': self.title,
            'department_id': self.department_id,
            'department_name': dept.name if dept else None,
            'description': self.description, 'requirements': self.requirements,
            'responsibilities': self.responsibilities, 'location': self.location,
            'job_type': self.job_type,
            'experience_min': self.experience_min, 'experience_max': self.experience_max,
            'salary_min': self.salary_min, 'salary_max': self.salary_max,
            'openings': self.openings, 'status': self.status,
            'posted_at': self.posted_at.isoformat() if self.posted_at else None,
            'deadline': self.deadline.date().isoformat() if self.deadline else None,
            'application_count': count
        }


# ─────────────────────────────────────────────
#  APPLICATION
# ─────────────────────────────────────────────
class Application(Document):
    uid              = IntField(unique=True)
    job_id           = IntField(required=True)
    candidate_name   = StringField(max_length=150, required=True)
    candidate_email  = StringField(max_length=120, required=True)
    candidate_phone  = StringField(max_length=20)
    resume_url       = StringField(max_length=255)
    cover_letter     = StringField()
    experience_years = FloatField(default=0)
    current_company  = StringField(max_length=150)
    current_ctc      = FloatField()
    expected_ctc     = FloatField()
    notice_period    = IntField(default=0)
    skills           = StringField()
    status           = StringField(max_length=30, default='applied')
    interview_date   = DateTimeField()
    interview_notes  = StringField()
    rating           = FloatField()
    applied_at       = DateTimeField(default=datetime.utcnow)
    updated_at       = DateTimeField(default=datetime.utcnow)
    assigned_to      = IntField()
    meta = {'collection': 'applications'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('application')
        self.updated_at = datetime.utcnow()
        return super().save(*args, **kwargs)

    def to_dict(self):
        job = JobPosting.objects(uid=self.job_id).first()
        return {
            'id': self.uid, 'job_id': self.job_id,
            'job_title': job.title if job else None,
            'candidate_name': self.candidate_name,
            'candidate_email': self.candidate_email,
            'candidate_phone': self.candidate_phone,
            'resume_url': self.resume_url, 'cover_letter': self.cover_letter,
            'experience_years': self.experience_years,
            'current_company': self.current_company,
            'current_ctc': self.current_ctc, 'expected_ctc': self.expected_ctc,
            'notice_period': self.notice_period, 'skills': self.skills,
            'status': self.status,
            'interview_date': self.interview_date.isoformat() if self.interview_date else None,
            'interview_notes': self.interview_notes, 'rating': self.rating,
            'applied_at': self.applied_at.isoformat() if self.applied_at else None
        }


# ─────────────────────────────────────────────
#  ONBOARDING TASK
# ─────────────────────────────────────────────
class OnboardingTask(Document):
    uid          = IntField(unique=True)
    employee_id  = IntField(required=True)
    task_name    = StringField(max_length=200, required=True)
    description  = StringField()
    category     = StringField(max_length=50, default='general')
    assigned_to  = IntField()
    due_date     = DateTimeField()
    status       = StringField(max_length=20, default='pending')
    priority     = StringField(max_length=20, default='medium')
    completed_at = DateTimeField()
    notes        = StringField()
    created_at   = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'onboarding_tasks'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('onboarding_task')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'task_name': self.task_name, 'description': self.description,
            'category': self.category, 'assigned_to': self.assigned_to,
            'due_date': self.due_date.date().isoformat() if self.due_date else None,
            'status': self.status, 'priority': self.priority,
            'completed': self.status == 'completed',
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# ─────────────────────────────────────────────
#  TRAINING COURSE
# ─────────────────────────────────────────────
class TrainingCourse(Document):
    uid                   = IntField(unique=True)
    title                 = StringField(max_length=200, required=True)
    description           = StringField()
    instructor            = StringField(max_length=150)
    category              = StringField(max_length=80)
    duration_hours        = FloatField(default=1)
    mode                  = StringField(max_length=30, default='online')
    max_participants      = IntField()
    start_date            = DateTimeField()
    end_date              = DateTimeField()
    status                = StringField(max_length=20, default='upcoming')
    pass_score            = FloatField(default=70)
    certificate_available = BooleanField(default=False)
    thumbnail             = StringField(max_length=255)
    created_by            = IntField()
    created_at            = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'training_courses'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('training_course')
        return super().save(*args, **kwargs)

    def to_dict(self):
        count = EmployeeTraining.objects(course_id=self.uid).count()
        return {
            'id': self.uid, 'title': self.title, 'description': self.description,
            'instructor': self.instructor, 'category': self.category,
            'duration_hours': self.duration_hours, 'mode': self.mode, 'type': self.mode,
            'max_participants': self.max_participants,
            'start_date': self.start_date.date().isoformat() if self.start_date else None,
            'end_date': self.end_date.date().isoformat() if self.end_date else None,
            'status': self.status, 'pass_score': self.pass_score,
            'certificate_available': self.certificate_available,
            'enrollment_count': count, 'enrolled_count': count,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# ─────────────────────────────────────────────
#  EMPLOYEE TRAINING (enrollment)
# ─────────────────────────────────────────────
class EmployeeTraining(Document):
    uid             = IntField(unique=True)
    employee_id     = IntField(required=True)
    course_id       = IntField(required=True)
    enrolled_at     = DateTimeField(default=datetime.utcnow)
    completed_at    = DateTimeField()
    status          = StringField(max_length=20, default='enrolled')
    score           = FloatField()
    certificate_url = StringField(max_length=255)
    feedback        = StringField()
    meta = {'collection': 'employee_training'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('employee_training')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp    = Employee.objects(uid=self.employee_id).first()
        course = TrainingCourse.objects(uid=self.course_id).first()
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'employee_code': emp.employee_id if emp else None,
            'course_id': self.course_id,
            'course_title': course.title if course else None,
            'course_type': course.mode if course else None,
            'instructor': course.instructor if course else None,
            'enrolled_at': self.enrolled_at.isoformat() if self.enrolled_at else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'status': self.status, 'score': self.score,
            'certificate_url': self.certificate_url, 'feedback': self.feedback
        }


# ─────────────────────────────────────────────
#  DOCUMENT
# ─────────────────────────────────────────────
class HRMDocument(Document):
    uid             = IntField(unique=True)
    employee_id     = IntField()
    name            = StringField(max_length=200, required=True)
    doc_type        = StringField(max_length=50)
    category        = StringField(max_length=50, default='general')
    file_url        = StringField(max_length=255)
    file_size       = IntField()
    file_type       = StringField(max_length=20)
    description     = StringField()
    is_confidential = BooleanField(default=False)
    expiry_date     = DateTimeField()
    uploaded_by     = IntField()
    uploaded_at     = DateTimeField(default=datetime.utcnow)
    is_active       = BooleanField(default=True)
    meta = {'collection': 'documents'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('document')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first() if self.employee_id else None
        return {
            'id': self.uid, 'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'employee_code': emp.employee_id if emp else None,
            'name': self.name, 'title': self.name,
            'doc_type': self.doc_type, 'category': self.category,
            'file_url': self.file_url, 'file_path': self.file_url,
            'file_name': self.file_url.split('/')[-1] if self.file_url else self.name,
            'file_size': self.file_size, 'file_type': self.file_type,
            'description': self.description, 'is_confidential': self.is_confidential,
            'expiry_date': self.expiry_date.date().isoformat() if self.expiry_date else None,
            'uploaded_by': self.uploaded_by,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None,
            'created_at': self.uploaded_at.isoformat() if self.uploaded_at else None,
            'is_active': self.is_active
        }


# ─────────────────────────────────────────────
#  HELPDESK TICKET
# ─────────────────────────────────────────────
class HelpdeskTicket(Document):
    uid         = IntField(unique=True)
    ticket_no   = StringField(max_length=20, unique=True, sparse=True)
    employee_id = IntField(required=True)
    subject     = StringField(max_length=200, required=True)
    description = StringField()
    category    = StringField(max_length=50)
    priority    = StringField(max_length=20, default='medium')
    status      = StringField(max_length=20, default='open')
    assigned_to = IntField()
    resolution  = StringField()
    created_at  = DateTimeField(default=datetime.utcnow)
    updated_at  = DateTimeField(default=datetime.utcnow)
    resolved_at = DateTimeField()
    closed_at   = DateTimeField()
    meta = {'collection': 'helpdesk_tickets'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('helpdesk_ticket')
        self.updated_at = datetime.utcnow()
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first()
        return {
            'id': self.uid, 'ticket_no': self.ticket_no,
            'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'employee_code': emp.employee_id if emp else None,
            'subject': self.subject, 'description': self.description,
            'category': self.category, 'priority': self.priority, 'status': self.status,
            'assigned_to': self.assigned_to, 'resolution': self.resolution,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'resolved_at': self.resolved_at.isoformat() if self.resolved_at else None
        }


# ─────────────────────────────────────────────
#  ASSET
# ─────────────────────────────────────────────
class Asset(Document):
    uid             = IntField(unique=True)
    asset_tag       = StringField(max_length=30, unique=True, sparse=True)
    name            = StringField(max_length=200, required=True)
    asset_type      = StringField(max_length=50)
    brand           = StringField(max_length=100)
    model           = StringField(max_length=100)
    serial_number   = StringField(max_length=100)
    purchase_date   = DateTimeField()
    purchase_cost   = FloatField()
    warranty_expiry = DateTimeField()
    location        = StringField(max_length=100)
    status          = StringField(max_length=20, default='available')
    assigned_to     = IntField()                # Employee.uid
    assigned_date   = DateTimeField()
    return_date     = DateTimeField()
    condition       = StringField(max_length=20, default='good')
    notes           = StringField()
    created_at      = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'assets'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('asset')
        return super().save(*args, **kwargs)

    def to_dict(self):
        assignee = Employee.objects(uid=self.assigned_to).first() if self.assigned_to else None
        return {
            'id': self.uid, 'asset_tag': self.asset_tag, 'name': self.name,
            'asset_type': self.asset_type, 'brand': self.brand, 'model': self.model,
            'serial_number': self.serial_number,
            'purchase_date': self.purchase_date.date().isoformat() if self.purchase_date else None,
            'purchase_cost': self.purchase_cost, 'purchase_price': self.purchase_cost,
            'warranty_expiry': self.warranty_expiry.date().isoformat() if self.warranty_expiry else None,
            'location': self.location, 'status': self.status,
            'assigned_to': self.assigned_to,
            'assignee_name': f'{assignee.first_name} {assignee.last_name}' if assignee else None,
            'assigned_to_name': f'{assignee.first_name} {assignee.last_name}' if assignee else None,
            'assigned_to_code': assignee.employee_id if assignee else None,
            'assigned_date': self.assigned_date.date().isoformat() if self.assigned_date else None,
            'return_date': self.return_date.date().isoformat() if self.return_date else None,
            'condition': self.condition, 'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# ─────────────────────────────────────────────
#  EXPENSE
# ─────────────────────────────────────────────
class Expense(Document):
    uid              = IntField(unique=True)
    expense_no       = StringField(max_length=20, unique=True, sparse=True)
    employee_id      = IntField(required=True)
    title            = StringField(max_length=200, required=True)
    amount           = FloatField(required=True)
    category         = StringField(max_length=50)
    expense_date     = DateTimeField(required=True)
    receipt_url      = StringField(max_length=255)
    description      = StringField()
    project          = StringField(max_length=100)
    status           = StringField(max_length=20, default='pending')
    approved_by      = IntField()
    approved_at      = DateTimeField()
    rejection_reason = StringField()
    paid_at          = DateTimeField()
    payment_mode     = StringField(max_length=30)
    submitted_at     = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'expenses'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('expense')
        return super().save(*args, **kwargs)

    def to_dict(self):
        emp = Employee.objects(uid=self.employee_id).first()
        return {
            'id': self.uid, 'expense_no': self.expense_no,
            'employee_id': self.employee_id,
            'employee_name': f'{emp.first_name} {emp.last_name}' if emp else None,
            'title': self.title, 'amount': self.amount, 'category': self.category,
            'expense_date': self.expense_date.date().isoformat() if self.expense_date else None,
            'receipt_url': self.receipt_url, 'description': self.description,
            'project': self.project, 'status': self.status,
            'approved_by': self.approved_by,
            'approved_at': self.approved_at.isoformat() if self.approved_at else None,
            'rejection_reason': self.rejection_reason,
            'paid_at': self.paid_at.isoformat() if self.paid_at else None,
            'payment_mode': self.payment_mode,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None
        }


# ─────────────────────────────────────────────
#  AUDIT LOG
# ─────────────────────────────────────────────
class AuditLog(Document):
    uid        = IntField(unique=True)
    user_id    = IntField()
    action     = StringField(max_length=50, required=True)
    module     = StringField(max_length=50)
    record_id  = IntField()
    details    = StringField()
    ip_address = StringField(max_length=45)
    user_agent = StringField(max_length=255)
    timestamp  = DateTimeField(default=datetime.utcnow)
    meta = {'collection': 'audit_logs'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('audit_log')
        return super().save(*args, **kwargs)

    def to_dict(self):
        user = User.objects(uid=self.user_id).first() if self.user_id else None
        return {
            'id': self.uid, 'user_id': self.user_id,
            'user_name': f'{user.first_name} {user.last_name}' if user else 'System',
            'action': self.action, 'module': self.module,
            'record_id': self.record_id, 'details': self.details,
            'ip_address': self.ip_address,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }


# ─────────────────────────────────────────────
#  ANNOUNCEMENT
# ─────────────────────────────────────────────
class Announcement(Document):
    uid             = IntField(unique=True)
    title           = StringField(max_length=200, required=True)
    content         = StringField()
    category        = StringField(max_length=50, default='general')
    target_audience = StringField(max_length=30, default='all')
    department_id   = IntField()
    priority        = StringField(max_length=20, default='normal')
    is_active       = BooleanField(default=True)
    published_at    = DateTimeField(default=datetime.utcnow)
    expires_at      = DateTimeField()
    created_by      = IntField()
    meta = {'collection': 'announcements'}

    def save(self, *args, **kwargs):
        if not self.uid:
            self.uid = next_id('announcement')
        return super().save(*args, **kwargs)

    def to_dict(self):
        return {
            'id': self.uid, 'title': self.title, 'content': self.content,
            'category': self.category, 'target_audience': self.target_audience,
            'department_id': self.department_id, 'priority': self.priority,
            'is_active': self.is_active,
            'published_at': self.published_at.isoformat() if self.published_at else None,
            'expires_at': self.expires_at.isoformat() if self.expires_at else None,
            'created_by': self.created_by
        }
