function initExpensesPage() {
  if (!auth.isAdminOrHR()) {
    document.getElementById('allExpensesTab').style.display = 'none';
  } else {
    loadExpenseStats();
    loadAllExpenses();
  }
  loadMyExpenses();
}

function switchExpTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById(`exp-tab-${tab}`).classList.add('active');
  if (tab === 'my-expenses') loadMyExpenses();
  else loadAllExpenses();
}

async function loadExpenseStats() {
  try {
    const s = await api.expenses.stats();
    document.getElementById('expenseStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon orange">⏳</div><div><div class="stat-value">${s.pending}</div><div class="stat-label">Pending</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-value">${formatCurrency(s.approved_amount||0)}</div><div class="stat-label">Approved</div></div></div>
      <div class="stat-card"><div class="stat-icon blue">💳</div><div><div class="stat-value">${formatCurrency(s.paid_amount||0)}</div><div class="stat-label">Paid Out</div></div></div>
      <div class="stat-card"><div class="stat-icon purple">📊</div><div><div class="stat-value">${s.total}</div><div class="stat-label">Total Claims</div></div></div>`;
  } catch(e) {}
}

async function loadMyExpenses() {
  const container = document.getElementById('myExpensesTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const user = auth.getUser();
    const params = {
      status: document.getElementById('filterMyExpStatus').value,
      category: document.getElementById('filterMyExpCategory').value,
    };
    if (user?.employee_id && auth.isAdminOrHR()) params.employee_id = user.employee_id;
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.expenses.list(params);
    renderExpensesTable(container, data.expenses || [], false);
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function loadAllExpenses() {
  const container = document.getElementById('allExpensesTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const params = {
      status: document.getElementById('filterAllExpStatus').value,
      category: document.getElementById('filterAllExpCategory').value,
    };
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.expenses.list(params);
    renderExpensesTable(container, data.expenses || [], true);
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

function renderExpensesTable(container, expenses, isHR) {
  if (!expenses.length) { renderEmpty(container, 'No expenses found', '💸'); return; }
  const catIcons = { travel: '✈️', food: '🍽️', accommodation: '🏨', office_supplies: '📎', training: '📚', medical: '🏥', other: '📦' };
  container.innerHTML = `<div class="table-responsive"><table class="table">
    <thead><tr>
      ${isHR ? '<th>Employee</th>' : ''}
      <th>Expense #</th><th>Title</th><th>Category</th><th>Amount</th><th>Date</th><th>Status</th><th>Actions</th>
    </tr></thead>
    <tbody>${expenses.map(e => `<tr>
      ${isHR ? `<td><div class="fw-bold">${e.employee_name||'—'}</div><div style="font-size:11px;color:var(--text-muted)">${e.employee_code||''}</div></td>` : ''}
      <td><span style="font-family:monospace;font-size:12px;color:var(--primary)">${e.expense_no}</span></td>
      <td><div class="fw-bold">${e.title}</div>${e.description?`<div style="font-size:11px;color:var(--text-muted)">${e.description.substring(0,60)}${e.description.length>60?'...':''}</div>`:''}</td>
      <td><span style="font-size:16px">${catIcons[e.category]||'📦'}</span> ${e.category||'other'}</td>
      <td><strong>${formatCurrency(e.amount)}</strong></td>
      <td>${formatDate(e.expense_date)}</td>
      <td>${getStatusBadge(e.status)}</td>
      <td><div class="d-flex gap-1">
        <button class="btn btn-sm btn-secondary" onclick="viewExpense(${e.id})">View</button>
        ${isHR && e.status === 'pending' ? `
          <button class="btn btn-sm btn-success" onclick="actionExpense(${e.id},'approve')">✅</button>
          <button class="btn btn-sm btn-danger" onclick="actionExpense(${e.id},'reject')">✕</button>` : ''}
        ${isHR && e.status === 'approved' ? `<button class="btn btn-sm btn-primary" onclick="actionExpense(${e.id},'pay')">💳 Pay</button>` : ''}
        ${!isHR && e.status === 'pending' ? `<button class="btn btn-sm btn-danger" onclick="deleteExpense(${e.id})">Cancel</button>` : ''}
      </div></td>
    </tr>`).join('')}
    </tbody>
  </table></div>`;
}

async function viewExpense(id) {
  try {
    const e = await api.expenses.get(id);
    const isHR = auth.isAdminOrHR();
    const catIcons = { travel: '✈️', food: '🍽️', accommodation: '🏨', office_supplies: '📎', training: '📚', medical: '🏥', other: '📦' };
    modal.show(`Expense — ${e.expense_no}`, `
      <div style="background:var(--bg);border-radius:8px;padding:14px;margin-bottom:16px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px">
          <div><span style="color:var(--text-muted)">Employee:</span> <strong>${e.employee_name||'—'}</strong></div>
          <div><span style="color:var(--text-muted)">Category:</span> <strong>${catIcons[e.category]||''} ${e.category}</strong></div>
          <div><span style="color:var(--text-muted)">Date:</span> <strong>${formatDate(e.expense_date)}</strong></div>
          <div><span style="color:var(--text-muted)">Status:</span> ${getStatusBadge(e.status)}</div>
        </div>
      </div>
      <div style="text-align:center;padding:20px;background:var(--gradient-soft);border-radius:12px;margin-bottom:16px">
        <div style="font-size:12px;color:var(--text-muted)">Amount Claimed</div>
        <div style="font-size:32px;font-weight:800;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${formatCurrency(e.amount)}</div>
      </div>
      <div class="form-group"><label class="form-label fw-bold">${e.title}</label>
        <div style="background:var(--bg);border-radius:8px;padding:12px;font-size:13px;line-height:1.7">${e.description||'No description'}</div>
      </div>
      ${e.rejection_reason ? `<div class="form-group"><label class="form-label text-danger">Rejection Reason</label>
        <div style="background:rgba(239,68,68,0.08);border-radius:8px;padding:12px;font-size:13px;border-left:3px solid var(--danger)">${e.rejection_reason}</div>
      </div>` : ''}
      ${isHR && e.status === 'pending' ? `
        <hr style="margin:16px 0;border-color:var(--border)">
        <div class="d-flex gap-2">
          <button class="btn btn-success" style="flex:1" onclick="actionExpense(${e.id},'approve');modal.hide()">✅ Approve</button>
          <button class="btn btn-danger" style="flex:1" onclick="rejectExpenseModal(${e.id})">✕ Reject</button>
        </div>` : ''}
      ${isHR && e.status === 'approved' ? `
        <hr style="margin:16px 0;border-color:var(--border)">
        <button class="btn btn-primary w-full" onclick="actionExpense(${e.id},'pay');modal.hide()">💳 Mark as Paid</button>` : ''}`,
      null, null);
  } catch(e) { toast.error('Failed to load expense'); }
}

async function actionExpense(id, action) {
  const msgs = { approve: 'Approve this expense?', reject: 'Reject this expense?', pay: 'Mark this expense as paid?' };
  if (!confirm(msgs[action])) return;
  try {
    await api.expenses.action(id, action, {});
    toast.success(`Expense ${action}d!`);
    loadMyExpenses();
    if (auth.isAdminOrHR()) { loadAllExpenses(); loadExpenseStats(); }
  } catch(e) { toast.error(e.message); }
}

function rejectExpenseModal(id) {
  modal.hide();
  modal.show('Reject Expense', `
    <div class="form-group"><label class="form-label">Rejection Reason <span class="required">*</span></label>
      <textarea class="form-control" id="rejectReason" rows="3" placeholder="Please provide a reason..."></textarea></div>`,
    async () => {
      const reason = document.getElementById('rejectReason').value.trim();
      if (!reason) { toast.error('Reason is required'); return false; }
      await api.expenses.action(id, 'reject', { rejection_reason: reason });
      toast.success('Expense rejected.');
      loadMyExpenses(); loadAllExpenses(); loadExpenseStats();
    }, 'Reject');
}

function showAddExpense() {
  modal.show('Submit Expense', `
    <div class="form-group"><label class="form-label">Title <span class="required">*</span></label>
      <input class="form-control" id="expTitle" placeholder="e.g. Client meeting lunch"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Category</label>
        <select class="form-control" id="expCategory">
          <option value="travel">Travel</option>
          <option value="food">Food & Meals</option>
          <option value="accommodation">Accommodation</option>
          <option value="office_supplies">Office Supplies</option>
          <option value="training">Training</option>
          <option value="medical">Medical</option>
          <option value="other">Other</option>
        </select></div>
      <div class="form-group"><label class="form-label">Amount (₹) <span class="required">*</span></label>
        <input type="number" class="form-control" id="expAmount" placeholder="0.00" min="0" step="0.01"></div>
    </div>
    <div class="form-group"><label class="form-label">Expense Date <span class="required">*</span></label>
      <input type="date" class="form-control" id="expDate" value="${new Date().toISOString().split('T')[0]}"></div>
    <div class="form-group"><label class="form-label">Description</label>
      <textarea class="form-control" id="expDesc" rows="3" placeholder="Additional details, purpose, etc."></textarea></div>`,
    async () => {
      const title = document.getElementById('expTitle').value.trim();
      const amount = document.getElementById('expAmount').value;
      const date = document.getElementById('expDate').value;
      if (!title) { toast.error('Title is required'); return false; }
      if (!amount || parseFloat(amount) <= 0) { toast.error('Valid amount is required'); return false; }
      if (!date) { toast.error('Expense date is required'); return false; }
      const res = await api.expenses.create({
        title, amount: parseFloat(amount), expense_date: date,
        category: document.getElementById('expCategory').value,
        description: document.getElementById('expDesc').value
      });
      toast.success(`Expense ${res.expense_no || res.expense?.expense_no || ''} submitted!`);
      loadMyExpenses();
      if (auth.isAdminOrHR()) { loadAllExpenses(); loadExpenseStats(); }
    }, 'Submit Expense');
}

async function deleteExpense(id) {
  if (!confirm('Cancel this expense request?')) return;
  try {
    await api.expenses.delete(id);
    toast.success('Expense cancelled.');
    loadMyExpenses();
  } catch(e) { toast.error(e.message); }
}
