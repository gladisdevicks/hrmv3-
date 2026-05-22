let leaveTypes = [], employees = [];

async function initLeavePage() {
  // Show employee name in title if coming from profile
  const _empTitle = new URLSearchParams(window.location.search).get('emp');
  if (_empTitle) {
    api.employees.get(_empTitle).then(emp => {
      const h1 = document.querySelector('h1');
      if (h1) h1.innerHTML = '🏖️ Leave & Holiday Management — ' + emp.first_name + ' ' + emp.last_name;
      document.title = 'Leave & Holiday Management — ' + emp.first_name + ' ' + emp.last_name + ' — HRM Pro';
    }).catch(() => {});
  }

  if (auth.isAdminOrHR()) {
    document.getElementById('manageTypesBtn').style.display = '';
    document.getElementById('filterEmp').style.display = '';
    document.getElementById('pendingApprovalsSection').style.display = '';
    await loadEmployeeFilter();
    const urlEmp = new URLSearchParams(window.location.search).get('emp');
    if (urlEmp) { const s = document.getElementById('filterEmp'); if(s) s.value = urlEmp; }
    loadPendingApprovals();
  } else if (auth.hasRole('manager')) {
    document.getElementById('pendingApprovalsSection').style.display = '';
    loadPendingApprovals();
  }
  leaveTypes = await api.leave.types();
  loadBalances();
  loadRequests();
}

async function loadEmployeeFilter() {
  const data = await api.employees.list({ per_page: 200 });
  employees = data.employees;
  const sel = document.getElementById('filterEmp');
  employees.forEach(e => sel.insertAdjacentHTML('beforeend',
    `<option value="${e.id}">${e.first_name} ${e.last_name}</option>`));
}

