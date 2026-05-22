function initOnboardingPage() {
  if (!auth.requireRole('admin', 'hr')) return;
  loadOnboardingList();
}

function switchOnbTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById(`onb-tab-${tab}`).classList.add('active');
  if (tab === 'my-tasks') loadMyTasks();
  else loadOnboardingList();
}

async function loadOnboardingList() {
  const container = document.getElementById('onboardingGrid');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const data = await api.onboarding.employees();
    const search = (document.getElementById('onbSearch')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('filterOnbStatus')?.value || '';
    let employees = data.employees || [];

    if (search) employees = employees.filter(e =>
      e.name.toLowerCase().includes(search) || (e.employee_code||'').toLowerCase().includes(search));

    if (statusFilter) {
      employees = employees.filter(e => {
        const pct = e.completion_percentage || 0;
        if (statusFilter === 'pending') return pct === 0;
        if (statusFilter === 'in_progress') return pct > 0 && pct < 100;
        if (statusFilter === 'completed') return pct === 100;
        return true;
      });
    }

    if (!employees.length) { renderEmpty(container, 'No onboarding records found', '🚀'); return; }

    container.innerHTML = `<div class="grid-3">${employees.map(e => {
      const pct = e.completion_percentage || 0;
      const color = pct === 100 ? 'var(--success)' : pct > 50 ? 'var(--warning)' : 'var(--danger)';
      const statusLabel = pct === 100 ? '✅ Completed' : pct > 0 ? '🔄 In Progress' : '⏳ Not Started';
      const avatarCls = getAvatarColor(e.name);
      return `<div class="card" style="cursor:pointer" onclick="viewOnboarding(${e.id})">
        <div class="card-body">
          <div class="d-flex align-center gap-3 mb-3">
            <div class="avatar ${avatarCls}">${initials(e.name)}</div>
            <div>
              <div class="fw-bold">${e.name}</div>
              <div style="font-size:12px;color:var(--text-muted)">${e.employee_code || ''} · ${e.department || 'No Dept'}</div>
            </div>
          </div>
          <div style="margin-bottom:8px">
            <div class="d-flex justify-between mb-1">
              <span style="font-size:12px;color:var(--text-muted)">Progress</span>
              <span style="font-size:12px;font-weight:700;color:${color}">${pct}%</span>
            </div>
            <div style="background:var(--border);border-radius:99px;height:6px">
              <div style="background:${color};height:6px;border-radius:99px;width:${pct}%;transition:width 0.5s"></div>
            </div>
          </div>
          <div class="d-flex justify-between align-center">
            <span style="font-size:12px">${statusLabel}</span>
            <span style="font-size:12px;color:var(--text-muted)">${e.completed_tasks||0}/${e.total_tasks||0} tasks</span>
          </div>
          ${e.joining_date ? `<div style="font-size:11px;color:var(--text-muted);margin-top:8px">Joined: ${formatDate(e.joining_date)}</div>` : ''}
        </div>
      </div>`;
    }).join('')}</div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function viewOnboarding(employeeId) {
  try {
    const data = await api.onboarding.progress(employeeId);
    const tasks = data.tasks || [];
    const categories = [...new Set(tasks.map(t => t.category || 'General'))];

    const categoryHtml = categories.map(cat => {
      const catTasks = tasks.filter(t => (t.category || 'General') === cat);
      return `<div style="margin-bottom:20px">
        <div style="font-size:13px;font-weight:700;color:var(--primary);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px">${cat}</div>
        ${catTasks.map(t => `<div style="display:flex;align-items:center;gap:12px;padding:10px;background:var(--bg);border-radius:8px;margin-bottom:6px">
          <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="toggleTask(${t.id}, this.checked, ${employeeId})"
            style="width:16px;height:16px;cursor:pointer;accent-color:var(--primary)">
          <div style="flex:1">
            <div style="font-size:13px;${t.completed ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${t.task_name}</div>
            ${t.description ? `<div style="font-size:11px;color:var(--text-muted)">${t.description}</div>` : ''}
          </div>
          ${t.completed ? `<span style="font-size:10px;color:var(--success)">✓ Done</span>` : `<span style="font-size:10px;color:var(--text-muted)">Pending</span>`}
        </div>`).join('')}
      </div>`;
    }).join('');

    const pct = data.completion_percentage || 0;
    modal.show(`Onboarding — ${data.employee_name}`, `
      <div style="margin-bottom:16px">
        <div class="d-flex justify-between mb-1">
          <span style="font-size:13px;font-weight:600">Overall Progress</span>
          <span style="font-size:13px;font-weight:700;color:var(--primary)">${pct}%</span>
        </div>
        <div style="background:var(--border);border-radius:99px;height:8px">
          <div style="background:var(--gradient);height:8px;border-radius:99px;width:${pct}%"></div>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:6px">${data.completed_tasks||0} of ${data.total_tasks||0} tasks completed</div>
      </div>
      <div style="max-height:420px;overflow-y:auto">${categoryHtml || '<p class="text-muted">No tasks found. Initialize onboarding first.</p>'}</div>`,
      auth.isAdminOrHR() ? () => { modal.hide(); showAddTask(employeeId); return false; } : null,
      auth.isAdminOrHR() ? '+ Add Task' : null);
  } catch(e) { toast.error('Failed to load onboarding details'); }
}

async function toggleTask(taskId, completed, employeeId) {
  try {
    await api.onboarding.updateTask(taskId, { status: completed ? 'completed' : 'pending' });
    if (employeeId) loadOnboardingList();
  } catch(e) { toast.error('Failed to update task'); }
}

async function loadMyTasks() {
  const container = document.getElementById('myTasksContent');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const user = auth.getUser();
    if (!user?.employee_id) {
      container.innerHTML = '<div class="empty-state"><div class="empty-icon">📋</div><p>No employee profile linked to your account.</p></div>';
      return;
    }
    const data = await api.onboarding.progress(user.employee_id);
    const tasks = data.tasks || [];
    if (!tasks.length) {
      container.innerHTML = '<div class="empty-state"><div class="empty-icon">✅</div><h3>No Tasks</h3><p>No onboarding tasks assigned yet.</p></div>';
      return;
    }
    const categories = [...new Set(tasks.map(t => t.category || 'General'))];
    const pct = data.completion_percentage || 0;
    container.innerHTML = `
      <div class="card mb-4">
        <div class="card-body">
          <div class="d-flex justify-between align-center mb-2">
            <h3 style="margin:0;font-size:15px">My Onboarding Progress</h3>
            <span style="font-weight:700;color:var(--primary)">${pct}%</span>
          </div>
          <div style="background:var(--border);border-radius:99px;height:8px">
            <div style="background:var(--gradient);height:8px;border-radius:99px;width:${pct}%"></div>
          </div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:6px">${data.completed_tasks||0} of ${data.total_tasks||0} tasks completed</div>
        </div>
      </div>
      ${categories.map(cat => {
        const catTasks = tasks.filter(t => (t.category || 'General') === cat);
        const done = catTasks.filter(t => t.completed).length;
        return `<div class="card mb-3">
          <div class="card-header">
            <div class="card-title">${cat} <span style="font-size:12px;color:var(--text-muted);font-weight:400">(${done}/${catTasks.length})</span></div>
          </div>
          <div class="card-body" style="padding:0">
            ${catTasks.map(t => `<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--border)">
              <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="toggleTask(${t.id}, this.checked, null)"
                style="width:16px;height:16px;cursor:pointer;accent-color:var(--primary)">
              <div style="flex:1">
                <div style="font-size:13px;${t.completed ? 'text-decoration:line-through;color:var(--text-muted)' : 'font-weight:500'}">${t.task_name}</div>
                ${t.description ? `<div style="font-size:11px;color:var(--text-muted)">${t.description}</div>` : ''}
              </div>
              ${t.completed ? `<span class="badge badge-success">Done</span>` : `<span class="badge badge-warning">Pending</span>`}
            </div>`).join('')}
          </div>
        </div>`;
      }).join('')}`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function showInitOnboarding() {
  try {
    const data = await api.employees.list({ per_page: 200, status: 'active' });
    const opts = (data.employees || []).map(e => `<option value="${e.id}">${e.first_name} ${e.last_name} (${e.employee_id})</option>`).join('');
    modal.show('Initialize Onboarding', `
      <div class="form-group"><label class="form-label">Select Employee <span class="required">*</span></label>
        <select class="form-control" id="initEmpId"><option value="">-- Select Employee --</option>${opts}</select>
      </div>
      <p style="font-size:12px;color:var(--text-muted)">This will create standard onboarding tasks for the selected employee across categories: Documentation, IT Setup, Training, HR Orientation, and Team Introduction.</p>`,
      async () => {
        const empId = document.getElementById('initEmpId').value;
        if (!empId) { toast.error('Please select an employee'); return false; }
        await api.onboarding.initialize(empId);
        toast.success('Onboarding initialized!');
        loadOnboardingList();
      }, 'Initialize');
  } catch(e) { toast.error('Failed to load employees'); }
}

async function showAddTask(employeeId) {
  modal.show('Add Onboarding Task', `
    <div class="form-group"><label class="form-label">Task Name <span class="required">*</span></label>
      <input class="form-control" id="taskName" placeholder="e.g. Complete ID card application"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Category</label>
        <select class="form-control" id="taskCategory">
          <option value="hr">HR</option>
          <option value="it">IT Setup</option>
          <option value="department">Department</option>
          <option value="learning">Learning</option>
          <option value="performance">Performance</option>
          <option value="general">General</option>
        </select></div>
      <div class="form-group"><label class="form-label">Priority</label>
        <select class="form-control" id="taskPriority">
          <option value="high">High</option>
          <option value="medium" selected>Medium</option>
          <option value="low">Low</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">Description</label>
      <textarea class="form-control" id="taskDesc" rows="2" placeholder="Optional description"></textarea></div>`,
    async () => {
      const name = document.getElementById('taskName').value.trim();
      if (!name) { toast.error('Task name is required'); return false; }
      await api.onboarding.createTask({
        employee_id: employeeId,
        task_name: name,
        category: document.getElementById('taskCategory').value,
        priority: document.getElementById('taskPriority').value,
        description: document.getElementById('taskDesc').value
      });
      toast.success('Task added!');
      loadOnboardingList();
    }, 'Add Task');
}
