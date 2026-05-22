"""
Seed script: Run with  python seed_data.py  (from the backend folder)
Creates demo data for all modules.
"""
from app import create_app, db
from app.models import (User, Employee, Department, Designation, LeaveType,
                         LeaveBalance, Attendance, Holiday, TrainingCourse,
                         JobPosting, Asset, Announcement, SalaryStructure)
import bcrypt
from datetime import date, datetime, timedelta
import random

app = create_app()

DEPARTMENTS = [
    {'name': 'Engineering', 'code': 'ENG'},
    {'name': 'Human Resources', 'code': 'HR'},
    {'name': 'Sales & Marketing', 'code': 'SALES'},
    {'name': 'Finance & Accounts', 'code': 'FIN'},
    {'name': 'Operations', 'code': 'OPS'},
    {'name': 'Product Management', 'code': 'PM'},
    {'name': 'Customer Support', 'code': 'CS'},
]

DESIGNATIONS = [
    {'name': 'Software Engineer', 'dept': 'Engineering', 'level': 2},
    {'name': 'Senior Software Engineer', 'dept': 'Engineering', 'level': 3},
    {'name': 'Tech Lead', 'dept': 'Engineering', 'level': 4},
    {'name': 'Engineering Manager', 'dept': 'Engineering', 'level': 5},
    {'name': 'HR Executive', 'dept': 'Human Resources', 'level': 2},
    {'name': 'HR Manager', 'dept': 'Human Resources', 'level': 4},
    {'name': 'Sales Executive', 'dept': 'Sales & Marketing', 'level': 2},
    {'name': 'Sales Manager', 'dept': 'Sales & Marketing', 'level': 4},
    {'name': 'Accountant', 'dept': 'Finance & Accounts', 'level': 2},
    {'name': 'Finance Manager', 'dept': 'Finance & Accounts', 'level': 4},
    {'name': 'Operations Analyst', 'dept': 'Operations', 'level': 2},
    {'name': 'Product Manager', 'dept': 'Product Management', 'level': 4},
    {'name': 'Support Specialist', 'dept': 'Customer Support', 'level': 2},
]

LEAVE_TYPES = [
    {'name': 'Annual Leave', 'code': 'AL', 'days_allowed': 18, 'carry_forward': True, 'max_carry_forward': 5, 'is_paid': True},
    {'name': 'Sick Leave', 'code': 'SL', 'days_allowed': 12, 'carry_forward': False, 'is_paid': True},
    {'name': 'Casual Leave', 'code': 'CL', 'days_allowed': 7, 'carry_forward': False, 'is_paid': True},
    {'name': 'Maternity Leave', 'code': 'ML', 'days_allowed': 180, 'carry_forward': False, 'is_paid': True},
    {'name': 'Paternity Leave', 'code': 'PL', 'days_allowed': 15, 'carry_forward': False, 'is_paid': True},
    {'name': 'Leave Without Pay', 'code': 'LWP', 'days_allowed': 30, 'carry_forward': False, 'is_paid': False},
    {'name': 'Compensatory Off', 'code': 'CO', 'days_allowed': 10, 'carry_forward': True, 'max_carry_forward': 5, 'is_paid': True},
]

HOLIDAYS_2025 = [
    ('Republic Day', '2025-01-26', 'national'),
    ('Holi', '2025-03-14', 'national'),
    ('Good Friday', '2025-04-18', 'national'),
    ('Labour Day', '2025-05-01', 'national'),
    ('Independence Day', '2025-08-15', 'national'),
    ('Gandhi Jayanti', '2025-10-02', 'national'),
    ('Diwali', '2025-10-20', 'national'),
    ('Christmas Day', '2025-12-25', 'national'),
]

