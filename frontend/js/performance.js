let perfEmployees = [];

async function initPerformancePage() {
  // Show employee name in title if coming from profile
  const _empTitle = new URLSearchParams(window.location.search).get('emp');
  if (_empTitle) {
    api.employees.get(_empTitle).then(emp => {
      const h1 = document.querySelector('h1');
      if (h1) h1.innerHTML = '🎯 Performance Management — ' + emp.first_name + ' ' + emp.last_name;
      document.title = 'Performance Management — ' + emp.first_name + ' ' + emp.last_name + ' — HRM Pro';
    }).catch(() => {});
  }

  if (auth.isManager()) {
    document.getElementById('filterReviewEmp').style.display = '';
    document.getElementById('filterGoalEmp').style.display = '';
    loadPerfEmployees();
  }
  if (!auth.isManager()) document.getElementById('createReviewBtn').style.display = 'none';
  loadReviews();

  // Auto-filter by employee from URL ?emp=
  const _urlEmp = new URLSearchParams(window.location.search).get('emp');
  if (_urlEmp && auth.isAdminOrHR()) {
    setTimeout(() => {
      const re = document.getElementById('filterReviewEmp');
      const ge = document.getElementById('filterGoalEmp');
      if (re) { re.value = _urlEmp; loadReviews(); }
      if (ge) { ge.value = _urlEmp; loadGoals(); }
    }, 600);
  }
}

async function loadPerfEmployees() {
  const data = await api.employees.list({ per_page: 200 });
  perfEmployees = data.employees;
  ['filterReviewEmp','filterGoalEmp'].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) perfEmployees.forEach(e => sel.insertAdjacentHTML('beforeend',
      `<option value="${e.id}">${e.first_name} ${e.last_name}</option>`));
  });
}

function switchMainTab(tab, btn) {
  document.querySelectorAll('[id^="tab-"]').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  if (btn) btn.classList.add('active');
  if (tab === 'goals') loadGoals();
  else if (tab === 'my-stats') loadMyStats();
  else loadReviews();
}

async function loadReviews() {
  const params = { status: document.getElementById('filterReviewStatus').value, employee_id: document.getElementById('filterReviewEmp')?.value };
  Object.keys(params).forEach(k => !params[k] && delete params[k]);
  const container = document.getElementById('reviewsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const reviews = await api.performance.reviews(params);
    const data = Array.isArray(reviews) ? reviews : (reviews?.reviews || []);
    if (!data.length) { renderEmpty(container, 'No performance reviews found', '🎯'); return; }
    container.innerHTML = `<table class="table"><thead><tr>
      <th>Employee</th><th>Period</th><th>Type</th><th>Rating</th><th>Technical</th><th>Communication</th><th>Status</th><th>Actions</th>
    </tr></thead><tbody>
    ${data.map(r => `<tr>
      <td><strong>${r.employee_name}</strong></td>
      <td>${r.review_period||'—'}</td>
      <td><span class="badge badge-purple">${r.review_type}</span></td>
      <td>${renderStars(r.overall_rating)}</td>
      <td>${renderStars(r.technical_rating)}</td>
      <td>${renderStars(r.communication_rating)}</td>
      <td>${getStatusBadge(r.status === 'late' ? 'present' : r.status)}</td>
      <td><div class="d-flex gap-1">
        <button class="btn btn-sm btn-secondary" onclick="viewReview(${r.id})">👁</button>
        ${auth.isManager() ? `<button class="btn btn-sm btn-outline" onclick="editReview(${r.id})">✏️</button>` : ''}
      </div></td>
    </tr>`).join('')}</tbody></table>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:16px">${e.message}</p>`; }
}

function renderStars(rating) {
  const stars = Math.round(rating || 0);
  return `<span title="${rating}/5">${'⭐'.repeat(stars)}${'☆'.repeat(5-stars)} <span style="font-size:11px">${(rating||0).toFixed(1)}</span></span>`;
}

