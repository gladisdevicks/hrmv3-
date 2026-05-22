let currentEmployeeId = null;

async function initEmployeeDetailPage() {
  const id = getQueryParam('id');
  if (!id) { window.location.href = '/employees/'; return; }
  currentEmployeeId = id;

  if (!auth.isAdminOrHR()) {
    document.getElementById('hrActions').style.display = 'none';
  }
  loadEmployeeDetail(id);
}

async function loadEmployeeDetail(id) {
  const container = document.getElementById('profileContent');
  try {
    const emp = await api.employees.get(id);
    document.getElementById('breadcrumbName').textContent = `${emp.first_name} ${emp.last_name}`;
    document.getElementById('pageTitle').textContent = `${emp.first_name} ${emp.last_name}`;
    if (emp.employment_status === 'terminated') {
      document.getElementById('terminateBtn').style.display = 'none';
    }

    const avatarCls = getAvatarColor(`${emp.first_name} ${emp.last_name}`);
    const initl = initials(emp.first_name, emp.last_name);

    container.innerHTML = `
      <!-- Profile Header Card -->
      <div class="card mb-4">
        <div class="card-body">
          <div class="d-flex align-center gap-4">
            <div class="avatar ${avatarCls}" style="width:80px;height:80px;font-size:28px">${initl}</div>
            <div style="flex:1">
              <h2 style="margin:0 0 4px">${emp.first_name} ${emp.last_name}</h2>
              <div style="color:var(--text-muted);font-size:14px;margin-bottom:8px">${emp.designation_name||'—'} · ${emp.department_name||'—'}</div>
              <div class="d-flex gap-2 flex-wrap">
                <span class="badge badge-purple">${emp.employee_code}</span>
                ${getStatusBadge(emp.employment_status)}
                <span class="badge badge-info">${emp.employment_type||'full_time'}</span>
              </div>
            </div>
            <div style="text-align:right;font-size:13px;color:var(--text-muted)">
              ${emp.work_email ? `<div>📧 ${emp.work_email}</div>` : ''}
              ${emp.work_phone ? `<div>📞 ${emp.work_phone}</div>` : ''}
              ${emp.joining_date ? `<div>📅 Joined ${formatDate(emp.joining_date)}</div>` : ''}
            </div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <!-- Personal Info -->
        <div class="card">
          <div class="card-header"><div class="card-title">👤 Personal Information</div></div>
          <div class="card-body">
            ${infoRow('Date of Birth', emp.date_of_birth ? formatDate(emp.date_of_birth) : '—')}
            ${infoRow('Gender', emp.gender || '—')}
            ${infoRow('Blood Group', emp.blood_group || '—')}
            ${infoRow('Personal Email', emp.personal_email || '—')}
            ${infoRow('Personal Phone', emp.personal_phone || '—')}
            ${infoRow('Address', emp.address || '—')}
            ${infoRow('Emergency Contact', emp.emergency_contact_name ? `${emp.emergency_contact_name} (${emp.emergency_contact_phone||''})` : '—')}
          </div>
        </div>

        <!-- Employment Info -->
        <div class="card">
          <div class="card-header"><div class="card-title">💼 Employment Details</div></div>
          <div class="card-body">
            ${infoRow('Department', emp.department_name || '—')}
            ${infoRow('Designation', emp.designation_name || '—')}
            ${infoRow('Manager', emp.manager_name || '—')}
            ${infoRow('Employment Type', (emp.employment_type||'full_time').replace('_',' '))}
            ${infoRow('Status', emp.employment_status || '—')}
            ${infoRow('Joining Date', emp.joining_date ? formatDate(emp.joining_date) : '—')}
            ${emp.termination_date ? infoRow('Termination Date', formatDate(emp.termination_date)) : ''}
            ${infoRow('Basic Salary', emp.basic_salary ? formatCurrency(emp.basic_salary) : '—')}
          </div>
        </div>

        <!-- Banking Info (HR only) -->
        ${auth.isAdminOrHR() ? `<div class="card">
          <div class="card-header"><div class="card-title">🏦 Banking & Identity</div></div>
          <div class="card-body">
            ${infoRow('Bank Name', emp.bank_name || '—')}
            ${infoRow('Account Number', emp.bank_account_number ? '••••' + emp.bank_account_number.slice(-4) : '—')}
            ${infoRow('IFSC Code', emp.ifsc_code || '—')}
            ${infoRow('PAN Number', emp.pan_number || '—')}
            ${infoRow('Aadhar Number', emp.aadhar_number ? '••••' + emp.aadhar_number.slice(-4) : '—')}
            ${infoRow('PF Number', emp.pf_number || '—')}
            ${infoRow('UAN Number', emp.uan_number || '—')}
          </div>
        </div>` : ''}

        <!-- Quick Actions -->
        <div class="card">
          <div class="card-header"><div class="card-title">⚡ Quick Actions</div></div>
          <div class="card-body">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
              <a href="/attendance/?emp=${emp.id}" class="btn btn-secondary">📅 Attendance</a>
              <a href="/leave/?emp=${emp.id}" class="btn btn-secondary">🏖️ Leave</a>
              <a href="/payroll/?emp=${emp.id}" class="btn btn-secondary">💰 Payroll</a>
              <a href="/documents/?emp=${emp.id}" class="btn btn-secondary">📁 Documents</a>
              <a href="/performance/?emp=${emp.id}" class="btn btn-secondary">🎯 Performance</a>
              <a href="/assets/?emp=${emp.id}" class="btn btn-secondary">🖥️ Assets</a>
            </div>
          </div>
        </div>
      </div>`;
  } catch(e) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">❌</div><h3>Failed to load</h3><p>${e.message}</p></div>`;
  }
}

function infoRow(label, value) {
  return `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:13px">
    <span style="color:var(--text-muted)">${label}</span>
    <span style="font-weight:500;text-align:right;max-width:60%">${value}</span>
  </div>`;
}

function editCurrentEmployee() {
  if (currentEmployeeId) editEmployee(currentEmployeeId);
}

function terminateCurrentEmployee() {
  if (currentEmployeeId) terminateEmployee(currentEmployeeId, () => loadEmployeeDetail(currentEmployeeId));
}
