let currentPage = 1, currentView = 'table', departments = [], designations = [], debounceTimer;

function initEmployeePage() {
  if (!auth.requireRole('admin', 'hr', 'manager')) return;
  if (!auth.isAdminOrHR()) document.getElementById('addEmpBtn').style.display = 'none';
  loadDepartments();
  loadStats();
  loadEmployees(1);
}

async function loadDepartments() {
  try {
    departments = await api.employees.departments();
    const sel = document.getElementById('filterDept');
    departments.forEach(d => sel.insertAdjacentHTML('beforeend', `<option value="${d.id}">${d.name}</option>`));
  } catch(e) {}
}

async function loadStats() {
  try {
    const s = await api.employees.stats();
    document.getElementById('statTotal').textContent = s.total_active;
    document.getElementById('statDepts').textContent = s.by_department.length;
    const ft = s.by_type.find(t => t.type === 'full_time')?.count || 0;
    const other = s.total_active - ft;
    document.getElementById('statFT').textContent = ft;
    document.getElementById('statContract').textContent = other;
  } catch(e) {}
}

async function loadEmployees(page = 1) {
  currentPage = page;
  const params = {
    page, per_page: 12,
    search: document.getElementById('searchInput').value,
    department_id: document.getElementById('filterDept').value,
    status: document.getElementById('filterStatus').value,
    employment_type: document.getElementById('filterType').value,
  };
  Object.keys(params).forEach(k => !params[k] && delete params[k]);
  const container = document.getElementById('employeeContainer');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span> Loading...</div>';
  try {
    const data = await api.employees.list(params);
    if (!data.employees.length) { renderEmpty(container, 'No employees found', '👥'); return; }
    if (currentView === 'card') renderCards(data.employees, container);
    else renderTable(data.employees, container);
    renderPagination('paginationContainer', page, Math.ceil(data.total / 12), loadEmployees);
  } catch(e) { container.innerHTML = `<div class="empty-state"><p class="text-danger">Failed to load: ${e.message}</p></div>`; }
}

