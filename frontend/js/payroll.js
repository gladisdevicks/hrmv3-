function initPayrollPage() {
  // Show employee name in title if coming from profile
  const _empTitle = new URLSearchParams(window.location.search).get('emp');
  if (_empTitle) {
    api.employees.get(_empTitle).then(emp => {
      const h1 = document.querySelector('h1');
      if (h1) h1.innerHTML = '💰 Payroll Management — ' + emp.first_name + ' ' + emp.last_name;
      document.title = 'Payroll Management — ' + emp.first_name + ' ' + emp.last_name + ' — HRM Pro';
    }).catch(() => {});
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const yearSel = document.getElementById('filterYear');
  yearSel.innerHTML = '';
  for (let y = currentYear; y >= currentYear - 3; y--) {
    const opt = document.createElement('option');
    opt.value = y; opt.textContent = y;
    yearSel.appendChild(opt);
  }
  document.getElementById('filterMonth').value = now.getMonth() + 1;
  document.getElementById('filterYear').value = currentYear;
  if (!auth.isAdminOrHR()) {
    document.getElementById('hrActions').style.display = 'none';
    document.getElementById('filterStatus').style.display = 'none';
  }
  loadPayroll();
  if (auth.isAdminOrHR()) loadPayrollStats();
}

async function loadPayrollStats() {
  const month = document.getElementById('filterMonth').value;
  const year = document.getElementById('filterYear').value;
  const urlEmp = new URLSearchParams(window.location.search).get('emp');
  try {
    const s = await api.payroll.summary({ month, year, ...(urlEmp ? {employee_id: urlEmp} : {}) });
    document.getElementById('payrollStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon purple">👥</div><div><div class="stat-value">${s.total_employees}</div><div class="stat-label">Employees</div></div></div>
      <div class="stat-card"><div class="stat-icon green">💰</div><div><div class="stat-value">${formatCurrency(s.total_gross)}</div><div class="stat-label">Total Gross</div></div></div>
      <div class="stat-card"><div class="stat-icon blue">💵</div><div><div class="stat-value">${formatCurrency(s.total_net)}</div><div class="stat-label">Total Net Payable</div></div></div>
      <div class="stat-card"><div class="stat-icon orange">🏦</div><div><div class="stat-value">${s.paid}/${s.total_employees}</div><div class="stat-label">Paid</div></div></div>`;
  } catch(e) {}
}

async function loadPayroll() {
  const params = {
    month: document.getElementById('filterMonth').value,
    year: document.getElementById('filterYear').value,
    status: document.getElementById('filterStatus').value,
  };
  // Filter by employee from URL ?emp=
  const urlEmp = new URLSearchParams(window.location.search).get('emp');
  if (urlEmp) params.employee_id = urlEmp;
  Object.keys(params).forEach(k => !params[k] && delete params[k]);
  const container = document.getElementById('payrollTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const data = await api.payroll.list(params);
    document.getElementById('payrollCount').textContent = `${data.total} records`;
    if (!data.payroll.length) { renderEmpty(container, 'No payroll records found', '💰'); return; }
    const isHR = auth.isAdminOrHR();
    container.innerHTML = `<div class="table-responsive"><table class="table">
      <thead><tr>
        ${isHR ? '<th>Employee</th><th>Department</th>' : ''}
        <th>Month/Year</th><th>Gross</th><th>Deductions</th><th>Net Pay</th><th>Status</th><th>Actions</th>
      </tr></thead>
      <tbody>${data.payroll.map(p => `<tr>
        ${isHR ? `<td>
          <div class="fw-bold">${p.employee_name}</div>
          <div style="font-size:11px;color:var(--text-muted)">${p.employee_code}</div>
        </td><td>${p.department||'—'}</td>` : ''}
        <td>${new Date(p.year, p.month-1).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</td>
        <td>${formatCurrency(p.gross_salary)}</td>
        <td class="text-danger">-${formatCurrency(p.total_deductions)}</td>
        <td><strong class="text-success">${formatCurrency(p.net_salary)}</strong></td>
        <td>${getStatusBadge(p.status)}</td>
        <td><div class="d-flex gap-1">
          <button class="btn btn-sm btn-secondary" onclick="viewPayslip(${p.id})">📄 Payslip</button>
          ${isHR && p.status !== 'paid' ? `<button class="btn btn-sm btn-success" onclick="markPaid(${p.id})">💳 Pay</button>` : ''}
        </div></td>
      </tr>`).join('')}
      </tbody>
    </table></div>`;
    if (auth.isAdminOrHR()) loadPayrollStats();
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

function showProcessPayroll() {
  const now = new Date();
  modal.show('Process Payroll', `
    <div style="background:var(--gradient-soft);padding:14px;border-radius:8px;margin-bottom:16px">
      <p style="font-size:13px;color:var(--primary);font-weight:600">⚠️ This will calculate and process payroll for selected month. Existing processed records will not be overwritten.</p>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Month <span class="required">*</span></label>
        <select class="form-control" id="pp_month">
          ${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${i+1===now.getMonth()+1?'selected':''}>${new Date(2000,i).toLocaleDateString('en-IN',{month:'long'})}</option>`).join('')}
        </select></div>
      <div class="form-group"><label class="form-label">Year <span class="required">*</span></label>
        <select class="form-control" id="pp_year">
          <option value="${now.getFullYear()}">${now.getFullYear()}</option>
          <option value="${now.getFullYear()-1}">${now.getFullYear()-1}</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">Process For</label>
      <select class="form-control" id="pp_scope">
        <option value="all">All Active Employees</option>
        <option value="specific">Specific Employees</option>
      </select></div>
    <p style="font-size:12px;color:var(--text-muted)">Payroll will be calculated based on: basic salary structure, attendance for the month, PF (12%), ESI (0.75% if ≤21k), Professional Tax (₹200), TDS estimation.</p>`,
    async () => {
      const month = parseInt(document.getElementById('pp_month').value);
      const year = parseInt(document.getElementById('pp_year').value);
      const res = await api.payroll.process({ month, year });
      toast.success(`Payroll processed for ${res.payroll?.length || 0} employees!`);
      loadPayroll(); loadPayrollStats();
    }, 'Process Payroll');
}

async function viewPayslip(id) {
  try {
    const p = await api.payroll.payslip(id);
    modal.show(`Payslip — ${new Date(p.year, p.month-1).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}`, `
      <div style="font-family:'Courier New',monospace;background:#fff;padding:20px;border:2px solid var(--border);border-radius:8px">
        <div style="text-align:center;margin-bottom:16px;padding-bottom:12px;border-bottom:2px dashed var(--border)">
          ${(()=>{ const s=JSON.parse(localStorage.getItem('hrm_admin_settings')||'{}');
            const logo = s.company_logo ? `<img src="${s.company_logo}" style="height:48px;object-fit:contain;display:block;margin:0 auto 6px">` : '';
            const name = s.company_name || 'HRM Pro';
            return logo + `<h2 style="font-size:18px;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin:0">${name}</h2>`;
          })()}
          <div style="font-size:12px;color:var(--text-muted);margin-top:4px">SALARY SLIP</div>
          <div style="font-size:13px;font-weight:700">${new Date(p.year, p.month-1).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;font-size:12px">
          <div><strong>Employee:</strong> ${p.employee_name}</div>
          <div><strong>Emp Code:</strong> ${p.employee_code}</div>
          <div><strong>Department:</strong> ${p.department||'—'}</div>
          <div><strong>Payment Mode:</strong> ${p.payment_mode||'Bank Transfer'}</div>
          <div><strong>Working Days:</strong> ${p.working_days}</div>
          <div><strong>Present Days:</strong> ${p.present_days}</div>
        </div>
        <table style="width:100%;font-size:12px;border-collapse:collapse">
          <tr style="background:var(--gradient);color:white">
            <th style="padding:8px;text-align:left">Earnings</th><th style="padding:8px;text-align:right">Amount</th>
            <th style="padding:8px;text-align:left">Deductions</th><th style="padding:8px;text-align:right">Amount</th>
          </tr>
          <tr><td style="padding:6px">Basic Salary</td><td style="padding:6px;text-align:right">${formatCurrency(p.basic)}</td>
            <td style="padding:6px">PF (Employee)</td><td style="padding:6px;text-align:right">${formatCurrency(p.pf_deduction)}</td></tr>
          <tr style="background:var(--bg)"><td style="padding:6px">HRA</td><td style="padding:6px;text-align:right">${formatCurrency(p.hra)}</td>
            <td style="padding:6px">ESI</td><td style="padding:6px;text-align:right">${formatCurrency(p.esi_deduction)}</td></tr>
          <tr><td style="padding:6px">Transport</td><td style="padding:6px;text-align:right">${formatCurrency(p.transport)}</td>
            <td style="padding:6px">Professional Tax</td><td style="padding:6px;text-align:right">${formatCurrency(p.professional_tax)}</td></tr>
          <tr style="background:var(--bg)"><td style="padding:6px">Medical</td><td style="padding:6px;text-align:right">${formatCurrency(p.medical)}</td>
            <td style="padding:6px">TDS</td><td style="padding:6px;text-align:right">${formatCurrency(p.tds)}</td></tr>
          <tr><td style="padding:6px">Special Allowance</td><td style="padding:6px;text-align:right">${formatCurrency(p.special_allowance)}</td>
            <td style="padding:6px">Other Deductions</td><td style="padding:6px;text-align:right">${formatCurrency(p.other_deductions)}</td></tr>
          <tr style="background:var(--gradient);color:white;font-weight:700">
            <td style="padding:8px">Gross Salary</td><td style="padding:8px;text-align:right">${formatCurrency(p.gross_salary)}</td>
            <td style="padding:8px">Total Deductions</td><td style="padding:8px;text-align:right">${formatCurrency(p.total_deductions)}</td>
          </tr>
        </table>
        <div style="margin-top:12px;padding:12px;background:var(--gradient-soft);border-radius:8px;text-align:center">
          <div style="font-size:12px;color:var(--text-muted)">NET SALARY PAYABLE</div>
          <div style="font-size:28px;font-weight:900;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${formatCurrency(p.net_salary)}</div>
        </div>
        <div style="margin-top:12px;font-size:11px;color:var(--text-muted);text-align:center">Status: ${p.status.toUpperCase()} ${p.paid_at ? '| Paid on '+formatDate(p.paid_at) : ''}</div>
        ${auth.isAdminOrHR() ? `<div style="text-align:center;margin-top:12px">
          <button class="btn btn-secondary" onclick="modal.hide(); setTimeout(()=>editPayroll(${p.id}), 100);" style="font-size:13px">
            ✏️ Edit This Payroll
          </button>
        </div>` : ''}
      </div>`, () => { window.print(); return false; }, '🖨️ Print');
  } catch(e) { toast.error('Failed to load payslip'); }
}


async function editPayroll(id) {
  try {
    const p = await api.payroll.payslip(id);
    modal.show(`✏️ Edit Payroll — ${p.employee_name}`, `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div style="grid-column:1/-1;background:var(--bg);padding:10px;border-radius:8px;font-size:12px">
          <strong>${p.employee_name}</strong> | ${p.department||''} | Working Days: ${p.working_days} | Present: ${p.present_days}
        </div>
        <div style="grid-column:1/-1;font-weight:700;color:var(--text-muted);font-size:11px;padding-top:4px">EARNINGS</div>
        <div class="form-group">
          <label class="form-label">Basic Salary</label>
          <input class="form-control" type="number" id="ep_basic" value="${p.basic}">
        </div>
        <div class="form-group">
          <label class="form-label">HRA</label>
          <input class="form-control" type="number" id="ep_hra" value="${p.hra}">
        </div>
        <div class="form-group">
          <label class="form-label">Transport</label>
          <input class="form-control" type="number" id="ep_transport" value="${p.transport}">
        </div>
        <div class="form-group">
          <label class="form-label">Medical</label>
          <input class="form-control" type="number" id="ep_medical" value="${p.medical}">
        </div>
        <div class="form-group">
          <label class="form-label">Special Allowance</label>
          <input class="form-control" type="number" id="ep_special" value="${p.special_allowance}">
        </div>
        <div class="form-group">
          <label class="form-label">Bonus / Other Earnings</label>
          <input class="form-control" type="number" id="ep_other_earn" value="${p.other_earnings||0}">
        </div>
        <div style="grid-column:1/-1;font-weight:700;color:var(--text-muted);font-size:11px;border-top:1px solid var(--border);padding-top:8px">DEDUCTIONS</div>
        <div class="form-group">
          <label class="form-label">PF Deduction</label>
          <input class="form-control" type="number" id="ep_pf" value="${p.pf_deduction}">
        </div>
        <div class="form-group">
          <label class="form-label">ESI</label>
          <input class="form-control" type="number" id="ep_esi" value="${p.esi_deduction}">
        </div>
        <div class="form-group">
          <label class="form-label">Professional Tax</label>
          <input class="form-control" type="number" id="ep_pt" value="${p.professional_tax}">
        </div>
        <div class="form-group">
          <label class="form-label">TDS</label>
          <input class="form-control" type="number" id="ep_tds" value="${p.tds}">
        </div>
        <div class="form-group">
          <label class="form-label">Other Deductions (Absent/LOP)</label>
          <input class="form-control" type="number" id="ep_other_ded" value="${p.other_deductions||0}">
        </div>
        <div class="form-group">
          <label class="form-label">Payment Mode</label>
          <select class="form-control" id="ep_mode">
            <option value="bank_transfer" ${p.payment_mode==='bank_transfer'?'selected':''}>Bank Transfer</option>
            <option value="cash" ${p.payment_mode==='cash'?'selected':''}>Cash</option>
            <option value="cheque" ${p.payment_mode==='cheque'?'selected':''}>Cheque</option>
          </select>
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label class="form-label">Remarks</label>
          <textarea class="form-control" id="ep_remarks" rows="2">${p.remarks||''}</textarea>
        </div>
        <div style="grid-column:1/-1;background:var(--bg);padding:12px;border-radius:8px;font-size:13px" id="ep_preview">
          Gross = ₹<span id="prev_gross">0</span> &nbsp;|&nbsp;
          Deductions = ₹<span id="prev_ded">0</span> &nbsp;|&nbsp;
          <strong>Net = ₹<span id="prev_net">0</span></strong>
        </div>
      </div>`, async () => {
      const basic      = parseFloat(document.getElementById('ep_basic').value)||0;
      const hra        = parseFloat(document.getElementById('ep_hra').value)||0;
      const transport  = parseFloat(document.getElementById('ep_transport').value)||0;
      const medical    = parseFloat(document.getElementById('ep_medical').value)||0;
      const special    = parseFloat(document.getElementById('ep_special').value)||0;
      const other_earn = parseFloat(document.getElementById('ep_other_earn').value)||0;
      const pf         = parseFloat(document.getElementById('ep_pf').value)||0;
      const esi        = parseFloat(document.getElementById('ep_esi').value)||0;
      const pt         = parseFloat(document.getElementById('ep_pt').value)||0;
      const tds        = parseFloat(document.getElementById('ep_tds').value)||0;
      const other_ded  = parseFloat(document.getElementById('ep_other_ded').value)||0;
      const gross      = basic + hra + transport + medical + special + other_earn;
      const total_ded  = pf + esi + pt + tds + other_ded;
      const net        = gross - total_ded;
      await api.payroll.updateFull(id, {
        basic, hra, transport, medical,
        special_allowance: special,
        other_earnings: other_earn,
        pf_deduction: pf,
        esi_deduction: esi,
        professional_tax: pt,
        tds, other_deductions: other_ded,
        gross_salary: gross,
        total_deductions: total_ded,
        net_salary: net,
        payment_mode: document.getElementById('ep_mode').value,
        remarks: document.getElementById('ep_remarks').value,
      });
      toast.success('Payroll updated successfully!');
      loadPayroll();
    }, 'Save Changes');

    // Live preview update
    setTimeout(() => {
      ['ep_basic','ep_hra','ep_transport','ep_medical','ep_special',
       'ep_other_earn','ep_pf','ep_esi','ep_pt','ep_tds','ep_other_ded'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', _updatePayrollPreview);
      });
      _updatePayrollPreview();
    }, 200);

  } catch(e) { toast.error('Failed to load payroll: ' + e.message); }
}

function _updatePayrollPreview() {
  const v = id => parseFloat(document.getElementById(id)?.value)||0;
  const gross = v('ep_basic')+v('ep_hra')+v('ep_transport')+v('ep_medical')+v('ep_special')+v('ep_other_earn');
  const ded   = v('ep_pf')+v('ep_esi')+v('ep_pt')+v('ep_tds')+v('ep_other_ded');
  const net   = gross - ded;
  const fmt = n => n.toLocaleString('en-IN');
  const pg = document.getElementById('prev_gross');
  const pd = document.getElementById('prev_ded');
  const pn = document.getElementById('prev_net');
  if(pg) pg.textContent = fmt(gross);
  if(pd) pd.textContent = fmt(ded);
  if(pn) { pn.textContent = fmt(net); pn.style.color = net < 0 ? 'red' : 'green'; }
}

async function markPaid(id) {
  if (!confirm('Mark this payroll as paid?')) return;
  try {
    await api.payroll.update(id, { status: 'paid' });
    toast.success('Marked as paid!');
    loadPayroll(); loadPayrollStats();
  } catch(e) { toast.error(e.message); }
}

async function showSummary() {
  const month = document.getElementById('filterMonth').value;
  const year = document.getElementById('filterYear').value;
  const s = await api.payroll.summary({ month, year });
  modal.show(`Payroll Summary — ${new Date(year, month-1).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}`, `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div style="text-align:center;padding:20px;background:var(--gradient-soft);border-radius:12px">
        <div class="text-muted" style="font-size:12px">Total Employees</div>
        <div style="font-size:32px;font-weight:800">${s.total_employees}</div>
      </div>
      <div style="text-align:center;padding:20px;background:rgba(16,185,129,0.1);border-radius:12px">
        <div class="text-muted" style="font-size:12px">Net Payable</div>
        <div style="font-size:28px;font-weight:800;color:var(--success)">${formatCurrency(s.total_net)}</div>
      </div>
      <div style="text-align:center;padding:20px;background:rgba(59,130,246,0.1);border-radius:12px">
        <div class="text-muted" style="font-size:12px">Gross Salary</div>
        <div style="font-size:24px;font-weight:800;color:var(--info)">${formatCurrency(s.total_gross)}</div>
      </div>
      <div style="text-align:center;padding:20px;background:rgba(239,68,68,0.1);border-radius:12px">
        <div class="text-muted" style="font-size:12px">Total Deductions</div>
        <div style="font-size:24px;font-weight:800;color:var(--danger)">${formatCurrency(s.total_deductions)}</div>
      </div>
    </div>
    <div style="margin-top:16px;padding:14px;background:var(--bg);border-radius:8px;display:flex;justify-content:space-between">
      <span>Paid: <strong style="color:var(--success)">${s.paid}</strong></span>
      <span>Pending: <strong style="color:var(--warning)">${s.pending}</strong></span>
    </div>`, () => false, 'Close');
}

async function exportPayroll() {
  try {
    const month = document.getElementById('filterMonth').value;
    const year = document.getElementById('filterYear').value;
    const data = await api.payroll.list({ month, year, per_page: 1000 });
    const headers = ['Employee','Code','Department','Month','Year','Gross','Deductions','Net','Status'];
    const rows = data.payroll.map(p => [
      p.employee_name, p.employee_code, p.department||'',
      p.month, p.year, p.gross_salary, p.total_deductions, p.net_salary, p.status
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `payroll_${year}_${month}.csv`;
    a.click();
    toast.success('Exported!');
  } catch(e) { toast.error('Export failed'); }
}