EMPLOYEES_DATA = [
    {'first': 'Arjun', 'last': 'Sharma', 'email': 'arjun.sharma@hrm.com', 'dept': 'Engineering', 'desig': 'Tech Lead', 'salary': 120000, 'role': 'manager'},
    {'first': 'Priya', 'last': 'Patel', 'email': 'priya.patel@hrm.com', 'dept': 'Human Resources', 'desig': 'HR Manager', 'salary': 90000, 'role': 'hr'},
    {'first': 'Rohan', 'last': 'Verma', 'email': 'rohan.verma@hrm.com', 'dept': 'Engineering', 'desig': 'Senior Software Engineer', 'salary': 95000, 'role': 'employee'},
    {'first': 'Sneha', 'last': 'Gupta', 'email': 'sneha.gupta@hrm.com', 'dept': 'Engineering', 'desig': 'Software Engineer', 'salary': 70000, 'role': 'employee'},
    {'first': 'Vikram', 'last': 'Singh', 'email': 'vikram.singh@hrm.com', 'dept': 'Sales & Marketing', 'desig': 'Sales Manager', 'salary': 85000, 'role': 'manager'},
    {'first': 'Anjali', 'last': 'Mehta', 'email': 'anjali.mehta@hrm.com', 'dept': 'Finance & Accounts', 'desig': 'Finance Manager', 'salary': 95000, 'role': 'employee'},
    {'first': 'Kiran', 'last': 'Reddy', 'email': 'kiran.reddy@hrm.com', 'dept': 'Operations', 'desig': 'Operations Analyst', 'salary': 65000, 'role': 'employee'},
    {'first': 'Deepak', 'last': 'Kumar', 'email': 'deepak.kumar@hrm.com', 'dept': 'Engineering', 'desig': 'Software Engineer', 'salary': 72000, 'role': 'employee'},
    {'first': 'Meera', 'last': 'Nair', 'email': 'meera.nair@hrm.com', 'dept': 'Product Management', 'desig': 'Product Manager', 'salary': 110000, 'role': 'employee'},
    {'first': 'Rahul', 'last': 'Joshi', 'email': 'rahul.joshi@hrm.com', 'dept': 'Customer Support', 'desig': 'Support Specialist', 'salary': 55000, 'role': 'employee'},
]

