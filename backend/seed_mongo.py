"""
Seed script for HRMv3 (MongoEngine / MongoDB)
Run from the backend folder:
    python seed_mongo.py
"""
from dotenv import load_dotenv
load_dotenv()

from app import create_app
from app.models import (
    User, Employee, Department, Designation,
    LeaveType, LeaveBalance,
    Attendance, Holiday,
    SalaryStructure, Payroll,
    PerformanceReview, Goal,
    JobPosting, Application,
    OnboardingTask, TrainingCourse, EmployeeTraining,
    HelpdeskTicket,
    Asset, Expense, Announcement
)
import bcrypt
from datetime import datetime, date, timedelta
import random

app = create_app()

def hp(pw):
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def dt(d):
    return datetime(d.year, d.month, d.day)

def now():
    return datetime.now()

TODAY = date.today()

DEPARTMENTS = [
    {'name': 'Engineering',        'code': 'ENG'},
    {'name': 'Human Resources',    'code': 'HR'},
    {'name': 'Sales & Marketing',  'code': 'SALES'},
    {'name': 'Finance & Accounts', 'code': 'FIN'},
    {'name': 'Operations',         'code': 'OPS'},
    {'name': 'Product Management', 'code': 'PM'},
    {'name': 'Customer Support',   'code': 'CS'},
]

DESIGNATIONS = [
    {'name': 'Software Engineer',        'dept': 'Engineering',        'level': 2},
    {'name': 'Senior Software Engineer', 'dept': 'Engineering',        'level': 3},
    {'name': 'Tech Lead',                'dept': 'Engineering',        'level': 4},
    {'name': 'Engineering Manager',      'dept': 'Engineering',        'level': 5},
    {'name': 'HR Executive',             'dept': 'Human Resources',    'level': 2},
    {'name': 'HR Manager',               'dept': 'Human Resources',    'level': 4},
    {'name': 'Sales Executive',          'dept': 'Sales & Marketing',  'level': 2},
    {'name': 'Sales Manager',            'dept': 'Sales & Marketing',  'level': 4},
    {'name': 'Accountant',               'dept': 'Finance & Accounts', 'level': 2},
    {'name': 'Finance Manager',          'dept': 'Finance & Accounts', 'level': 4},
    {'name': 'Operations Analyst',       'dept': 'Operations',         'level': 2},
    {'name': 'Product Manager',          'dept': 'Product Management', 'level': 4},
    {'name': 'Support Specialist',       'dept': 'Customer Support',   'level': 2},
]

LEAVE_TYPES = [
    {'name': 'Annual Leave',      'code': 'AL',  'days_allowed': 18,  'carry_forward': True,  'max_carry_forward': 5, 'is_paid': True},
    {'name': 'Sick Leave',        'code': 'SL',  'days_allowed': 12,  'carry_forward': False, 'is_paid': True},
    {'name': 'Casual Leave',      'code': 'CL',  'days_allowed':  7,  'carry_forward': False, 'is_paid': True},
    {'name': 'Maternity Leave',   'code': 'ML',  'days_allowed': 180, 'carry_forward': False, 'is_paid': True},
    {'name': 'Paternity Leave',   'code': 'PL',  'days_allowed': 15,  'carry_forward': False, 'is_paid': True},
    {'name': 'Leave Without Pay', 'code': 'LWP', 'days_allowed': 30,  'carry_forward': False, 'is_paid': False},
    {'name': 'Compensatory Off',  'code': 'CO',  'days_allowed': 10,  'carry_forward': True,  'max_carry_forward': 5, 'is_paid': True},
]