async function loadGoals() {
  const params = { status: document.getElementById('filterGoalStatus').value, employee_id: document.getElementById('filterGoalEmp')?.value };
  Object.keys(params).forEach(k => !params[k] && delete params[k]);
  const container = document.getElementById('goalsGrid');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const goals = await api.performance.goals(params);
    if (!goals.length) { renderEmpty(container, 'No goals found', '🎯'); return; }
    container.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px">
      ${goals.map(g => `
        <div class="card">
          <div class="card-body">
            <div class="d-flex justify-between align-center mb-2">
              <span class="badge badge-${g.priority==='high'?'danger':g.priority==='medium'?'warning':'info'}">${g.priority}</span>
              ${getStatusBadge(g.status)}
            </div>
            <h4 style="font-size:14px;font-weight:700;margin-bottom:6px">${g.title}</h4>
            <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px">${(g.description||'').slice(0,100)}</p>
            <div class="d-flex justify-between" style="font-size:11px;color:var(--text-muted);margin-bottom:8px">
              <span>Progress</span><strong>${g.progress}%</strong>
            </div>
            <div class="progress-bar mb-2"><div class="progress-fill" style="width:${g.progress}%"></div></div>
            <div class="d-flex justify-between align-center" style="margin-top:10px">
              <span style="font-size:11px;color:var(--text-muted)">Due: ${formatDate(g.due_date)}</span>
              <div class="d-flex gap-1">
                <button class="btn btn-sm btn-secondary" onclick="editGoal(${g.id})">✏️</button>
                <button class="btn btn-sm btn-danger" onclick="deleteGoal(${g.id})">🗑</button>
              </div>
            </div>
          </div>
        </div>`).join('')}
    </div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:16px">${e.message}</p>`; }
}

async function loadMyStats() {
  const user = auth.getUser();
  const container = document.getElementById('myStatsContent');
  try {
    const params = user.employee_id ? { employee_id: user.employee_id } : {};
    const stats = await api.performance.stats(params);
    // Also fetch goals to compute completed/active counts (backend stats doesn't include them)
    const goalsRaw = await api.performance.goals(params).catch(() => []);
    const goals = Array.isArray(goalsRaw) ? goalsRaw : (goalsRaw?.goals || []);
    const completedGoals = goals.filter(g => g.status === 'completed').length;
    const activeGoals = goals.filter(g => g.status === 'active').length;
    const avgProgress = goals.length
      ? Math.round(goals.reduce((s, g) => s + (g.progress || 0), 0) / goals.length)
      : 0;
    container.innerHTML = `
      <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:24px">
        <div class="stat-card"><div class="stat-icon purple">📋</div><div><div class="stat-value">${stats.total_reviews || 0}</div><div class="stat-label">Total Reviews</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">⭐</div><div><div class="stat-value">${(stats.avg_rating || 0).toFixed(1)}</div><div class="stat-label">Avg Rating</div></div></div>
        <div class="stat-card"><div class="stat-icon blue">🎯</div><div><div class="stat-value">${stats.total_goals || 0}</div><div class="stat-label">Total Goals</div></div></div>
        <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-value">${completedGoals}</div><div class="stat-label">Goals Completed</div></div></div>
      </div>
      <div class="card">
        <div class="card-body">
          <h3 style="font-size:15px;font-weight:700;margin-bottom:16px">Goal Progress Overview</h3>
          <div class="d-flex justify-between mb-1"><span>Average Goal Progress</span><strong>${avgProgress}%</strong></div>
          <div class="progress-bar" style="height:12px"><div class="progress-fill" style="width:${avgProgress}%"></div></div>
          <div style="margin-top:16px;display:flex;gap:16px;font-size:13px">
            <span>🟢 Active: <strong>${activeGoals}</strong></span>
            <span>✅ Completed: <strong>${completedGoals}</strong></span>
          </div>
        </div>
      </div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger">${e.message}</p>`; }
}