function renderCards(employees, container) {
  container.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px">
    ${employees.map(emp => `
    <div class="card" style="cursor:pointer" onclick="viewEmployee(${emp.id})">
      <div class="card-body" style="text-align:center;padding:24px 20px">
        <div class="avatar avatar-xl ${getAvatarColor(emp.first_name)} mx-auto mb-3" style="margin:0 auto 14px">
          ${initials(emp.first_name, emp.last_name)}
        </div>
        <h3 style="font-size:15px;font-weight:700;margin-bottom:2px">${emp.first_name} ${emp.last_name}</h3>
        <p style="font-size:12px;color:var(--text-muted);margin-bottom:8px">${emp.designation_name || 'N/A'}</p>
        <span class="badge badge-purple" style="font-size:10px">${emp.employee_id}</span>
        <div class="divider"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left;font-size:12px">
          <div><span style="color:var(--text-muted)">Dept</span><br><strong>${emp.department_name||'—'}</strong></div>
          <div><span style="color:var(--text-muted)">Type</span><br>${getStatusBadge(emp.employment_type)}</div>
          <div><span style="color:var(--text-muted)">Mode</span><br><strong>${emp.work_mode||'—'}</strong></div>
          <div><span style="color:var(--text-muted)">Status</span><br>${getStatusBadge(emp.status)}</div>
        </div>
        ${auth.isAdminOrHR() ? `<div class="d-flex gap-2 mt-3">
          <button class="btn btn-sm btn-secondary w-100" onclick="event.stopPropagation();editEmployee(${emp.id})">Edit</button>
          <button class="btn btn-sm btn-warning w-100" onclick="event.stopPropagation();resetPassword(${emp.id},'${emp.first_name} ${emp.last_name}')">🔑 Reset Password</button>
          <button class="btn btn-sm btn-danger" onclick="event.stopPropagation();terminateEmployee(${emp.id})" title="Terminate">🗑</button>
        </div>` : ''}
      </div>
    </div>`).join('')}
  </div>`;
}

function renderTable(employees, container) {
  const isHR = auth.isAdminOrHR();
  container.innerHTML = `<div class="card"><div class="table-responsive"><table class="table">
    <thead><tr>
      <th>Employee</th><th>ID</th><th>Department</th><th>Designation</th>
      <th>Type</th><th>Mode</th><th>Joined</th><th>Status</th>
      ${isHR ? '<th>Actions</th>' : ''}
    </tr></thead>
    <tbody>${employees.map(emp => `<tr style="cursor:pointer" onclick="viewEmployee(${emp.id})">
      <td><div class="d-flex align-center gap-2">
        <div class="avatar avatar-sm ${getAvatarColor(emp.first_name)}">${initials(emp.first_name, emp.last_name)}</div>
        <div><div style="font-weight:600">${emp.first_name} ${emp.last_name}</div>
          <div style="font-size:11px;color:var(--text-muted)">${emp.email}</div></div>
      </div></td>
      <td><span class="badge badge-purple">${emp.employee_id}</span></td>
      <td>${emp.department_name||'—'}</td>
      <td>${emp.designation_name||'—'}</td>
      <td>${getStatusBadge(emp.employment_type)}</td>
      <td>${emp.work_mode||'—'}</td>
      <td>${formatDate(emp.date_of_joining)}</td>
      <td>${getStatusBadge(emp.status)}</td>
      ${isHR ? `<td onclick="event.stopPropagation()"><div class="d-flex gap-2">
        <button class="btn btn-sm btn-secondary" onclick="editEmployee(${emp.id})">✏️</button>
      <button class="btn btn-sm btn-warning" onclick="resetPassword(${emp.id},'${emp.first_name} ${emp.last_name}')" title="Reset Password">🔑</button>
        <button class="btn btn-sm btn-danger" onclick="terminateEmployee(${emp.id})">🗑</button>
      </div></td>` : ''}
    </tr>`).join('')}</tbody>
  </table></div></div>`;
}

function setView(v) {
  currentView = v;
  document.getElementById('cardViewBtn').className = `btn btn-${v==='card'?'primary':'secondary'} btn-icon`;
  document.getElementById('tableViewBtn').className = `btn btn-${v==='table'?'primary':'secondary'} btn-icon`;
  loadEmployees(currentPage);
}

function debounceSearch() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => loadEmployees(1), 400);
}

function viewEmployee(id) {
  window.location.href = `/employees/detail.html?id=${id}`;
}

function showAddEmployee() {
  showEmployeeForm(null);
}

async function editEmployee(id) {
  try {
    const emp = await api.employees.get(id);
    showEmployeeForm(emp);
  } catch(e) { toast.error('Failed to load employee'); }
}

async function showEmployeeForm(emp = null) {
  const depts = departments.length ? departments : await api.employees.departments();
  const isEdit = !!emp;
  let desigOptions = '<option value="">Select Designation</option>';
  if (emp?.department_id) {
    const desigs = await api.employees.designations(emp.department_id);
    desigOptions = '<option value="">Select Designation</option>' + desigs.map(d => `<option value="${d.id}" ${emp.designation_id == d.id ? 'selected' : ''}>${d.name}</option>`).join('');
  }
  const body = `
  <div class="tabs">
    <button class=\"tab-btn active\" onclick=\"switchTab('basic', this)\">Basic Info</button>
    <button class=\"tab-btn\" onclick=\"switchTab('personal', this)\">Personal</button>
    <button class=\"tab-btn\" onclick=\"switchTab('employment', this)\">Employment</button>
    <button class=\"tab-btn\" onclick=\"switchTab('banking', this)\">Banking</button>
  </div>
  <div id="tab-basic" class="tab-content active">
    <div class="form-row">
      <div class="form-group"><label class="form-label">First Name <span class="required">*</span></label>
        <input class="form-control" id="ef_first" value="${emp?.first_name||''}" placeholder="First name"></div>
      <div class="form-group"><label class="form-label">Last Name <span class="required">*</span></label>
        <input class="form-control" id="ef_last" value="${emp?.last_name||''}" placeholder="Last name"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Email <span class="required">*</span></label>
        <input class="form-control" id="ef_email" type="email" value="${emp?.email||''}" placeholder="email@company.com" ${isEdit?'readonly':''}></div>
      <div class="form-group"><label class="form-label">Phone</label>
        <input class="form-control" id="ef_phone" value="${emp?.phone||''}" placeholder="+91 9000000000"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Department</label>
        <select class="form-control" id="ef_dept" onchange="loadDesignations()">
          <option value="">Select Department</option>
          ${depts.map(d => `<option value="${d.id}" ${emp?.department_id==d.id?'selected':''}>${d.name}</option>`).join('')}
        </select></div>
      <div class="form-group"><label class="form-label">Designation</label>
        <select class="form-control" id="ef_desig">${desigOptions}</select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Date of Joining</label>
        <input class="form-control" type="date" id="ef_doj" value="${emp?.date_of_joining||''}"></div>
      <div class="form-group"><label class="form-label">Employment Type</label>
        <select class="form-control" id="ef_type">
          <option value="full_time" ${emp?.employment_type==='full_time'?'selected':''}>Full Time</option>
          <option value="part_time" ${emp?.employment_type==='part_time'?'selected':''}>Part Time</option>
          <option value="contract" ${emp?.employment_type==='contract'?'selected':''}>Contract</option>
        </select></div>
    </div>
  </div>
  <div id="tab-personal" class="tab-content">
    <div class="form-row">
      <div class="form-group"><label class="form-label">Date of Birth</label>
        <input class="form-control" type="date" id="ef_dob" value="${emp?.date_of_birth||''}"></div>
      <div class="form-group"><label class="form-label">Gender</label>
        <select class="form-control" id="ef_gender">
          <option value="">Select</option>
          <option value="Male" ${emp?.gender==='Male'?'selected':''}>Male</option>
          <option value="Female" ${emp?.gender==='Female'?'selected':''}>Female</option>
          <option value="Other" ${emp?.gender==='Other'?'selected':''}>Other</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">Address</label>
      <textarea class="form-control" id="ef_address" rows="2" placeholder="Full address">${emp?.address||''}</textarea></div>
    <div class="form-row-3">
      <div class="form-group"><label class="form-label">City</label>
        <input class="form-control" id="ef_city" value="${emp?.city||''}" placeholder="City"></div>
      <div class="form-group"><label class="form-label">State</label>
        <input class="form-control" id="ef_state" value="${emp?.state||''}" placeholder="State"></div>
      <div class="form-group"><label class="form-label">Pincode</label>
        <input class="form-control" id="ef_pin" value="${emp?.pincode||''}" placeholder="Pincode"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Emergency Contact Name</label>
        <input class="form-control" id="ef_ec_name" value="${emp?.emergency_contact_name||''}" placeholder="Contact name"></div>
      <div class="form-group"><label class="form-label">Emergency Contact Phone</label>
        <input class="form-control" id="ef_ec_phone" value="${emp?.emergency_contact_phone||''}" placeholder="Phone"></div>
    </div>
  </div>
  <div id="tab-employment" class="tab-content">
    <div class="form-row">
      <div class="form-group"><label class="form-label">Basic Salary (₹/month)</label>
        <input class="form-control" type="number" id="ef_salary" value="${emp?.basic_salary||''}" placeholder="e.g. 50000"></div>
      <div class="form-group"><label class="form-label">Work Mode</label>
        <select class="form-control" id="ef_workmode">
          <option value="office" ${emp?.work_mode==='office'?'selected':''}>Office</option>
          <option value="remote" ${emp?.work_mode==='remote'?'selected':''}>Remote</option>
          <option value="hybrid" ${emp?.work_mode==='hybrid'?'selected':''}>Hybrid</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Location</label>
        <input class="form-control" id="ef_location" value="${emp?.location||''}" placeholder="Office location"></div>
      <div class="form-group"><label class="form-label">Notice Period (days)</label>
        <input class="form-control" type="number" id="ef_notice" value="${emp?.notice_period_days||30}"></div>
    </div>
    <div class="form-group"><label class="form-label">Status</label>
      <select class="form-control" id="ef_status">
        <option value="active" ${emp?.status==='active'?'selected':''}>Active</option>
        <option value="inactive" ${emp?.status==='inactive'?'selected':''}>Inactive</option>
        <option value="on_leave" ${emp?.status==='on_leave'?'selected':''}>On Leave</option>
      </select></div>
  </div>
  <div id="tab-banking" class="tab-content">
    <div class="form-row">
      <div class="form-group"><label class="form-label">Bank Account Number</label>
        <input class="form-control" id="ef_bank_acc" value="${emp?.bank_account||''}" placeholder="Account number"></div>
      <div class="form-group"><label class="form-label">Bank Name</label>
        <input class="form-control" id="ef_bank_name" value="${emp?.bank_name||''}" placeholder="Bank name"></div>
    </div>
    <div class="form-group"><label class="form-label">PAN Number</label>
      <input class="form-control" id="ef_pan" value="${emp?.pan_number||''}" placeholder="ABCDE1234F" style="text-transform:uppercase"></div>
  </div>`;
  modal.show(isEdit ? 'Edit Employee' : 'Add New Employee', body, async () => {
    const first = document.getElementById('ef_first').value.trim();
    const last = document.getElementById('ef_last').value.trim();
    const email = document.getElementById('ef_email').value.trim();
    if (!first || !last || !email) { toast.error('First name, last name, and email are required'); return false; }
    const payload = {
      first_name: first, last_name: last, email,
      phone: document.getElementById('ef_phone').value,
      department_id: document.getElementById('ef_dept').value || null,
      designation_id: document.getElementById('ef_desig').value || null,
      date_of_joining: document.getElementById('ef_doj').value,
      date_of_birth: document.getElementById('ef_dob').value,
      employment_type: document.getElementById('ef_type').value,
      gender: document.getElementById('ef_gender').value,
      address: document.getElementById('ef_address').value,
      city: document.getElementById('ef_city').value,
      state: document.getElementById('ef_state').value,
      pincode: document.getElementById('ef_pin').value,
      emergency_contact_name: document.getElementById('ef_ec_name').value,
      emergency_contact_phone: document.getElementById('ef_ec_phone').value,
      basic_salary: parseFloat(document.getElementById('ef_salary').value) || 0,
      work_mode: document.getElementById('ef_workmode').value,
      location: document.getElementById('ef_location').value,
      notice_period_days: parseInt(document.getElementById('ef_notice').value) || 30,
      status: document.getElementById('ef_status')?.value || 'active',
      bank_account: document.getElementById('ef_bank_acc').value,
      bank_name: document.getElementById('ef_bank_name').value,
      pan_number: document.getElementById('ef_pan').value,
    };
    if (isEdit) await api.employees.update(emp.id, payload);
    else await api.employees.create(payload);
    toast.success(isEdit ? 'Employee updated!' : 'Employee added! Default password: HRMPass@123');
    loadEmployees(currentPage);
    loadStats();
  }, isEdit ? 'Update Employee' : 'Add Employee', 'modal-xl');
}

async function loadDesignations() {
  const deptId = document.getElementById('ef_dept').value;
  const sel = document.getElementById('ef_desig');
  sel.innerHTML = '<option value="">Loading...</option>';
  if (!deptId) { sel.innerHTML = '<option value="">Select Designation</option>'; return; }
  const desigs = await api.employees.designations(deptId);
  sel.innerHTML = '<option value="">Select Designation</option>' + desigs.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
}

function switchTab(tab, btn) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  if (btn) btn.classList.add('active');
}


async function resetPassword(empId, empName) {
  modal.show(`Reset Password — ${empName}`, `
    <div class="form-group">
      <label class="form-label">New Password <span class="required">*</span></label>
      <input class="form-control" type="password" id="rp_password" placeholder="Min 6 characters" value="HRMPass@123">
    </div>
    <div class="form-group">
      <label class="form-label">Confirm Password <span class="required">*</span></label>
      <input class="form-control" type="password" id="rp_confirm" placeholder="Repeat password">
    </div>
    <p class="text-muted" style="font-size:12px;margin-top:8px">
      💡 Default password is <strong>HRMPass@123</strong>
    </p>`, async () => {
    const pw  = document.getElementById('rp_password').value;
    const cpw = document.getElementById('rp_confirm').value;
    if (!pw || pw.length < 6) { toast.error('Password must be at least 6 characters'); return false; }
    if (pw !== cpw) { toast.error('Passwords do not match'); return false; }
    try {
      await api.post(`/employees/${empId}/reset-password`, { password: pw });
      toast.success(`Password reset for ${empName}!`);
    } catch(e) { toast.error(e.message); return false; }
  }, 'Reset Password');
}

async function terminateEmployee(id, callback) {
  if (!confirm('Are you sure you want to terminate this employee?')) return;
  try {
    await api.employees.delete(id);
    toast.success('Employee terminated');
    if (typeof callback === 'function') callback();
    else { loadEmployees(currentPage); loadStats(); }
  } catch(e) { toast.error(e.message); }
}

async function exportEmployees() {
  try {
    const data = await api.employees.list({ per_page: 1000 });
    const headers = ['ID', 'Name', 'Email', 'Phone', 'Department', 'Designation', 'Type', 'Status', 'Joined'];
    const rows = data.employees.map(e => [
      e.employee_id, `${e.first_name} ${e.last_name}`, e.email, e.phone||'',
      e.department_name||'', e.designation_name||'', e.employment_type, e.status,
      formatDate(e.date_of_joining)
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'employees.csv';
    a.click();
    toast.success('Exported successfully!');
  } catch(e) { toast.error('Export failed'); }
}