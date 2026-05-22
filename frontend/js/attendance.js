function initAttendancePage() {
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

  // Show employee name in title if coming from profile
  const _empTitle = new URLSearchParams(window.location.search).get('emp');
  if (_empTitle) {
    api.employees.get(_empTitle).then(emp => {
      const h1 = document.querySelector('h1');
      if (h1) h1.innerHTML = '🕐 Attendance & Time Tracking — ' + emp.first_name + ' ' + emp.last_name;
      document.title = 'Attendance — ' + emp.first_name + ' ' + emp.last_name + ' — HRM Pro';
    }).catch(() => {});
  }

  if (auth.isAdminOrHR()) {
    document.getElementById('filterEmp').style.display = '';
    document.getElementById('markBtn').style.display = '';
    document.getElementById('addHolidayBtn').style.display = '';
        loadEmployeeFilter().then(() => {
      const urlEmp = new URLSearchParams(window.location.search).get('emp');
      if (urlEmp) {
        const sel = document.getElementById('filterEmp');
        if (sel) { sel.value = urlEmp; }
      }
      loadAttendance();
      loadHolidays();
    });
  } else {
    document.getElementById('markBtn').style.display = 'none';
    document.getElementById('addHolidayBtn').style.display = 'none';
    loadAttendance();
    loadHolidays();
  }
  loadMyStatus();
}

async function loadEmployeeFilter() {
  try {
    const data = await api.employees.list({ per_page: 200 });
    const sel = document.getElementById('filterEmp');
    data.employees.forEach(e => sel.insertAdjacentHTML('beforeend',
      `<option value="${e.id}">${e.first_name} ${e.last_name} (${e.employee_id})</option>`));
  } catch(e) {}
}

// ── Button state helpers ─────────────────────────────────────────────────────
function showCheckedOut() {
  document.getElementById('checkInBtn').style.display    = '';
  document.getElementById('checkOutBtn').style.display   = 'none';
  document.getElementById('breakStartBtn').style.display = 'none';
  document.getElementById('breakEndBtn').style.display   = 'none';
  stopBreakTimer();
}

function showCheckedIn() {
  document.getElementById('checkInBtn').style.display    = 'none';
  document.getElementById('checkOutBtn').style.display   = '';
  document.getElementById('breakStartBtn').style.display = '';
  document.getElementById('breakEndBtn').style.display   = 'none';
  stopBreakTimer();
}

function showOnBreak(breakStartTime) {
  document.getElementById('checkInBtn').style.display    = 'none';
  document.getElementById('checkOutBtn').style.display   = 'none';
  document.getElementById('breakStartBtn').style.display = 'none';
  document.getElementById('breakEndBtn').style.display   = '';
  startBreakTimer(breakStartTime);
}

function showDone() {
  document.getElementById('checkInBtn').style.display    = 'none';
  document.getElementById('checkOutBtn').style.display   = 'none';
  document.getElementById('breakStartBtn').style.display = 'none';
  document.getElementById('breakEndBtn').style.display   = 'none';
  stopBreakTimer();
}

// ── Load status card + set button states ────────────────────────────────────
async function loadMyStatus() {
  const statusEl = document.getElementById('myStatusText');
  const subEl    = document.getElementById('myStatusSub');
  try {
    const today = await api.attendance.today();
    const user  = auth.getUser();

    // Admins have no personal record — skip button logic
    if (auth.isAdminOrHR() && !user.employee_id) {
      if (statusEl) statusEl.textContent = 'Admin view — no personal attendance';
      if (subEl)    subEl.textContent = '';
      showDone(); // hide all personal buttons
      return;
    }

    const myRecord = user.employee_id
      ? today.find(r => r.employee_id === user.employee_id)
      : today[0];

    if (!myRecord || !myRecord.check_in) {
      if (statusEl) statusEl.textContent = 'Not checked in today';
      if (subEl)    subEl.textContent = new Date().toLocaleDateString('en-IN', {weekday:'long', day:'numeric', month:'long'});
      showCheckedOut();
      return;
    }

    // Has checked in
    if (statusEl) statusEl.textContent = `Today: ${myRecord.status.replace('_',' ').toUpperCase()} — Checked in at ${formatTime(myRecord.check_in)}`;

    if (myRecord.check_out) {
      // Fully checked out
      if (subEl) subEl.textContent = `Checked out at ${formatTime(myRecord.check_out)} | ${myRecord.working_hours?.toFixed(1)}h worked`;
      showDone();
      return;
    }

    // Still working — check break status
    try {
      const bs = await api.attendance.breakStatus();
      if (bs.on_break) {
        if (subEl) subEl.textContent = `☕ On break since ${bs.break_start}`;
        showOnBreak(bs.break_start);
      } else {
        let sub = 'Still working...';
        if (bs.break_minutes > 0) sub += ` | ☕ Break taken: ${bs.break_minutes} min`;
        if (subEl) subEl.textContent = sub;
        showCheckedIn();
      }
    } catch(e) {
      if (subEl) subEl.textContent = 'Still working...';
      showCheckedIn();
    }

  } catch(e) {
    if (statusEl) statusEl.textContent = 'Unable to load status';
    if (subEl)    subEl.textContent = '';
  }
}