EMPLOYEES_DATA = [
    {'first': 'Arjun',  'last': 'Sharma', 'email': 'arjun.sharma@hrm.com',  'dept': 'Engineering',        'desig': 'Tech Lead',                'salary': 120000, 'role': 'manager'},
    {'first': 'Priya',  'last': 'Patel',  'email': 'priya.patel@hrm.com',   'dept': 'Human Resources',    'desig': 'HR Manager',               'salary':  90000, 'role': 'hr'},
    {'first': 'Rohan',  'last': 'Verma',  'email': 'rohan.verma@hrm.com',   'dept': 'Engineering',        'desig': 'Senior Software Engineer', 'salary':  95000, 'role': 'employee'},
    {'first': 'Sneha',  'last': 'Gupta',  'email': 'sneha.gupta@hrm.com',   'dept': 'Engineering',        'desig': 'Software Engineer',        'salary':  70000, 'role': 'employee'},
    {'first': 'Vikram', 'last': 'Singh',  'email': 'vikram.singh@hrm.com',  'dept': 'Sales & Marketing',  'desig': 'Sales Manager',            'salary':  85000, 'role': 'manager'},
    {'first': 'Anjali', 'last': 'Mehta',  'email': 'anjali.mehta@hrm.com',  'dept': 'Finance & Accounts', 'desig': 'Finance Manager',          'salary':  95000, 'role': 'employee'},
    {'first': 'Kiran',  'last': 'Reddy',  'email': 'kiran.reddy@hrm.com',   'dept': 'Operations',         'desig': 'Operations Analyst',       'salary':  65000, 'role': 'employee'},
    {'first': 'Deepak', 'last': 'Kumar',  'email': 'deepak.kumar@hrm.com',  'dept': 'Engineering',        'desig': 'Software Engineer',        'salary':  72000, 'role': 'employee'},
    {'first': 'Meera',  'last': 'Nair',   'email': 'meera.nair@hrm.com',    'dept': 'Product Management', 'desig': 'Product Manager',          'salary': 110000, 'role': 'employee'},
    {'first': 'Rahul',  'last': 'Joshi',  'email': 'rahul.joshi@hrm.com',   'dept': 'Customer Support',   'desig': 'Support Specialist',       'salary':  55000, 'role': 'employee'},
]