async function loadBalances() {
  const user = auth.getUser();
  const year = new Date().getFullYear();
  try {
    const params = { year };
    if (!auth.isAdminOrHR() && !auth.hasRole('manager')) {
      if (user.employee_id) params.employee_id = user.employee_id;
    }
    const balances = await api.leave.balances(params);
    const el = document.getElementById('leaveBalanceCards');
    if (!balances.length) { el.innerHTML = '<div class="card mb-3"><div class="card-body"><p class="text-muted">No leave balances found. Contact HR to allocate leaves.</p></div></div>'; return; }
    // Group by employee if HR view
    if (auth.isAdminOrHR() && !document.getElementById('filterEmp').value) {
      el.innerHTML = `<div class="card mb-3"><div class="card-body">
        <p class="text-muted">Select an employee to view their leave balance, or view all below.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-top:12px">
          ${leaveTypes.map(lt => {
            const b = balances.filter(b => b.leave_type_id === lt.id);
            const totalBal = b.reduce((s, b) => s + b.balance, 0);
            return `<div style="padding:14px;background:var(--gradient-soft);border-radius:10px;border:1px solid var(--border)">
              <div style="font-size:11px;font-weight:700;color:var(--primary);margin-bottom:4px">${lt.name}</div>
              <div style="font-size:22px;font-weight:800">${lt.days_allowed}</div>
              <div style="font-size:11px;color:var(--text-muted)">days per year</div>
            </div>`;
          }).join('')}
        </div></div></div>`;
      return;
    }
    const myBalances = balances.filter(b => !auth.isAdminOrHR() || b.employee_id === parseInt(document.getElementById('filterEmp')?.value));
    el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px;margin-bottom:16px">
      ${myBalances.map(b => `
        <div style="background:var(--surface);border-radius:var(--radius);padding:20px;border:1px solid var(--border);box-shadow:var(--shadow-sm)">
          <div style="font-size:11px;font-weight:700;color:var(--primary);text-transform:uppercase;margin-bottom:10px">${b.leave_type_name}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px">
            <div><div class="text-muted">Allocated</div><strong>${b.allocated}</strong></div>
            <div><div class="text-muted">Used</div><strong style="color:var(--danger)">${b.used}</strong></div>
            <div><div class="text-muted">Pending</div><strong style="color:var(--warning)">${b.pending}</strong></div>
            <div><div class="text-muted">Balance</div><strong style="color:var(--success);font-size:18px">${b.balance}</strong></div>
          </div>
          <div class="progress-bar mt-2">
            <div class="progress-fill" style="width:${Math.min(100,((b.used+b.pending)/b.allocated)*100||0)}%;background:${b.balance>5?'var(--success)':b.balance>0?'var(--warning)':'var(--danger)'}"></div>
          </div>
        </div>`).join('')}
    </div>`;
  } catch(e) {}
}

async function loadRequests() {
  const params = {};
  const status = document.getElementById('filterStatus').value;
  const empId = document.getElementById('filterEmp')?.value;
  if (status) params.status = status;
  if (empId) params.employee_id = empId;
  const container = document.getElementById('leaveRequestsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const data = await api.leave.requests(params);
    if (!data.requests.length) { renderEmpty(container, 'No leave requests found', '🏖️'); return; }
    const isHR = auth.isAdminOrHR() || auth.hasRole('manager');
    container.innerHTML = `<table class="table"><thead><tr>
      ${isHR ? '<th>Employee</th>' : ''}
      <th>Leave Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Applied</th><th>Status</th>
      <th>Actions</th>
    </tr></thead><tbody>
      ${data.requests.map(r => `<tr>
        ${isHR ? `<td><strong>${r.employee_name}</strong></td>` : ''}
        <td><span class="badge badge-purple">${r.leave_type_name}</span></td>
        <td>${formatDate(r.start_date)}</td>
        <td>${formatDate(r.end_date)}</td>
        <td><strong>${r.days}</strong></td>
        <td style="max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.reason||'—'}</td>
        <td style="font-size:12px">${formatDate(r.applied_at)}</td>
        <td>${getStatusBadge(r.status === 'late' ? 'present' : r.status)}</td>
        <td><div class="d-flex gap-1">
          ${r.status === 'pending' && isHR ? `
            <button class="btn btn-sm btn-success" onclick="actionRequest(${r.id},'approve')">✓</button>
            <button class="btn btn-sm btn-danger" onclick="rejectRequest(${r.id})">✗</button>` : ''}
          ${r.status === 'pending' && !isHR ? `<button class="btn btn-sm btn-secondary" onclick="cancelRequest(${r.id})">Cancel</button>` : ''}
          ${r.status !== 'pending' ? '<span class="text-muted" style="font-size:12px">—</span>' : ''}
        </div></td>
      </tr>`).join('')}
    </tbody></table>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:16px">${e.message}</p>`; }
}

async function loadPendingApprovals() {
  try {
    const requests = await api.leave.pendingApprovals();
    document.getElementById('pendingCount').textContent = requests.length;
    const el = document.getElementById('pendingApprovalsList');
    if (!requests.length) { el.innerHTML = '<p class="text-muted" style="padding:16px">No pending approvals 🎉</p>'; return; }
    el.innerHTML = `<table class="table"><thead><tr>
      <th>Employee</th><th>Leave Type</th><th>Dates</th><th>Days</th><th>Applied</th><th>Actions</th>
    </tr></thead><tbody>
      ${requests.map(r => `<tr>
        <td><strong>${r.employee_name}</strong></td>
        <td>${r.leave_type_name}</td>
        <td>${formatDate(r.start_date)} → ${formatDate(r.end_date)}</td>
        <td>${r.days}</td>
        <td>${formatDate(r.applied_at)}</td>
        <td><div class="d-flex gap-2">
          <button class="btn btn-sm btn-success" onclick="actionRequest(${r.id},'approve')">✓ Approve</button>
          <button class="btn btn-sm btn-danger" onclick="rejectRequest(${r.id})">✗ Reject</button>
        </div></td>
      </tr>`).join('')}
    </tbody></table>`;
  } catch(e) {}
}

async function actionRequest(id, action) {
  try {
    await api.leave.updateRequest(id, { action });
    toast.success(`Request ${action}d successfully`);
    loadRequests();
    loadPendingApprovals();
    loadBalances();
  } catch(e) { toast.error(e.message); }
}

function rejectRequest(id) {
  modal.show('Reject Leave Request', `
    <div class="form-group"><label class="form-label">Rejection Reason <span class="required">*</span></label>
      <textarea class="form-control" id="rejectReason" rows="3" placeholder="Please provide a reason for rejection..."></textarea></div>`,
    async () => {
      const reason = document.getElementById('rejectReason').value;
      if (!reason) { toast.error('Please provide a rejection reason'); return false; }
      await api.leave.updateRequest(id, { action: 'reject', rejection_reason: reason });
      toast.success('Request rejected');
      loadRequests(); loadPendingApprovals(); loadBalances();
    }, 'Reject');
}

async function cancelRequest(id) {
  if (!confirm('Cancel this leave request?')) return;
  try { await api.leave.updateRequest(id, { action: 'cancel' }); toast.success('Request cancelled'); loadRequests(); loadBalances(); }
  catch(e) { toast.error(e.message); }
}

async function showApplyLeave() {
  const types = leaveTypes.length ? leaveTypes : await api.leave.types();
  const user = auth.getUser();
  let empOptions = '';
  if (auth.isAdminOrHR() && employees.length) {
    empOptions = `<div class="form-group"><label class="form-label">Employee</label>
      <select class="form-control" id="al_emp">
        <option value="">Self</option>
        ${employees.map(e => `<option value="${e.id}">${e.first_name} ${e.last_name}</option>`).join('')}
      </select></div>`;
  }
  modal.show('Apply for Leave', `
    ${empOptions}
    <div class="form-group"><label class="form-label">Leave Type <span class="required">*</span></label>
      <select class="form-control" id="al_type">
        <option value="">Select leave type</option>
        ${types.map(t => `<option value="${t.id}">${t.name} (${t.days_allowed} days/year)</option>`).join('')}
      </select></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">From Date <span class="required">*</span></label>
        <input class="form-control" type="date" id="al_from" onchange="calcDays()"></div>
      <div class="form-group"><label class="form-label">To Date <span class="required">*</span></label>
        <input class="form-control" type="date" id="al_to" onchange="calcDays()"></div>
    </div>
    <div id="daysDisplay" style="padding:10px;background:var(--gradient-soft);border-radius:8px;text-align:center;margin-bottom:12px;display:none">
      <strong id="daysCount">0</strong> day(s) requested
    </div>
    <div class="form-group"><label class="form-label">Reason</label>
      <textarea class="form-control" id="al_reason" rows="3" placeholder="Reason for leave (optional)..."></textarea></div>`,
    async () => {
      const type = document.getElementById('al_type').value;
      const from = document.getElementById('al_from').value;
      const to = document.getElementById('al_to').value;
      if (!type || !from || !to) { toast.error('Leave type and dates are required'); return false; }
      if (new Date(to) < new Date(from)) { toast.error('End date must be after start date'); return false; }
      const payload = { leave_type_id: parseInt(type), start_date: from, end_date: to, reason: document.getElementById('al_reason').value };
      if (auth.isAdminOrHR() && document.getElementById('al_emp')?.value) payload.employee_id = parseInt(document.getElementById('al_emp').value);
      await api.leave.apply(payload);
      toast.success('Leave request submitted!');
      loadRequests(); loadBalances();
    }, 'Submit Request');
}

function calcDays() {
  const from = document.getElementById('al_from')?.value;
  const to = document.getElementById('al_to')?.value;
  const disp = document.getElementById('daysDisplay');
  if (from && to) {
    const days = Math.max(0, Math.round((new Date(to) - new Date(from)) / 86400000) + 1);
    document.getElementById('daysCount').textContent = days;
    disp.style.display = 'block';
  }
}

function showLeaveTypes() {
  api.leave.types().then(types => {
    modal.show('Manage Leave Types', `
      <div class="mb-3"><table class="table"><thead><tr><th>Name</th><th>Code</th><th>Days</th><th>Paid</th><th>Carry Fwd</th></tr></thead>
        <tbody>${types.map(t => `<tr><td>${t.name}</td><td>${t.code}</td><td>${t.days_allowed}</td>
          <td>${t.is_paid?'✅':'❌'}</td><td>${t.carry_forward?'✅':'❌'}</td></tr>`).join('')}
        </tbody></table></div>
      <div class="divider"></div>
      <h4 style="margin-bottom:12px">Add New Leave Type</h4>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Name</label><input class="form-control" id="lt_name" placeholder="e.g. Sick Leave"></div>
        <div class="form-group"><label class="form-label">Code</label><input class="form-control" id="lt_code" placeholder="e.g. SL"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Days Allowed</label><input class="form-control" type="number" id="lt_days" value="12"></div>
        <div class="form-group"><label class="form-label">Paid Leave?</label>
          <select class="form-control" id="lt_paid"><option value="true">Yes</option><option value="false">No</option></select></div>
      </div>`,
      async () => {
        const name = document.getElementById('lt_name').value;
        if (!name) { toast.error('Name required'); return false; }
        await api.leave.createType({ name, code: document.getElementById('lt_code').value, days_allowed: parseInt(document.getElementById('lt_days').value)||0, is_paid: document.getElementById('lt_paid').value === 'true' });
        toast.success('Leave type created!');
        leaveTypes = await api.leave.types();
      }, 'Add Type', 'modal-lg');
  });
}