// ── Check In / Out ───────────────────────────────────────────────────────────
async function checkIn() {
  try {
    const res = await api.attendance.checkIn();
    toast.success(`Checked in at ${res.time}`);
    showCheckedIn();
    loadMyStatus();
    loadAttendance();
  } catch(e) { toast.error(e.message); }
}

async function checkOut() {
  try {
    const res = await api.attendance.checkOut();
    toast.success(`Checked out. Worked ${res.hours?.toFixed(1)}h${res.break_minutes ? ' (break: ' + res.break_minutes + ' min)' : ''}`);
    showDone();
    loadMyStatus();
    loadAttendance();
  } catch(e) { toast.error(e.message); }
}

// ── Break ────────────────────────────────────────────────────────────────────
async function startBreak() {
  try {
    const res = await api.attendance.startBreak();
    toast.success(`☕ Break started at ${res.time}`);
    showOnBreak(res.time);
    const subEl = document.getElementById('myStatusSub');
    if (subEl) subEl.textContent = `☕ On break since ${res.time}`;
  } catch(e) { toast.error(e.message); }
}

async function endBreak() {
  try {
    const res = await api.attendance.endBreak();
    toast.success(`▶️ Resumed at ${res.time} — Break: ${res.break_minutes} min`);
    showCheckedIn();
    const subEl = document.getElementById('myStatusSub');
    if (subEl) subEl.textContent = `Still working... | ☕ Break taken: ${res.break_minutes} min`;
  } catch(e) { toast.error(e.message); }
}

// ── Break timer ──────────────────────────────────────────────────────────────
let _breakInterval = null;

function startBreakTimer(breakStartTime) {
  stopBreakTimer();
  const startedAt = new Date(`${new Date().toDateString()} ${breakStartTime}`);
  const subEl = document.getElementById('myStatusSub');
  _breakInterval = setInterval(() => {
    const elapsed = Math.floor((new Date() - startedAt) / 1000);
    const m = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const s = (elapsed % 60).toString().padStart(2, '0');
    if (subEl) subEl.textContent = `☕ On break — ${m}:${s}`;
  }, 1000);
}

function stopBreakTimer() {
  if (_breakInterval) { clearInterval(_breakInterval); _breakInterval = null; }
}

// ── Attendance table ─────────────────────────────────────────────────────────
async function loadAttendance() {
  const month  = document.getElementById('filterMonth').value;
  const year   = document.getElementById('filterYear').value;
  const empId  = document.getElementById('filterEmp').value;
  const params = { month, year, per_page: 100 };

  // Employees are always locked to their own records
  if (!auth.isAdminOrHR()) {
    const user = auth.getUser();
    if (user?.employee_id) params.employee_id = user.employee_id;
  } else {
    if (empId) params.employee_id = empId;
  }
  const container = document.getElementById('attendanceTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const [data, summary] = await Promise.all([
      api.attendance.list(params),
      api.attendance.summary({ month, year, ...(empId ? { employee_id: empId } : {}) })
    ]);
    renderAttendanceTable(data.attendance, container);
    renderSummaryStats(summary);
    renderMonthlySummary(summary);
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