def hash_pw(pw):
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def seed():
    with app.app_context():
        db.create_all()
        print("Creating departments...")
        dept_map = {}
        for d in DEPARTMENTS:
            existing = Department.query.filter_by(code=d['code']).first()
            if not existing:
                dept = Department(name=d['name'], code=d['code'], is_active=True)
                db.session.add(dept)
                db.session.flush()
                dept_map[d['name']] = dept
            else:
                dept_map[d['name']] = existing
        db.session.commit()
        print("Creating designations...")
        desig_map = {}
        for d in DESIGNATIONS:
            existing = Designation.query.filter_by(name=d['name']).first()
            if not existing:
                desig = Designation(
                    name=d['name'],
                    department_id=dept_map[d['dept']].id,
                    level=d['level']
                )
                db.session.add(desig)
                db.session.flush()
                desig_map[d['name']] = desig
            else:
                desig_map[d['name']] = existing
        db.session.commit()
        print("Creating admin user...")
        admin = User.query.filter_by(email='admin@hrm.com').first()
        if not admin:
            admin = User(
                username='admin', email='admin@hrm.com',
                password_hash=hash_pw('Admin@123'), role='admin',
                first_name='System', last_name='Admin', is_active=True
            )
            db.session.add(admin)
            db.session.commit()
        print("Creating employees...")
        emp_map = {}
        for i, e in enumerate(EMPLOYEES_DATA):
            if Employee.query.filter_by(email=e['email']).first():
                emp_map[e['email']] = Employee.query.filter_by(email=e['email']).first()
                continue
            user = User.query.filter_by(email=e['email']).first()
            if not user:
                user = User(
                    username=e['email'].split('@')[0],
                    email=e['email'], password_hash=hash_pw('Pass@123'),
                    role=e['role'], first_name=e['first'],
                    last_name=e['last'], is_active=True
                )
                db.session.add(user)
                db.session.flush()
            emp = Employee(
                employee_id=f'EMP{i+1:04d}',
                user_id=user.id,
                first_name=e['first'], last_name=e['last'], email=e['email'],
                phone=f'+91 9{random.randint(100000000, 999999999)}',
                department_id=dept_map[e['dept']].id,
                designation_id=desig_map[e['desig']].id,
                date_of_joining=date.today() - timedelta(days=random.randint(30, 1000)),
                date_of_birth=date(1990 + i % 5, (i % 12) + 1, (i % 28) + 1),
                gender='Male' if i % 2 == 0 else 'Female',
                address=f'{random.randint(1,100)} Main Street',
                city='Bangalore', state='Karnataka', country='India',
                employment_type='full_time', status='active',
                basic_salary=e['salary'], location='Bangalore',
                work_mode=random.choice(['office', 'hybrid', 'remote'])
            )
            db.session.add(emp)
            db.session.flush()
            emp_map[e['email']] = emp
        db.session.commit()
        print("Creating leave types...")
        for lt_data in LEAVE_TYPES:
            if not LeaveType.query.filter_by(code=lt_data['code']).first():
                lt = LeaveType(**lt_data)
                db.session.add(lt)
        db.session.commit()
        print("Allocating leave balances...")
        leave_types = LeaveType.query.all()
        employees = Employee.query.all()
        current_year = date.today().year
        for year_val in [current_year, current_year - 1]:
            for emp in employees:
                for lt in leave_types:
                    existing = LeaveBalance.query.filter_by(
                        employee_id=emp.id, leave_type_id=lt.id, year=year_val
                    ).first()
                    if not existing:
                        used = random.randint(0, min(5, lt.days_allowed))
                        bal = LeaveBalance(
                            employee_id=emp.id, leave_type_id=lt.id,
                            year=year_val, allocated=lt.days_allowed,
                            used=used
                        )
                        db.session.add(bal)
        db.session.commit()
        print("Creating attendance records...")
        today = date.today()
        for emp in employees[:5]:
            for d in range(30):
                att_date = today - timedelta(days=d)
                if att_date.weekday() >= 5:
                    continue
                existing = Attendance.query.filter_by(employee_id=emp.id, date=att_date).first()
                if not existing:
                    status = random.choices(['present', 'absent', 'late'], weights=[80, 10, 10])[0]
                    att = Attendance(
                        employee_id=emp.id, date=att_date,
                        check_in=datetime.strptime(f'0{random.randint(8,9)}:{random.randint(0,59):02d}', '%H:%M').time() if status != 'absent' else None,
                        check_out=datetime.strptime(f'1{random.randint(7,8)}:{random.randint(0,59):02d}', '%H:%M').time() if status != 'absent' else None,
                        status=status,
                        working_hours=8 + random.uniform(-1, 2) if status != 'absent' else 0
                    )
                    db.session.add(att)
        db.session.commit()
        print("Creating holidays...")
        for name, date_str, h_type in HOLIDAYS_2025:
            h_date = date.fromisoformat(date_str)
            if not Holiday.query.filter_by(date=h_date).first():
                holiday = Holiday(name=name, date=h_date, type=h_type, year=2025)
                db.session.add(holiday)
        db.session.commit()
        print("Creating salary structures...")
        if not SalaryStructure.query.first():
            ss = SalaryStructure(
                name='Standard Pay Structure',
                basic_percent=50, hra_percent=20,
                transport_allowance=1600, medical_allowance=1250,
                special_allowance_percent=10, pf_percent=12,
                esi_percent=0.75, professional_tax=200
            )
            db.session.add(ss)
            db.session.commit()
        print("Creating training courses...")
        courses_data = [
            {'title': 'Python for Data Science', 'category': 'Technical', 'instructor': 'Dr. Rahul Gupta', 'duration_hours': 20, 'mode': 'online'},
            {'title': 'Leadership Excellence', 'category': 'Soft Skills', 'instructor': 'Ms. Ananya Sharma', 'duration_hours': 8, 'mode': 'offline'},
            {'title': 'AWS Cloud Fundamentals', 'category': 'Technical', 'instructor': 'Mr. Vikash Nair', 'duration_hours': 16, 'mode': 'online'},
            {'title': 'Effective Communication', 'category': 'Soft Skills', 'instructor': 'Ms. Priya Menon', 'duration_hours': 6, 'mode': 'hybrid'},
            {'title': 'Agile & Scrum', 'category': 'Process', 'instructor': 'Mr. Suresh Iyer', 'duration_hours': 12, 'mode': 'online'},
        ]
        for cd in courses_data:
            if not TrainingCourse.query.filter_by(title=cd['title']).first():
                course = TrainingCourse(
                    title=cd['title'], category=cd['category'],
                    instructor=cd['instructor'], duration_hours=cd['duration_hours'],
                    mode=cd['mode'], status='upcoming',
                    start_date=date.today() + timedelta(days=random.randint(7, 30)),
                    created_by=admin.id
                )
                db.session.add(course)
        db.session.commit()
        print("Creating job postings...")
        jobs_data = [
            {'title': 'Senior React Developer', 'dept': 'Engineering', 'exp_min': 3, 'exp_max': 6},
            {'title': 'DevOps Engineer', 'dept': 'Engineering', 'exp_min': 2, 'exp_max': 5},
            {'title': 'Product Designer', 'dept': 'Product Management', 'exp_min': 2, 'exp_max': 5},
            {'title': 'Digital Marketing Executive', 'dept': 'Sales & Marketing', 'exp_min': 1, 'exp_max': 3},
        ]
        for jd in jobs_data:
            if not JobPosting.query.filter_by(title=jd['title']).first():
                job = JobPosting(
                    title=jd['title'],
                    department_id=dept_map[jd['dept']].id,
                    experience_min=jd['exp_min'], experience_max=jd['exp_max'],
                    location='Bangalore', job_type='full_time',
                    openings=random.randint(1, 3), status='open',
                    created_by=admin.id,
                    deadline=date.today() + timedelta(days=30)
                )
                db.session.add(job)
        db.session.commit()
        print("Creating assets...")
        assets_data = [
            {'name': 'MacBook Pro 14"', 'type': 'laptop', 'brand': 'Apple', 'cost': 150000},
            {'name': 'Dell XPS 15', 'type': 'laptop', 'brand': 'Dell', 'cost': 120000},
            {'name': 'iPhone 14 Pro', 'type': 'mobile', 'brand': 'Apple', 'cost': 120000},
            {'name': 'Samsung 27" Monitor', 'type': 'monitor', 'brand': 'Samsung', 'cost': 25000},
            {'name': 'HP LaserJet', 'type': 'printer', 'brand': 'HP', 'cost': 15000},
        ]
        for ad in assets_data:
            if not Asset.query.filter_by(name=ad['name']).first():
                from seed_data import gen_asset_tag_local
                asset = Asset(
                    asset_tag=f'AST{Asset.query.count()+1:05d}',
                    name=ad['name'], asset_type=ad['type'],
                    brand=ad['brand'], purchase_cost=ad['cost'],
                    purchase_date=date.today() - timedelta(days=random.randint(30, 365)),
                    status='available', condition='good'
                )
                db.session.add(asset)
        db.session.commit()
        print("Creating announcements...")
        ann_data = [
            {'title': 'Office Reopening Policy', 'content': 'Starting next month, we will transition to a hybrid work model. Employees are expected to be in office at least 3 days a week.', 'priority': 'high'},
            {'title': 'Q2 All-Hands Meeting', 'content': 'The Q2 All-Hands meeting is scheduled for next Friday at 3 PM. Please block your calendars.', 'priority': 'normal'},
            {'title': 'Health Insurance Renewal', 'content': 'Annual health insurance renewal is due. Please update your nominee details by end of this month.', 'priority': 'normal'},
        ]
        for ad in ann_data:
            if not Announcement.query.filter_by(title=ad['title']).first():
                ann = Announcement(
                    title=ad['title'], content=ad['content'],
                    priority=ad['priority'], created_by=admin.id
                )
                db.session.add(ann)
        db.session.commit()
        print("\n✅ Seed data created successfully!")
        print("\n📋 Demo Login Credentials:")
        print("  Admin:   admin@hrm.com    / Admin@123")
        print("  HR:      priya.patel@hrm.com / Pass@123")
        print("  Manager: arjun.sharma@hrm.com / Pass@123")
        print("  Employee: rohan.verma@hrm.com / Pass@123")

def gen_asset_tag_local():
    return f'AST{Asset.query.count()+1:05d}'

if __name__ == '__main__':
    seed()