async function viewReview(id) {
  const r = await api.performance.getReview(id);
  modal.show(`Performance Review — ${r.employee_name}`, `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
      <div><strong>Period:</strong> ${r.review_period||'—'}</div>
      <div><strong>Type:</strong> ${r.review_type}</div>
      <div><strong>Status:</strong> ${getStatusBadge(r.status)}</div>
      <div><strong>Due:</strong> ${formatDate(r.due_date)}</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px;text-align:center">
      ${[['Overall',r.overall_rating],['Technical',r.technical_rating],['Communication',r.communication_rating],['Teamwork',r.teamwork_rating],['Leadership',r.leadership_rating]].map(([label,val]) =>
        `<div style="padding:12px;background:var(--gradient-soft);border-radius:8px">
          <div style="font-size:11px;color:var(--text-muted)">${label}</div>
          <div style="font-size:22px;font-weight:800">${(val||0).toFixed(1)}</div>
          <div style="font-size:16px">${renderStars(val)}</div>
        </div>`).join('')}
    </div>
    ${r.achievements ? `<div class="mb-3"><strong>Achievements:</strong><p style="font-size:13px;margin-top:4px;padding:10px;background:var(--bg);border-radius:6px">${r.achievements}</p></div>` : ''}
    ${r.improvements ? `<div class="mb-3"><strong>Areas for Improvement:</strong><p style="font-size:13px;margin-top:4px;padding:10px;background:var(--bg);border-radius:6px">${r.improvements}</p></div>` : ''}
    ${r.manager_comments ? `<div class="mb-3"><strong>Manager Comments:</strong><p style="font-size:13px;margin-top:4px;padding:10px;background:var(--bg);border-radius:6px">${r.manager_comments}</p></div>` : ''}
    ${r.employee_comments ? `<div class="mb-3"><strong>Employee Comments:</strong><p style="font-size:13px;margin-top:4px;padding:10px;background:var(--bg);border-radius:6px">${r.employee_comments}</p></div>` : ''}`,
    () => false, 'Close');
}

function showCreateReview() { showReviewForm(null); }
async function editReview(id) { const r = await api.performance.getReview(id); showReviewForm(r); }

async function showReviewForm(rev) {
  const isEdit = !!rev;
  let empOptions = '<option value="">Select Employee</option>';
  if (perfEmployees.length) empOptions += perfEmployees.map(e => `<option value="${e.id}" ${rev?.employee_id==e.id?'selected':''}>${e.first_name} ${e.last_name}</option>`).join('');
  modal.show(isEdit ? 'Edit Review' : 'Create Review', `
    <div class="form-row">
      <div class="form-group"><label class="form-label">Employee <span class="required">*</span></label>
        <select class="form-control" id="rv_emp">${empOptions}</select></div>
      <div class="form-group"><label class="form-label">Review Type</label>
        <select class="form-control" id="rv_type">
          <option value="annual" ${rev?.review_type==='annual'?'selected':''}>Annual</option>
          <option value="quarterly" ${rev?.review_type==='quarterly'?'selected':''}>Quarterly</option>
          <option value="probation" ${rev?.review_type==='probation'?'selected':''}>Probation</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Review Period</label>
        <input class="form-control" id="rv_period" value="${rev?.review_period||''}" placeholder="e.g. Q1 2025"></div>
      <div class="form-group"><label class="form-label">Due Date</label>
        <input class="form-control" type="date" id="rv_due" value="${rev?.due_date?.split('T')[0]||''}"></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px">
      ${[['overall','Overall'],['technical','Technical'],['communication','Communication'],['teamwork','Teamwork'],['leadership','Leadership']].map(([k,l]) =>
        `<div class="form-group"><label class="form-label">${l}</label>
          <input class="form-control" type="number" id="rv_${k}" min="0" max="5" step="0.5" value="${rev?.[k+'_rating']||0}" placeholder="0-5"></div>`).join('')}
    </div>
    <div class="form-group"><label class="form-label">Achievements</label>
      <textarea class="form-control" id="rv_ach" rows="2" placeholder="Key achievements...">${rev?.achievements||''}</textarea></div>
    <div class="form-group"><label class="form-label">Areas for Improvement</label>
      <textarea class="form-control" id="rv_imp" rows="2" placeholder="Areas to improve...">${rev?.improvements||''}</textarea></div>
    <div class="form-group"><label class="form-label">Manager Comments</label>
      <textarea class="form-control" id="rv_mgr" rows="2" placeholder="Manager feedback...">${rev?.manager_comments||''}</textarea></div>
    <div class="form-group"><label class="form-label">Status</label>
      <select class="form-control" id="rv_status">
        <option value="draft" ${rev?.status==='draft'?'selected':''}>Draft</option>
        <option value="submitted" ${rev?.status==='submitted'?'selected':''}>Submit</option>
      </select></div>`,
    async () => {
      const emp = document.getElementById('rv_emp').value;
      if (!emp) { toast.error('Employee required'); return false; }
      const payload = {
        employee_id: parseInt(emp),
        review_type: document.getElementById('rv_type').value,
        review_period: document.getElementById('rv_period').value,
        due_date: document.getElementById('rv_due').value,
        overall_rating: parseFloat(document.getElementById('rv_overall').value)||0,
        technical_rating: parseFloat(document.getElementById('rv_technical').value)||0,
        communication_rating: parseFloat(document.getElementById('rv_communication').value)||0,
        teamwork_rating: parseFloat(document.getElementById('rv_teamwork').value)||0,
        leadership_rating: parseFloat(document.getElementById('rv_leadership').value)||0,
        achievements: document.getElementById('rv_ach').value,
        improvements: document.getElementById('rv_imp').value,
        manager_comments: document.getElementById('rv_mgr').value,
        status: document.getElementById('rv_status').value,
      };
      if (isEdit) await api.performance.updateReview(rev.id, payload);
      else await api.performance.createReview(payload);
      toast.success(isEdit ? 'Review updated!' : 'Review created!');
      loadReviews();
    }, isEdit ? 'Update' : 'Create', 'modal-xl');
}

