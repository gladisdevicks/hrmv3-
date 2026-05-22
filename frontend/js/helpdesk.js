function initHelpdeskPage() {
  if (!auth.isAdminOrHR()) {
    document.getElementById('allTicketsTab').style.display = 'none';
  } else {
    loadHelpdeskStats();
    loadAllTickets();
  }
  loadMyTickets();
}

function switchHDTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById(`hd-tab-${tab}`).classList.add('active');
  if (tab === 'my-tickets') loadMyTickets();
  else loadAllTickets();
}

async function loadHelpdeskStats() {
  try {
    const s = await api.helpdesk.stats();
    document.getElementById('helpdeskStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon orange">🎫</div><div><div class="stat-value">${s.open}</div><div class="stat-label">Open</div></div></div>
      <div class="stat-card"><div class="stat-icon blue">🔄</div><div><div class="stat-value">${s.in_progress}</div><div class="stat-label">In Progress</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-value">${s.resolved}</div><div class="stat-label">Resolved</div></div></div>
      <div class="stat-card"><div class="stat-icon purple">📊</div><div><div class="stat-value">${s.total}</div><div class="stat-label">Total</div></div></div>`;
  } catch(e) {}
}

async function loadMyTickets() {
  const container = document.getElementById('myTicketsGrid');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const user = auth.getUser();
    const params = {
      status: document.getElementById('filterMyStatus').value,
      priority: document.getElementById('filterMyPriority').value,
    };
    if (user?.employee_id && auth.isAdminOrHR()) params.employee_id = user.employee_id;
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.helpdesk.list(params);
    const tickets = data.tickets || [];
    if (!tickets.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">🎫</div><h3>No tickets yet</h3><p>Click "+ New Ticket" to raise a support request.</p></div>`;
      return;
    }
    container.innerHTML = `<div class="grid-2">${tickets.map(t => renderTicketCard(t, false)).join('')}</div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function loadAllTickets() {
  const container = document.getElementById('allTicketsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const params = {
      status: document.getElementById('filterAllStatus').value,
      category: document.getElementById('filterAllCategory').value,
    };
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.helpdesk.list(params);
    const tickets = data.tickets || [];
    if (!tickets.length) { renderEmpty(container, 'No tickets found', '🎫'); return; }
    container.innerHTML = `<div class="table-responsive"><table class="table">
      <thead><tr><th>Ticket #</th><th>Employee</th><th>Subject</th><th>Category</th><th>Priority</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
      <tbody>${tickets.map(t => `<tr>
        <td><span style="font-family:monospace;font-size:12px;color:var(--primary)">${t.ticket_no}</span></td>
        <td><div class="fw-bold">${t.employee_name||'—'}</div><div style="font-size:11px;color:var(--text-muted)">${t.employee_code||''}</div></td>
        <td><div class="fw-bold">${t.subject}</div><div style="font-size:11px;color:var(--text-muted);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t.description||''}</div></td>
        <td><span class="badge badge-purple">${t.category||'general'}</span></td>
        <td>${getPriorityBadge(t.priority)}</td>
        <td>${getStatusBadge(t.status)}</td>
        <td>${formatDate(t.created_at)}</td>
        <td><button class="btn btn-sm btn-secondary" onclick="viewTicket(${t.id})">View</button></td>
      </tr>`).join('')}
      </tbody>
    </table></div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

function renderTicketCard(t, isAll) {
  return `<div class="card" onclick="viewTicket(${t.id})" style="cursor:pointer">
    <div class="card-body">
      <div class="d-flex justify-between align-start mb-2">
        <span style="font-family:monospace;font-size:12px;color:var(--primary);font-weight:700">${t.ticket_no}</span>
        <div class="d-flex gap-1">${getPriorityBadge(t.priority)} ${getStatusBadge(t.status)}</div>
      </div>
      <div class="fw-bold mb-1">${t.subject}</div>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;line-height:1.5">${(t.description||'').substring(0,100)}${(t.description||'').length>100?'...':''}</div>
      <div class="d-flex justify-between align-center" style="font-size:11px;color:var(--text-muted)">
        <span><span class="badge badge-purple">${t.category||'general'}</span></span>
        <span>${formatDate(t.created_at)}</span>
      </div>
    </div>
  </div>`;
}

function getPriorityBadge(p) {
  const map = { low: 'badge-info', medium: 'badge-warning', high: 'badge-danger', urgent: 'badge-pink' };
  return `<span class="badge ${map[p]||'badge-gray'}">${p||'medium'}</span>`;
}

async function viewTicket(id) {
  try {
    const t = await api.helpdesk.get(id);
    const isHR = auth.isAdminOrHR();
    const statusOpts = ['open','in_progress','resolved','closed'].map(s =>
      `<option value="${s}" ${t.status===s?'selected':''}>${s.replace('_',' ')}</option>`).join('');

    modal.show(`Ticket — ${t.ticket_no}`, `
      <div style="background:var(--bg);border-radius:8px;padding:14px;margin-bottom:16px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px">
          <div><span style="color:var(--text-muted)">Raised by:</span> <strong>${t.employee_name||'—'}</strong></div>
          <div><span style="color:var(--text-muted)">Category:</span> <strong>${t.category||'general'}</strong></div>
          <div><span style="color:var(--text-muted)">Priority:</span> ${getPriorityBadge(t.priority)}</div>
          <div><span style="color:var(--text-muted)">Created:</span> <strong>${formatDate(t.created_at)}</strong></div>
        </div>
      </div>
      <div class="form-group"><label class="form-label fw-bold">${t.subject}</label>
        <div style="background:var(--bg);border-radius:8px;padding:12px;font-size:13px;line-height:1.7">${t.description||'No description'}</div>
      </div>
      ${t.resolution ? `<div class="form-group"><label class="form-label">Resolution</label>
        <div style="background:rgba(16,185,129,0.08);border-radius:8px;padding:12px;font-size:13px;border-left:3px solid var(--success)">${t.resolution}</div>
      </div>` : ''}
      ${isHR ? `
      <hr style="margin:16px 0;border-color:var(--border)">
      <div class="form-row">
        <div class="form-group"><label class="form-label">Update Status</label>
          <select class="form-control" id="ticketStatus">${statusOpts}</select></div>
      </div>
      <div class="form-group"><label class="form-label">Resolution / Response</label>
        <textarea class="form-control" id="ticketResolution" rows="3" placeholder="Add resolution notes...">${t.resolution||''}</textarea></div>` : ''}`,
      isHR ? async () => {
        await api.helpdesk.update(t.id, {
          status: document.getElementById('ticketStatus').value,
          resolution: document.getElementById('ticketResolution').value
        });
        toast.success('Ticket updated!');
        loadMyTickets();
        if (auth.isAdminOrHR()) { loadAllTickets(); loadHelpdeskStats(); }
      } : null,
      isHR ? 'Save' : null);
  } catch(e) { toast.error('Failed to load ticket'); }
}

function showRaiseTicket() {
  modal.show('Raise Support Ticket', `
    <div class="form-group"><label class="form-label">Subject <span class="required">*</span></label>
      <input class="form-control" id="tkSubject" placeholder="Brief description of the issue"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Category</label>
        <select class="form-control" id="tkCategory">
          <option value="payroll">Payroll</option>
          <option value="leave">Leave</option>
          <option value="attendance">Attendance</option>
          <option value="it_support">IT Support</option>
          <option value="hr_policy">HR Policy</option>
          <option value="general" selected>General</option>
        </select></div>
      <div class="form-group"><label class="form-label">Priority</label>
        <select class="form-control" id="tkPriority">
          <option value="low">Low</option>
          <option value="medium" selected>Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">Description <span class="required">*</span></label>
      <textarea class="form-control" id="tkDesc" rows="4" placeholder="Describe your issue in detail..."></textarea></div>`,
    async () => {
      const subject = document.getElementById('tkSubject').value.trim();
      const desc = document.getElementById('tkDesc').value.trim();
      if (!subject) { toast.error('Subject is required'); return false; }
      if (!desc) { toast.error('Description is required'); return false; }
      const res = await api.helpdesk.create({
        subject, description: desc,
        category: document.getElementById('tkCategory').value,
        priority: document.getElementById('tkPriority').value
      });
      toast.success(`Ticket ${res.ticket_no || res.ticket?.ticket_no || ''} raised successfully!`);
      loadMyTickets();
      if (auth.isAdminOrHR()) { loadHelpdeskStats(); loadAllTickets(); }
    }, 'Submit Ticket');
}