function renderAttendanceTable(records, container) {
  if (!records.length) { renderEmpty(container, 'No attendance records', '🕐'); return; }
  const isHR = auth.isAdminOrHR();
  container.innerHTML = `<table class="table"><thead><tr>
    ${isHR ? '<th>Employee</th>' : ''}
    <th>Date</th><th>Check In</th><th>Check Out</th><th>Status</th><th>Hours</th><th>OT</th>
    ${isHR ? '<th>Actions</th>' : ''}
  </tr></thead><tbody>
    ${records.map(r => `<tr>
      ${isHR ? `<td><strong>${r.employee_name||'—'}</strong></td>` : ''}
      <td>${formatDate(r.date)}</td>
      <td><span class="badge badge-info">${formatTime(r.check_in)}</span></td>
      <td><span class="badge badge-purple">${formatTime(r.check_out)}</span></td>
      <td>${getStatusBadge(r.status === 'late' ? 'present' : r.status)}</td>
      <td>${r.working_hours ? r.working_hours.toFixed(1) + 'h' : '—'}</td>
      <td>${r.overtime_hours > 0 ? `<span class="text-warning fw-bold">+${r.overtime_hours.toFixed(1)}h</span>` : '—'}</td>
      ${isHR ? `<td><button class="btn btn-sm btn-secondary" onclick="editAttendance(${r.id})">✏️</button></td>` : ''}
    </tr>`).join('')}
  </tbody></table>`;
}

function renderSummaryStats(s) {
  document.getElementById('statPresent').textContent = s.present || 0;
  document.getElementById('statAbsent').textContent = s.absent || 0;
  document.getElementById('statHours').textContent = (s.working_hours || 0).toFixed(1) + 'h';
  document.getElementById('statOvertime').textContent = (s.overtime_hours || 0).toFixed(1) + 'h';
}

function renderMonthlySummary(s) {
  const el = document.getElementById('monthlySummary');
  // working_days not returned by backend — calculate from total attendance records
  const workingDays = s.total || 0;
  const pct = workingDays > 0 ? Math.round((s.present / workingDays) * 100) : 0;
  el.innerHTML = `
    <div style="margin-bottom:12px">
      <div class="d-flex justify-between mb-1"><span style="font-size:12px">Attendance Rate</span><strong>${pct}%</strong></div>
      <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(pct,100)}%"></div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px">
      <div style="padding:10px;background:var(--bg);border-radius:8px">
        <div class="text-muted" style="font-size:11px">Working Days</div>
        <strong>${workingDays}</strong>
      </div>
      <div style="padding:10px;background:var(--bg);border-radius:8px">
        <div class="text-muted" style="font-size:11px">Present Days</div>
        <strong>${s.present || 0}</strong>
      </div>
      <div style="padding:10px;background:var(--bg);border-radius:8px">
        <div class="text-muted" style="font-size:11px">Total Hours</div>
        <strong>${(s.working_hours || 0).toFixed(1)}h</strong>
      </div>
      <div style="padding:10px;background:var(--bg);border-radius:8px">
        <div class="text-muted" style="font-size:11px">Overtime</div>
        <strong>${(s.overtime_hours || 0).toFixed(1)}h</strong>
      </div>
    </div>`;
}

async function loadHolidays() {
  try {
    const year = document.getElementById('filterYear').value;
    const holidays = await api.attendance.holidays(year);
    const el = document.getElementById('holidaysList');
    if (!holidays.length) { el.innerHTML = '<p class="text-muted" style="padding:12px">No holidays defined</p>'; return; }
    el.innerHTML = `<table class="table"><thead><tr><th>Date</th><th>Holiday</th><th>Type</th></tr></thead>
      <tbody>${holidays.map(h => `<tr>
        <td style="font-size:12px">${formatDate(h.date)}</td>
        <td style="font-size:12px"><strong>${h.name}</strong></td>
        <td>${getStatusBadge(h.type)}</td>
      </tr>`).join('')}</tbody></table>`;
  } catch(e) {}
}