function showCreateGoal() { showGoalForm(null); }
async function editGoal(id) {
  const g = await api.performance.getGoal(id);
  showGoalForm(g);
}
function showGoalForm(goal) {
  const isEdit = !!goal;
  let empOptions = '<option value="">Self</option>';
  if (auth.isManager() && perfEmployees.length) empOptions += perfEmployees.map(e => `<option value="${e.id}" ${goal?.employee_id==e.id?'selected':''}>${e.first_name} ${e.last_name}</option>`).join('');
  modal.show(isEdit ? 'Edit Goal' : 'Create Goal', `
    ${auth.isManager() ? `<div class="form-group"><label class="form-label">Employee</label><select class="form-control" id="gl_emp">${empOptions}</select></div>` : ''}
    <div class="form-group"><label class="form-label">Goal Title <span class="required">*</span></label>
      <input class="form-control" id="gl_title" value="${goal?.title||''}" placeholder="e.g. Increase sales by 20%"></div>
    <div class="form-group"><label class="form-label">Description</label>
      <textarea class="form-control" id="gl_desc" rows="2" placeholder="Goal description...">${goal?.description||''}</textarea></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Target Value</label>
        <input class="form-control" id="gl_target" value="${goal?.target_value||''}" placeholder="e.g. ₹10,00,000"></div>
      <div class="form-group"><label class="form-label">Current Value</label>
        <input class="form-control" id="gl_current" value="${goal?.current_value||''}" placeholder="e.g. ₹5,00,000"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Progress (%)</label>
        <input class="form-control" type="range" id="gl_progress" min="0" max="100" value="${goal?.progress||0}" oninput="document.getElementById('gl_prog_val').textContent=this.value+'%'">
        <span id="gl_prog_val">${goal?.progress||0}%</span></div>
      <div class="form-group"><label class="form-label">Priority</label>
        <select class="form-control" id="gl_priority">
          <option value="low" ${goal?.priority==='low'?'selected':''}>Low</option>
          <option value="medium" ${goal?.priority==='medium'?'selected':''}>Medium</option>
          <option value="high" ${goal?.priority==='high'?'selected':''}>High</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Due Date</label>
        <input class="form-control" type="date" id="gl_due" value="${goal?.due_date?.split('T')[0]||''}"></div>
      <div class="form-group"><label class="form-label">Period</label>
        <input class="form-control" id="gl_period" value="${goal?.period||''}" placeholder="e.g. Q2 2025"></div>
    </div>`,
    async () => {
      const title = document.getElementById('gl_title').value;
      if (!title) { toast.error('Title required'); return false; }
      const payload = {
        title, description: document.getElementById('gl_desc').value,
        target_value: document.getElementById('gl_target').value,
        current_value: document.getElementById('gl_current').value,
        progress: parseInt(document.getElementById('gl_progress').value)||0,
        priority: document.getElementById('gl_priority').value,
        due_date: document.getElementById('gl_due').value,
        period: document.getElementById('gl_period').value,
      };
      if (auth.isManager() && document.getElementById('gl_emp')?.value) payload.employee_id = parseInt(document.getElementById('gl_emp').value);
      if (isEdit) await api.performance.updateGoal(goal.id, payload);
      else await api.performance.createGoal(payload);
      toast.success(isEdit ? 'Goal updated!' : 'Goal created!');
      loadGoals();
    }, isEdit ? 'Update' : 'Create');
}

async function deleteGoal(id) {
  if (!confirm('Delete this goal?')) return;
  await api.performance.deleteGoal(id);
  toast.success('Goal deleted');
  loadGoals();
}

function showTab(tab) { switchMainTab(tab, document.querySelectorAll('.tab-btn')[tab==='goals'?1:0]); }