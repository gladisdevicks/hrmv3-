# HRM Pro — Enterprise HR Management System

A full-stack, enterprise-grade HR Management System built with Flask (Python) backend and vanilla HTML/CSS/JS frontend.

---

## Features

| Module | Description |
|---|---|
| 👥 Employees | Full employee lifecycle, RBAC, departments, designations |
| 📅 Attendance | Check-in/out, overtime, monthly summary, holidays |
| 🏖️ Leave | Leave types, balances, approval workflows |
| 💰 Payroll | Auto-calculation, payslips, PF/ESI/TDS, bulk processing |
| 🎯 Performance | OKRs, KPIs, 360° reviews, goals with progress tracking |
| 🔍 Recruitment | ATS, job postings, pipeline, application tracking |
| 🚀 Onboarding | Task checklists, progress tracking, offboarding |
| 📚 Training | Course catalog, enrollment, completion tracking |
| 📁 Documents | Secure file upload, categorized document store |
| 🎫 Helpdesk | Support tickets, priority, HR resolution workflow |
| 🖥️ Assets | Asset registry, assignment tracking, inventory |
| 💸 Expenses | Claim submission, approval workflow, reimbursement |

---

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@hrm.com | Admin@123 |
| HR | hr@hrm.com | HRMPass@123 |
| Manager | manager@hrm.com | HRMPass@123 |
| Employee | john.doe@hrm.com | HRMPass@123 |

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.9+
- Node.js (optional, for live-server)
- Git

### 1. Clone & Setup Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your settings (SECRET_KEY, JWT_SECRET_KEY, etc.)
```

### 3. Run the Backend

```bash
python run.py
```

The API server starts at **http://localhost:5000**

### 4. Seed Demo Data (optional)

```bash
python seed_data.py
```

### 5. Serve the Frontend

Use any static file server from the `frontend/` directory:

```bash
# Using Python
cd frontend
python -m http.server 5500

# Using VS Code Live Server
# Open frontend/ in VS Code, right-click index.html → Open with Live Server

# Using npx
npx serve frontend -p 5500
```

Open **http://localhost:5500** in your browser.

---

## Docker Deployment

### Start with Docker Compose

```bash
# Copy and configure environment
cp backend/.env.example backend/.env

# Build and start all services
docker-compose up -d

# Seed demo data
docker exec hrm_backend python seed_data.py
```

Access the app at **http://localhost:5500**

### Stop

```bash
docker-compose down
```

---

## Project Structure

```
HRMv3/
├── backend/
│   ├── app/
│   │   ├── __init__.py          # App factory
│   │   ├── config.py            # Configuration classes
│   │   ├── models.py            # SQLAlchemy models (24 models)
│   │   ├── routes/              # Flask blueprints
│   │   │   ├── auth.py
│   │   │   ├── employees.py
│   │   │   ├── attendance.py
│   │   │   ├── leave.py
│   │   │   ├── payroll.py
│   │   │   ├── performance.py
│   │   │   ├── recruitment.py
│   │   │   ├── onboarding.py
│   │   │   ├── training.py
│   │   │   ├── documents.py
│   │   │   ├── helpdesk.py
│   │   │   ├── assets.py
│   │   │   ├── expenses.py
│   │   │   └── dashboard.py
│   │   └── utils/
│   │       └── decorators.py
│   ├── run.py                   # Entry point
│   ├── seed_data.py             # Demo data seeder
│   ├── requirements.txt
│   ├── .env                     # Environment variables
│   └── Dockerfile
├── frontend/
│   ├── css/
│   │   └── main.css             # Global styles + theme
│   ├── js/
│   │   ├── api.js               # API client (all endpoints)
│   │   ├── auth.js              # Auth & session management
│   │   ├── layout.js            # Sidebar, navbar, utilities
│   │   └── [module].js          # Per-module JavaScript
│   ├── index.html               # Login page
│   ├── dashboard.html           # Main dashboard
│   ├── employees/
│   ├── attendance/
│   ├── leave/
│   ├── payroll/
│   ├── performance/
│   ├── recruitment/
│   ├── onboarding/
│   ├── training/
│   ├── documents/
│   ├── helpdesk/
│   ├── assets/
│   └── expenses/
├── docker-compose.yml
├── nginx.conf
└── README.md
```

---

## API Reference

All API endpoints are prefixed with `/api/`.

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/login | Login, returns JWT tokens |
| POST | /api/auth/refresh | Refresh access token |
| GET | /api/auth/me | Get current user info |
| POST | /api/auth/change-password | Change password |

### Employees
| Method | Endpoint | Description |
|---|---|---|
| GET | /api/employees | List employees (paginated, filtered) |
| POST | /api/employees | Create employee + user account |
| GET | /api/employees/:id | Get employee detail |
| PUT | /api/employees/:id | Update employee |
| GET | /api/employees/stats | Headcount stats |
| GET | /api/employees/departments | List departments |
| GET | /api/employees/designations | List designations |

_(All 14 modules follow the same REST pattern)_

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| SECRET_KEY | — | Flask secret key |
| JWT_SECRET_KEY | — | JWT signing key |
| DATABASE_URL | sqlite:///hrm.db | Database connection URL |
| MAIL_SERVER | smtp.gmail.com | SMTP server |
| MAIL_PORT | 587 | SMTP port |
| MAIL_USERNAME | — | SMTP username |
| MAIL_PASSWORD | — | SMTP password |
| FRONTEND_URL | http://localhost:5500 | Allowed CORS origin |

---

## Role Permissions

| Feature | Admin | HR | Manager | Employee |
|---|---|---|---|---|
| View all employees | ✅ | ✅ | ✅ | ❌ |
| Add/edit employees | ✅ | ✅ | ❌ | ❌ |
| Process payroll | ✅ | ✅ | ❌ | ❌ |
| Approve leave | ✅ | ✅ | ✅ | ❌ |
| View own payslip | ✅ | ✅ | ✅ | ✅ |
| Raise helpdesk ticket | ✅ | ✅ | ✅ | ✅ |
| Resolve tickets | ✅ | ✅ | ❌ | ❌ |
| Manage assets | ✅ | ✅ | ❌ | ❌ |
| Approve expenses | ✅ | ✅ | ❌ | ❌ |
| Create job postings | ✅ | ✅ | ❌ | ❌ |

---

## Tech Stack

- **Backend**: Python 3.11, Flask 3.0, SQLAlchemy, Flask-JWT-Extended, Flask-CORS, Flask-Mail
- **Database**: SQLite (dev) / PostgreSQL (prod)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (no frameworks)
- **Charts**: Chart.js 4.4
- **Auth**: JWT Bearer tokens, bcrypt password hashing
- **Deployment**: Docker, Nginx, Docker Compose
