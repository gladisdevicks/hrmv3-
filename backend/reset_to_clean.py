"""
reset_to_clean.py  —  Wipe all data and create a fresh admin account.
Edit the four constants below, then run:  python reset_to_clean.py
"""

ADMIN_EMAIL     = 'admin@company.com'
ADMIN_PASSWORD  = 'Admin@1234'
ADMIN_FIRSTNAME = 'Admin'
ADMIN_LASTNAME  = 'User'

# ──────────────────────────────────────────────────────────────────
from app import create_app
from app.models import (
    User, Employee, Department, Designation, Attendance,
    LeaveType, LeaveBalance, LeaveRequest, Holiday,
    SalaryStructure, Payroll, PerformanceReview, Goal,
    JobPosting, Application, OnboardingTask, TrainingCourse,
    EmployeeTraining, Document, HelpdeskTicket, Asset,
    Expense, AuditLog, Announcement, Counter
)
from werkzeug.security import generate_password_hash

app = create_app()

with app.app_context():
    print('Dropping all collections…')
    collections = [
        User, Employee, Department, Designation, Attendance,
        LeaveType, LeaveBalance, LeaveRequest, Holiday,
        SalaryStructure, Payroll, PerformanceReview, Goal,
        JobPosting, Application, OnboardingTask, TrainingCourse,
        EmployeeTraining, Document, HelpdeskTicket, Asset,
        Expense, AuditLog, Announcement, Counter
    ]
    for col in collections:
        col.drop_collection()
    print('All collections dropped.')

    admin = User(
        username   = ADMIN_EMAIL.split('@')[0],
        email      = ADMIN_EMAIL,
        password_hash = generate_password_hash(ADMIN_PASSWORD),
        role       = 'admin',
        first_name = ADMIN_FIRSTNAME,
        last_name  = ADMIN_LASTNAME,
        is_active  = True
    )
    admin.save()
    print(f'Admin created: {ADMIN_EMAIL} / {ADMIN_PASSWORD}')