def seed():
    with app.app_context():

        # 1. Departments
        print("Creating departments...")
        dept_map = {}
        for d in DEPARTMENTS:
            obj = Department.objects(code=d['code']).first()
            if not obj:
                obj = Department(name=d['name'], code=d['code'], is_active=True)
                obj.save()
            dept_map[d['name']] = obj
        print(f"  {len(dept_map)} departments ready")

        # 2. Designations
        print("Creating designations...")
        desig_map = {}
        for d in DESIGNATIONS:
            obj = Designation.objects(name=d['name']).first()
            if not obj:
                obj = Designation(name=d['name'], department_id=dept_map[d['dept']].uid, level=d['level'], is_active=True)
                obj.save()
            desig_map[d['name']] = obj
        print(f"  {len(desig_map)} designations ready")

        # 3. Admin user
        print("Creating admin user...")
        admin = User.objects(email='admin@hrm.com').first()
        if not admin:
            admin = User(username='admin', email='admin@hrm.com', password_hash=hp('Admin@123'),
                         role='admin', first_name='System', last_name='Admin', is_active=True)
            admin.save()
        print(f"  admin uid={admin.uid}")

        # 4. Employees
        print("Creating employees...")
        emp_map = {}
        for i, e in enumerate(EMPLOYEES_DATA):
            emp = Employee.objects(email=e['email']).first()
            if emp:
                emp_map[e['email']] = emp
                continue
            user = User.objects(email=e['email']).first()
            if not user:
                user = User(username=e['email'].split('@')[0], email=e['email'],
                            password_hash=hp('Pass@123'), role=e['role'],
                            first_name=e['first'], last_name=e['last'], is_active=True)
                user.save()
            emp = Employee(
                employee_id=f'EMP{i+1:04d}', user_uid=user.uid,
                first_name=e['first'], last_name=e['last'], email=e['email'],
                phone=f'+91 9{random.randint(100000000, 999999999)}',
                department_id=dept_map[e['dept']].uid,
                designation_id=desig_map[e['desig']].uid,
                date_of_joining=dt(TODAY - timedelta(days=random.randint(30, 1000))),
                date_of_birth=datetime(1988 + i % 8, (i % 12) + 1, (i % 28) + 1),
                gender='Male' if i % 2 == 0 else 'Female',
                address=f'{random.randint(1, 100)} Main Street',
                city='Chennai', state='Tamil Nadu', country='India',
                employment_type='full_time', status='active',
                basic_salary=e['salary'], location='Chennai',
                work_mode=random.choice(['office', 'hybrid', 'remote'])
            )
            emp.save()
            emp_map[e['email']] = emp
        print(f"  {len(emp_map)} employees ready")

        # 5. Leave types
        print("Creating leave types...")
        lt_map = {}
        for lt in LEAVE_TYPES:
            obj = LeaveType.objects(code=lt['code']).first()
            if not obj:
                obj = LeaveType(**lt, is_active=True)
                obj.save()
            lt_map[lt['code']] = obj
        print(f"  {len(lt_map)} leave types ready")

        # 6. Leave balances
        print("Creating leave balances...")
        count = 0
        for year in [TODAY.year, TODAY.year - 1]:
            for emp in emp_map.values():
                for lt in lt_map.values():
                    if not LeaveBalance.objects(employee_id=emp.uid, leave_type_id=lt.uid, year=year).first():
                        LeaveBalance(employee_id=emp.uid, leave_type_id=lt.uid, year=year,
                                     allocated=lt.days_allowed, used=random.randint(0, min(5, lt.days_allowed))).save()
                        count += 1
        print(f"  {count} leave balances created")

        # 7. Attendance
        print("Creating attendance records...")
        count = 0
        for emp in list(emp_map.values()):
            for days_ago in range(60):
                att_date = TODAY - timedelta(days=days_ago)
                if att_date.weekday() >= 5:
                    continue
                if Attendance.objects(employee_id=emp.uid, date=dt(att_date)).first():
                    continue
                status = random.choices(['present', 'absent', 'late'], weights=[80, 10, 10])[0]
                ci_h, ci_m = random.randint(8, 9), random.randint(0, 59)
                co_h, co_m = random.randint(17, 18), random.randint(0, 59)
                Attendance(
                    employee_id=emp.uid, date=dt(att_date),
                    check_in=f"{ci_h:02d}:{ci_m:02d}" if status != 'absent' else None,
                    check_out=f"{co_h:02d}:{co_m:02d}" if status != 'absent' else None,
                    status=status,
                    working_hours=round(8 + random.uniform(-1, 2), 2) if status != 'absent' else 0
                ).save()
                count += 1
        print(f"  {count} attendance records created")

        # 8. Holidays
        print("Creating holidays...")
        holidays = [
            ('Republic Day',     date(2025, 1, 26),  'national'),
            ('Holi',             date(2025, 3, 14),  'national'),
            ('Good Friday',      date(2025, 4, 18),  'national'),
            ('Labour Day',       date(2025, 5,  1),  'national'),
            ('Independence Day', date(2025, 8, 15),  'national'),
            ('Gandhi Jayanti',   date(2025, 10, 2),  'national'),
            ('Diwali',           date(2025, 10, 20), 'national'),
            ('Christmas Day',    date(2025, 12, 25), 'national'),
            ('Pongal',           date(2026, 1, 14),  'national'),
            ('Republic Day',     date(2026, 1, 26),  'national'),
        ]
        for name, d, htype in holidays:
            if not Holiday.objects(date=dt(d)).first():
                Holiday(name=name, date=dt(d), type=htype, year=d.year, is_active=True).save()
        print(f"  {len(holidays)} holidays ready")

        # 9. Salary structure
        print("Creating salary structure...")
        if not SalaryStructure.objects.first():
            SalaryStructure(name='Standard Pay Structure', basic_percent=50, hra_percent=20,
                            transport_allowance=1600, medical_allowance=1250,
                            special_allowance_percent=10, pf_percent=12,
                            esi_percent=0.75, professional_tax=200, is_active=True).save()
        print("  salary structure ready")

        # 10. Payroll (last 3 months)
        print("Creating payroll records...")
        count = 0
        for emp in emp_map.values():
            for months_ago in range(1, 4):
                pay_date = TODAY.replace(day=1) - timedelta(days=months_ago * 30)
                month, year = pay_date.month, pay_date.year
                if Payroll.objects(employee_id=emp.uid, month=month, year=year).first():
                    continue
                basic = emp.basic_salary * 0.50
                hra = emp.basic_salary * 0.20
                special = emp.basic_salary * 0.10
                gross = basic + hra + 1600 + 1250 + special
                pf = basic * 0.12
                esi = gross * 0.0075
                total_d = pf + esi + 200
                Payroll(
                    employee_id=emp.uid, month=month, year=year,
                    working_days=26, present_days=random.randint(22, 26),
                    basic=round(basic, 2), hra=round(hra, 2),
                    transport=1600, medical=1250,
                    special_allowance=round(special, 2),
                    gross_salary=round(gross, 2),
                    pf_deduction=round(pf, 2), esi_deduction=round(esi, 2),
                    professional_tax=200, total_deductions=round(total_d, 2),
                    net_salary=round(gross - total_d, 2),
                    status='paid', processed_by=admin.uid,
                    processed_at=datetime(year, month, 28),
                    paid_at=datetime(year, month, 28),
                    payment_mode='bank_transfer'
                ).save()
                count += 1
        print(f"  {count} payroll records created")

        # 11. Performance reviews
        print("Creating performance reviews...")
        count = 0
        for emp in list(emp_map.values())[:6]:
            if not PerformanceReview.objects(employee_id=emp.uid, review_period='2025-Q1').first():
                PerformanceReview(
                    employee_id=emp.uid, reviewer_id=admin.uid,
                    review_period='2025-Q1', review_type='annual',
                    overall_rating=round(random.uniform(3, 5), 1),
                    technical_rating=round(random.uniform(3, 5), 1),
                    communication_rating=round(random.uniform(3, 5), 1),
                    teamwork_rating=round(random.uniform(3, 5), 1),
                    leadership_rating=round(random.uniform(3, 5), 1),
                    manager_comments='Good performance overall.',
                    status='completed', submitted_at=datetime(2025, 4, 15)
                ).save()
                count += 1
        print(f"  {count} performance reviews created")

        # 12. Goals
        print("Creating goals...")
        count = 0
        goal_titles = [
            'Complete AWS certification', 'Improve code review turnaround',
            'Reduce support ticket resolution time', 'Launch Q2 marketing campaign',
            'Implement CI/CD pipeline'
        ]
        for i, emp in enumerate(list(emp_map.values())[:5]):
            if not Goal.objects(employee_id=emp.uid).first():
                Goal(
                    employee_id=emp.uid, title=goal_titles[i],
                    description='Achieve the stated objective by end of quarter.',
                    due_date=dt(TODAY + timedelta(days=60)),
                    status=random.choice(['active', 'completed']),
                    progress=random.randint(10, 90),
                    period='2025-Q2',
                    priority=random.choice(['low', 'medium', 'high'])
                ).save()
                count += 1
        print(f"  {count} goals created")

        # 13. Job postings
        print("Creating job postings...")
        jobs = [
            {'title': 'Senior React Developer',     'dept': 'Engineering',        'exp_min': 3, 'exp_max': 6, 'openings': 2},
            {'title': 'DevOps Engineer',             'dept': 'Engineering',        'exp_min': 2, 'exp_max': 5, 'openings': 1},
            {'title': 'Product Designer',            'dept': 'Product Management', 'exp_min': 2, 'exp_max': 5, 'openings': 1},
            {'title': 'Digital Marketing Executive', 'dept': 'Sales & Marketing',  'exp_min': 1, 'exp_max': 3, 'openings': 2},
            {'title': 'Customer Support Executive',  'dept': 'Customer Support',   'exp_min': 0, 'exp_max': 2, 'openings': 3},
        ]
        job_map = {}
        for j in jobs:
            obj = JobPosting.objects(title=j['title']).first()
            if not obj:
                obj = JobPosting(
                    title=j['title'], department_id=dept_map[j['dept']].uid,
                    experience_min=j['exp_min'], experience_max=j['exp_max'],
                    location='Chennai', job_type='full_time',
                    openings=j['openings'], status='open', created_by=admin.uid,
                    deadline=dt(TODAY + timedelta(days=30)),
                    description=f"We are looking for a talented {j['title']} to join our team.",
                    requirements='Strong communication skills, relevant experience required.'
                )
                obj.save()
            job_map[j['title']] = obj
        print(f"  {len(job_map)} job postings ready")

        # 14. Applications
        print("Creating applications...")
        candidates = [
            ('Amit Sharma', 'amit.sharma@email.com', '+91 9876543210', 4, 'TechCorp'),
            ('Divya Menon', 'divya.menon@email.com', '+91 9765432109', 3, 'Infosys'),
            ('Suresh Babu', 'suresh.babu@email.com', '+91 9654321098', 5, 'Wipro'),
            ('Kavya Iyer',  'kavya.iyer@email.com',  '+91 9543210987', 2, 'Startup X'),
            ('Naveen Raj',  'naveen.raj@email.com',  '+91 9432109876', 6, 'TCS'),
        ]
        count = 0
        for job in list(job_map.values())[:3]:
            for cname, cemail, cphone, exp, company in random.sample(candidates, 3):
                if not Application.objects(job_id=job.uid, candidate_email=cemail).first():
                    Application(
                        job_id=job.uid, candidate_name=cname, candidate_email=cemail,
                        candidate_phone=cphone, experience_years=exp, current_company=company,
                        current_ctc=round(exp * 8 * 10000, 2), expected_ctc=round(exp * 10 * 10000, 2),
                        notice_period=random.choice([0, 30, 60]),
                        status=random.choice(['applied', 'screening', 'interview', 'shortlisted']),
                        skills='Python, JavaScript, Communication'
                    ).save()
                    count += 1
        print(f"  {count} applications created")

        # 15. Training courses
        print("Creating training courses...")
        courses_data = [
            {'title': 'Python for Data Science',  'category': 'Technical',   'instructor': 'Dr. Rahul Gupta',   'hours': 20, 'mode': 'online'},
            {'title': 'Leadership Excellence',     'category': 'Soft Skills', 'instructor': 'Ms. Ananya Sharma', 'hours':  8, 'mode': 'offline'},
            {'title': 'AWS Cloud Fundamentals',    'category': 'Technical',   'instructor': 'Mr. Vikash Nair',   'hours': 16, 'mode': 'online'},
            {'title': 'Effective Communication',   'category': 'Soft Skills', 'instructor': 'Ms. Priya Menon',   'hours':  6, 'mode': 'hybrid'},
            {'title': 'Agile & Scrum',             'category': 'Process',     'instructor': 'Mr. Suresh Iyer',   'hours': 12, 'mode': 'online'},
        ]
        course_map = {}
        for cd in courses_data:
            obj = TrainingCourse.objects(title=cd['title']).first()
            if not obj:
                obj = TrainingCourse(
                    title=cd['title'], category=cd['category'],
                    instructor=cd['instructor'], duration_hours=cd['hours'],
                    mode=cd['mode'], status='upcoming',
                    start_date=dt(TODAY + timedelta(days=random.randint(7, 30))),
                    created_by=admin.uid
                )
                obj.save()
            course_map[cd['title']] = obj
        print(f"  {len(course_map)} courses ready")

        # 16. Training enrollments
        print("Enrolling employees in training...")
        count = 0
        for emp in list(emp_map.values())[:5]:
            for course in list(course_map.values())[:2]:
                if not EmployeeTraining.objects(employee_id=emp.uid, course_id=course.uid).first():
                    EmployeeTraining(
                        employee_id=emp.uid, course_id=course.uid,
                        status=random.choice(['enrolled', 'in_progress', 'completed']),
                        score=round(random.uniform(60, 100), 1)
                    ).save()
                    count += 1
        print(f"  {count} enrollments created")

        # 17. Onboarding tasks
        print("Creating onboarding tasks...")
        tasks = [
            'Complete joining formalities', 'Setup workstation & tools',
            'Meet team members', 'Review company policies',
            'Complete compliance training', 'Setup email & accounts',
        ]
        count = 0
        for emp in list(emp_map.values())[:3]:
            for task in tasks:
                if not OnboardingTask.objects(employee_id=emp.uid, task_name=task).first():
                    OnboardingTask(
                        employee_id=emp.uid, task_name=task,
                        description=f'Task: {task}',
                        due_date=dt(TODAY + timedelta(days=random.randint(1, 14))),
                        status=random.choice(['pending', 'in_progress', 'completed']),
                        assigned_to=admin.uid
                    ).save()
                    count += 1
        print(f"  {count} onboarding tasks created")

        # 18. Assets
        print("Creating assets...")
        assets_data = [
            {'name': 'MacBook Pro 14"',     'type': 'laptop',   'brand': 'Apple',    'cost': 150000},
            {'name': 'Dell XPS 15',         'type': 'laptop',   'brand': 'Dell',     'cost': 120000},
            {'name': 'iPhone 14 Pro',       'type': 'mobile',   'brand': 'Apple',    'cost': 120000},
            {'name': 'Samsung 27" Monitor', 'type': 'monitor',  'brand': 'Samsung',  'cost':  25000},
            {'name': 'HP LaserJet',         'type': 'printer',  'brand': 'HP',       'cost':  15000},
            {'name': 'Logitech MX Keys',    'type': 'keyboard', 'brand': 'Logitech', 'cost':   8000},
            {'name': 'Sony WH-1000XM5',     'type': 'headset',  'brand': 'Sony',     'cost':  25000},
        ]
        emp_list = list(emp_map.values())
        count = 0
        for i, ad in enumerate(assets_data):
            if not Asset.objects(name=ad['name']).first():
                assigned = emp_list[i] if i < len(emp_list) else None
                Asset(
                    asset_tag=f'AST{i+1:05d}', name=ad['name'],
                    asset_type=ad['type'], brand=ad['brand'],
                    purchase_cost=ad['cost'],
                    purchase_date=dt(TODAY - timedelta(days=random.randint(30, 365))),
                    status='assigned' if assigned else 'available',
                    assigned_to=assigned.uid if assigned else None,
                    assigned_date=now() if assigned else None,
                    condition='good'
                ).save()
                count += 1
        print(f"  {count} assets created")

        # 19. Expenses
        print("Creating expenses...")
        exp_data = [
            ('Travel to client site', 'travel',    3500),
            ('Team lunch',            'food',       2200),
            ('AWS subscription',      'software',  15000),
            ('Office supplies',       'office',     1200),
            ('Training material',     'training',   5000),
        ]
        count = 0
        for i, emp in enumerate(list(emp_map.values())[:5]):
            title, cat, amount = exp_data[i]
            if not Expense.objects(employee_id=emp.uid, title=title).first():
                Expense(
                    expense_no=f'EXP{i+1:05d}', employee_id=emp.uid,
                    title=title, amount=amount, category=cat,
                    expense_date=dt(TODAY - timedelta(days=random.randint(1, 30))),
                    status=random.choice(['pending', 'approved', 'paid']),
                    submitted_at=now()
                ).save()
                count += 1
        print(f"  {count} expenses created")

        # 20. Helpdesk tickets
        print("Creating helpdesk tickets...")
        ticket_data = [
            ('Laptop overheating',         'hardware', 'high'),
            ('VPN access required',        'access',   'medium'),
            ('Payslip not received',       'payroll',  'high'),
            ('Email not syncing',          'software', 'low'),
            ('Request for work from home', 'hr',       'medium'),
        ]
        count = 0
        for i, emp in enumerate(list(emp_map.values())[:5]):
            subject, cat, priority = ticket_data[i]
            if not HelpdeskTicket.objects(employee_id=emp.uid, subject=subject).first():
                HelpdeskTicket(
                    employee_id=emp.uid, subject=subject,
                    description=f'Issue: {subject}. Please resolve at earliest.',
                    category=cat, priority=priority,
                    status=random.choice(['open', 'in_progress', 'resolved'])
                ).save()
                count += 1
        print(f"  {count} helpdesk tickets created")

        # 21. Announcements
        print("Creating announcements...")
        ann_data = [
            ('Office Reopening Policy',  'Starting next month, we will transition to a hybrid work model. Employees are expected to be in office at least 3 days a week.', 'high'),
            ('Q2 All-Hands Meeting',     'The Q2 All-Hands meeting is scheduled for next Friday at 3 PM. Please block your calendars.', 'normal'),
            ('Health Insurance Renewal', 'Annual health insurance renewal is due. Please update your nominee details by end of this month.', 'normal'),
            ('New Leave Policy 2026',    'Updated leave policy is now effective. Please review the updated policy document on the portal.', 'high'),
        ]
        count = 0
        for title, content, priority in ann_data:
            if not Announcement.objects(title=title).first():
                Announcement(title=title, content=content, priority=priority,
                             created_by=admin.uid, is_active=True).save()
                count += 1
        print(f"  {count} announcements created")

        print("\n✅ Seed data created successfully!")
        print("\n📋 Demo Login Credentials:")
        print("  Admin:    admin@hrm.com          / Admin@123")
        print("  HR:       priya.patel@hrm.com    / Pass@123")
        print("  Manager:  arjun.sharma@hrm.com   / Pass@123")
        print("  Employee: rohan.verma@hrm.com    / Pass@123")


if __name__ == '__main__':
    seed()