function showMarkAttendance() {
  modal.show('Mark Attendance', `
    <div class="form-group"><label class="form-label">Employee <span class="required">*</span></label>
      <select class="form-control" id="ma_emp"><option value="">Select employee...</option></select></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Date <span class="required">*</span></label>
        <input class="form-control" type="date" id="ma_date" value="${new Date().toISOString().split('T')[0]}"></div>
      <div class="form-group"><label class="form-label">Status</label>
        <select class="form-control" id="ma_status">
          <option value="present">Present</option><option value="absent">Absent</option>
          <option value="late">Late</option><option value="half_day">Half Day</option>
          <option value="on_leave">On Leave</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Check In</label>
        <input class="form-control" type="time" id="ma_in" value="09:00"></div>
      <div class="form-group"><label class="form-label">Check Out</label>
        <input class="form-control" type="time" id="ma_out" value="18:00"></div>
    </div>
    <div class="form-group"><label class="form-label">Notes</label>
      <input class="form-control" id="ma_notes" placeholder="Optional notes"></div>`, async () => {
    const emp = document.getElementById('ma_emp').value;
    const date = document.getElementById('ma_date').value;
    if (!emp || !date) { toast.error('Employee and date are required'); return false; }
    await api.attendance.mark({
      employee_id: parseInt(emp), date,
      status: document.getElementById('ma_status').value,
      check_in: document.getElementById('ma_in').value,
      check_out: document.getElementById('ma_out').value,
      notes: document.getElementById('ma_notes').value,
    });
    toast.success('Attendance marked!');
    loadAttendance();
  }, 'Mark Attendance');
  api.employees.list({ per_page: 200 }).then(data => {
    const sel = document.getElementById('ma_emp');
    if (sel) data.employees.forEach(e =>
      sel.insertAdjacentHTML('beforeend', `<option value="${e.id}">${e.first_name} ${e.last_name}</option>`));
  });
}

async function editAttendance(id) {
  try {
    const r = await api.attendance.get(id);
    if (!r) { toast.error('Record not found'); return; }
    modal.show('Edit Attendance', `
      <div class="form-row">
        <div class="form-group"><label class="form-label">Status</label>
          <select class="form-control" id="ea_status">
            <option value="present" ${r.status==='present'?'selected':''}>Present</option>
            <option value="absent" ${r.status==='absent'?'selected':''}>Absent</option>
            <option value="late" ${r.status==='late'?'selected':''}>Late</option>
            <option value="half_day" ${r.status==='half_day'?'selected':''}>Half Day</option>
            <option value="on_leave" ${r.status==='on_leave'?'selected':''}>On Leave</option>
          </select></div>
        <div class="form-group"><label class="form-label">Notes</label>
          <input class="form-control" id="ea_notes" value="${r.notes||''}"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Check In</label>
          <input class="form-control" type="time" id="ea_in" value="${r.check_in||''}"></div>
        <div class="form-group"><label class="form-label">Check Out</label>
          <input class="form-control" type="time" id="ea_out" value="${r.check_out||''}"></div>
      </div>`,
      async () => {
        await api.attendance.update(id, {
          status: document.getElementById('ea_status').value,
          notes: document.getElementById('ea_notes').value,
          check_in: document.getElementById('ea_in').value || null,
          check_out: document.getElementById('ea_out').value || null,
        });
        toast.success('Attendance updated!');
        loadAttendance();
      }, 'Save Changes');
  } catch(e) { toast.error('Failed to load attendance record'); }
}

function showAddHoliday() {
  modal.show('Add Holiday', `
    <div class="form-group"><label class="form-label">Holiday Name <span class="required">*</span></label>
      <input class="form-control" id="h_name" placeholder="e.g. Diwali"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Date <span class="required">*</span></label>
        <input class="form-control" type="date" id="h_date"></div>
      <div class="form-group"><label class="form-label">Type</label>
        <select class="form-control" id="h_type">
          <option value="national">National</option>
          <option value="optional">Optional</option>
          <option value="regional">Regional</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">Description</label>
      <input class="form-control" id="h_desc" placeholder="Optional description"></div>`, async () => {
    const name = document.getElementById('h_name').value;
    const date = document.getElementById('h_date').value;
    if (!name || !date) { toast.error('Name and date are required'); return false; }
    await api.attendance.createHoliday({ name, date, type: document.getElementById('h_type').value, description: document.getElementById('h_desc').value });
    toast.success('Holiday added!');
    loadHolidays();
  });
}