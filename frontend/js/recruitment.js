let recDepartments = [], recJobs = [];

async function initRecruitmentPage() {
  if (!auth.requireRole('admin', 'hr')) return;
  recDepartments = await api.employees.departments();
  loadPipelineStats();
  loadJobs();
}

async function loadPipelineStats() {
  try {
    const p = await api.recruitment.pipeline();
    document.getElementById('pipelineStats').innerHTML = `
      <div class="stats-grid" style="grid-template-columns:repeat(5,1fr);margin-bottom:0">
        <div class="stat-card"><div class="stat-icon blue">💼</div><div><div class="stat-value">${p.open_jobs}</div><div class="stat-label">Open Positions</div></div></div>
        <div class="stat-card"><div class="stat-icon purple">📋</div><div><div class="stat-value">${p.total_applications}</div><div class="stat-label">Total Applicants</div></div></div>
        <div class="stat-card"><div class="stat-icon orange">🔄</div><div><div class="stat-value">${p.pipeline?.interview_scheduled||0}</div><div class="stat-label">Interviews</div></div></div>
        <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-value">${p.total_hired}</div><div class="stat-label">Hired</div></div></div>
        <div class="stat-card"><div class="stat-icon pink">📈</div><div><div class="stat-value">${p.conversion_rate}%</div><div class="stat-label">Conversion Rate</div></div></div>
      </div>`;
  } catch(e) {}
}

function switchRecTab(tab, btn) {
  document.querySelectorAll('[id^="rec-tab-"]').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`rec-tab-${tab}`).classList.add('active');
  if (btn) btn.classList.add('active');
  if (tab === 'applications') loadApplications();
  else if (tab === 'pipeline') loadPipelineChart();
  else loadJobs();
}

async function loadJobs() {
  const params = { status: document.getElementById('filterJobStatus').value };
  Object.keys(params).forEach(k => !params[k] && delete params[k]);
  const container = document.getElementById('jobsGrid');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const data = await api.recruitment.jobs(params);
    recJobs = data.jobs;
    // Populate app filter
    const appJobSel = document.getElementById('filterAppJob');
    appJobSel.innerHTML = '<option value="">All Jobs</option>' + data.jobs.map(j => `<option value="${j.id}">${j.title}</option>`).join('');
    if (!data.jobs.length) { renderEmpty(container, 'No job postings found', '💼'); return; }
    container.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px">
      ${data.jobs.map(j => `
        <div class="card" style="transition:transform 0.2s" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform=''">
          <div class="card-body">
            <div class="d-flex justify-between align-center mb-2">
              ${getStatusBadge(j.status)}
              <span class="badge badge-gray">${j.job_type.replace('_',' ')}</span>
            </div>
            <h3 style="font-size:15px;font-weight:700;margin-bottom:6px">${j.title}</h3>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">
              🏢 ${j.department_name||'—'} &nbsp;|&nbsp; 📍 ${j.location||'—'}
            </div>
            <div style="font-size:12px;margin-bottom:12px">
              📅 ${j.experience_min}-${j.experience_max} yrs exp &nbsp;|&nbsp; 👤 ${j.openings} opening${j.openings>1?'s':''}
            </div>
            ${j.salary_min && j.salary_max ? `<div style="font-size:12px;color:var(--success);margin-bottom:10px">💰 ${formatCurrency(j.salary_min)} – ${formatCurrency(j.salary_max)}</div>` : ''}
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:12px">
              Deadline: ${formatDate(j.deadline)} &nbsp;|&nbsp; ${j.application_count} applicants
            </div>
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-secondary w-100" onclick="viewJobApplications(${j.id},'${j.title}')">👥 Candidates (${j.application_count})</button>
              ${auth.isAdminOrHR() ? `<button class="btn btn-sm btn-outline" onclick="editJob(${j.id})">✏️</button>` : ''}
            </div>
          </div>
        </div>`).join('')}
    </div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function loadApplications(jobId = null) {
  const params = {
    job_id: jobId || document.getElementById('filterAppJob').value,
    status: document.getElementById('filterAppStatus').value,
    search: document.getElementById('appSearch').value,
  };
  Object.keys(params).forEach(k => !params[k] && delete params[k]);
  const container = document.getElementById('applicationsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const data = await api.recruitment.applications(params);
    if (!data.applications.length) { renderEmpty(container, 'No applications found', '📋'); return; }
    container.innerHTML = `<table class="table"><thead><tr>
      <th>Candidate</th><th>Job</th><th>Experience</th><th>CTC</th><th>Notice</th><th>Applied</th><th>Status</th><th>Actions</th>
    </tr></thead><tbody>
    ${data.applications.map(a => `<tr>
      <td>
        <div class="fw-bold">${a.candidate_name}</div>
        <div style="font-size:11px;color:var(--text-muted)">${a.candidate_email}</div>
        ${a.current_company ? `<div style="font-size:11px;color:var(--text-muted)">@ ${a.current_company}</div>` : ''}
      </td>
      <td style="font-size:12px">${a.job_title||'—'}</td>
      <td>${a.experience_years}y</td>
      <td style="font-size:12px">
        ${a.current_ctc ? formatCurrency(a.current_ctc) : '—'}<br>
        <span style="color:var(--success)">${a.expected_ctc ? '→'+formatCurrency(a.expected_ctc) : ''}</span>
      </td>
      <td>${a.notice_period ? a.notice_period+'d' : '—'}</td>
      <td style="font-size:12px">${formatDate(a.applied_at)}</td>
      <td>${getStatusBadge(a.status)}</td>
      <td><div class="d-flex gap-1">
        <button class="btn btn-sm btn-secondary" onclick="viewApplication(${a.id})">👁</button>
        ${auth.isAdminOrHR() ? `<button class="btn btn-sm btn-outline" onclick="updateAppStatus(${a.id})">✏️</button>` : ''}
      </div></td>
    </tr>`).join('')}</tbody></table>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:16px">${e.message}</p>`; }
}

function viewJobApplications(jobId, title) {
  switchRecTab('applications', document.querySelectorAll('.tab-btn')[1]);
  document.getElementById('filterAppJob').value = jobId;
  loadApplications(jobId);
}

async function loadPipelineChart() {
  try {
    const p = await api.recruitment.pipeline();
    const stages = ['applied','screening','interview_scheduled','interviewed','shortlisted','offered','hired','rejected'];
    const labels = ['Applied','Screening','Interview Sched.','Interviewed','Shortlisted','Offered','Hired','Rejected'];
    const data = stages.map(s => p.pipeline[s] || 0);
    const colors = ['#7C3AED','#3B82F6','#F59E0B','#10B981','#EC4899','#8B5CF6','#059669','#EF4444'];
    const ctx = document.getElementById('pipelineChart').getContext('2d');
    new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderRadius: 6 }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
    document.getElementById('pipelineSummary').innerHTML = stages.map((s,i) => `
      <div class="d-flex justify-between align-center" style="padding:10px 0;border-bottom:1px solid var(--border)">
        <span style="font-size:13px">${labels[i]}</span>
        <div class="d-flex align-center gap-2">
          <div style="width:80px;height:8px;background:var(--border);border-radius:4px;overflow:hidden">
            <div style="width:${p.total_applications?Math.round(data[i]/p.total_applications*100):0}%;height:100%;background:${colors[i]};border-radius:4px"></div>
          </div>
          <strong style="font-size:13px;min-width:30px;text-align:right">${data[i]}</strong>
        </div>
      </div>`).join('');
  } catch(e) {}
}

async function showAddJob() {
  modal.show('Post New Job', `
    <div class="form-group"><label class="form-label">Job Title <span class="required">*</span></label>
      <input class="form-control" id="jb_title" placeholder="e.g. Senior Software Engineer"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Department</label>
        <select class="form-control" id="jb_dept">
          <option value="">Select Department</option>
          ${recDepartments.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}
        </select></div>
      <div class="form-group"><label class="form-label">Job Type</label>
        <select class="form-control" id="jb_type">
          <option value="full_time">Full Time</option><option value="part_time">Part Time</option>
          <option value="contract">Contract</option><option value="internship">Internship</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Location</label>
        <input class="form-control" id="jb_loc" placeholder="e.g. Bangalore, Remote"></div>
      <div class="form-group"><label class="form-label">Openings</label>
        <input class="form-control" type="number" id="jb_openings" value="1" min="1"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Min Experience (years)</label>
        <input class="form-control" type="number" id="jb_exp_min" value="0"></div>
      <div class="form-group"><label class="form-label">Max Experience (years)</label>
        <input class="form-control" type="number" id="jb_exp_max" value="5"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Min Salary (₹/yr)</label>
        <input class="form-control" type="number" id="jb_sal_min" placeholder="e.g. 600000"></div>
      <div class="form-group"><label class="form-label">Max Salary (₹/yr)</label>
        <input class="form-control" type="number" id="jb_sal_max" placeholder="e.g. 1200000"></div>
    </div>
    <div class="form-group"><label class="form-label">Application Deadline</label>
      <input class="form-control" type="date" id="jb_deadline"></div>
    <div class="form-group"><label class="form-label">Job Description</label>
      <textarea class="form-control" id="jb_desc" rows="3" placeholder="Describe the role..."></textarea></div>
    <div class="form-group"><label class="form-label">Requirements</label>
      <textarea class="form-control" id="jb_req" rows="3" placeholder="Skills and qualifications required..."></textarea></div>`,
    async () => {
      const title = document.getElementById('jb_title').value;
      if (!title) { toast.error('Job title required'); return false; }
      await api.recruitment.createJob({
        title, department_id: document.getElementById('jb_dept').value || null,
        job_type: document.getElementById('jb_type').value,
        location: document.getElementById('jb_loc').value,
        openings: parseInt(document.getElementById('jb_openings').value)||1,
        experience_min: parseInt(document.getElementById('jb_exp_min').value)||0,
        experience_max: parseInt(document.getElementById('jb_exp_max').value)||5,
        salary_min: parseFloat(document.getElementById('jb_sal_min').value)||null,
        salary_max: parseFloat(document.getElementById('jb_sal_max').value)||null,
        deadline: document.getElementById('jb_deadline').value || null,
        description: document.getElementById('jb_desc').value,
        requirements: document.getElementById('jb_req').value,
      });
      toast.success('Job posted!'); loadJobs(); loadPipelineStats();
    }, 'Post Job', 'modal-xl');
}

async function editJob(id) {
  const j = await api.recruitment.getJob(id);
  modal.show('Edit Job', `
    <div class="form-group"><label class="form-label">Status</label>
      <select class="form-control" id="ej_status">
        <option value="open" ${j.status==='open'?'selected':''}>Open</option>
        <option value="on_hold" ${j.status==='on_hold'?'selected':''}>On Hold</option>
        <option value="closed" ${j.status==='closed'?'selected':''}>Closed</option>
      </select></div>
    <div class="form-group"><label class="form-label">Openings</label>
      <input class="form-control" type="number" id="ej_openings" value="${j.openings}"></div>`,
    async () => {
      await api.recruitment.updateJob(id, { status: document.getElementById('ej_status').value, openings: parseInt(document.getElementById('ej_openings').value) });
      toast.success('Updated!'); loadJobs();
    });
}

async function showAddApplication() {
  modal.show('Add Candidate', `
    <div class="form-group"><label class="form-label">Job <span class="required">*</span></label>
      <select class="form-control" id="ca_job">
        <option value="">Select job</option>
        ${recJobs.filter(j=>j.status==='open').map(j=>`<option value="${j.id}">${j.title}</option>`).join('')}
      </select></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Candidate Name <span class="required">*</span></label>
        <input class="form-control" id="ca_name" placeholder="Full name"></div>
      <div class="form-group"><label class="form-label">Email <span class="required">*</span></label>
        <input class="form-control" type="email" id="ca_email" placeholder="email@example.com"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Phone</label>
        <input class="form-control" id="ca_phone" placeholder="+91 9000000000"></div>
      <div class="form-group"><label class="form-label">Current Company</label>
        <input class="form-control" id="ca_company" placeholder="Current employer"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Experience (years)</label>
        <input class="form-control" type="number" id="ca_exp" value="0" step="0.5"></div>
      <div class="form-group"><label class="form-label">Notice Period (days)</label>
        <input class="form-control" type="number" id="ca_notice" value="30"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Current CTC (₹/yr)</label>
        <input class="form-control" type="number" id="ca_ctc" placeholder="e.g. 800000"></div>
      <div class="form-group"><label class="form-label">Expected CTC (₹/yr)</label>
        <input class="form-control" type="number" id="ca_ectc" placeholder="e.g. 1200000"></div>
    </div>
    <div class="form-group"><label class="form-label">Skills</label>
      <input class="form-control" id="ca_skills" placeholder="e.g. React, Node.js, Python"></div>`,
    async () => {
      const job = document.getElementById('ca_job').value;
      const name = document.getElementById('ca_name').value;
      const email = document.getElementById('ca_email').value;
      if (!job || !name || !email) { toast.error('Job, name, and email required'); return false; }
      await api.recruitment.createApplication({
        job_id: parseInt(job), candidate_name: name, candidate_email: email,
        candidate_phone: document.getElementById('ca_phone').value,
        current_company: document.getElementById('ca_company').value,
        experience_years: parseFloat(document.getElementById('ca_exp').value)||0,
        notice_period: parseInt(document.getElementById('ca_notice').value)||30,
        current_ctc: parseFloat(document.getElementById('ca_ctc').value)||null,
        expected_ctc: parseFloat(document.getElementById('ca_ectc').value)||null,
        skills: document.getElementById('ca_skills').value,
      });
      toast.success('Candidate added!'); loadApplications(); loadPipelineStats();
    }, 'Add Candidate');
}

async function viewApplication(id) {
  const a = await api.recruitment.getApplication(id);
  if (!a) return;
  modal.show(`Candidate: ${a.candidate_name}`, `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:13px">
      <div><strong>Email:</strong> ${a.candidate_email}</div>
      <div><strong>Phone:</strong> ${a.candidate_phone||'—'}</div>
      <div><strong>Current Company:</strong> ${a.current_company||'—'}</div>
      <div><strong>Experience:</strong> ${a.experience_years} years</div>
      <div><strong>Current CTC:</strong> ${a.current_ctc ? formatCurrency(a.current_ctc) : '—'}</div>
      <div><strong>Expected CTC:</strong> ${a.expected_ctc ? formatCurrency(a.expected_ctc) : '—'}</div>
      <div><strong>Notice Period:</strong> ${a.notice_period} days</div>
      <div><strong>Status:</strong> ${getStatusBadge(a.status)}</div>
      <div><strong>Applied:</strong> ${formatDate(a.applied_at)}</div>
      <div><strong>Rating:</strong> ${a.rating ? renderStars(a.rating) : '—'}</div>
    </div>
    ${a.skills ? `<div class="mt-3"><strong>Skills:</strong> ${a.skills}</div>` : ''}
    ${a.interview_notes ? `<div class="mt-3"><strong>Interview Notes:</strong><p style="font-size:12px;padding:8px;background:var(--bg);border-radius:6px;margin-top:4px">${a.interview_notes}</p></div>` : ''}`,
    () => false, 'Close');
}

async function updateAppStatus(id) {
  const statuses = ['applied','screening','interview_scheduled','interviewed','shortlisted','offered','hired','rejected'];
  modal.show('Update Application Status', `
    <div class="form-group"><label class="form-label">New Status</label>
      <select class="form-control" id="as_status">
        ${statuses.map(s => `<option value="${s}">${s.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</option>`).join('')}
      </select></div>
    <div class="form-group"><label class="form-label">Rating (0-5)</label>
      <input class="form-control" type="number" id="as_rating" min="0" max="5" step="0.5" value="0"></div>
    <div class="form-group"><label class="form-label">Interview Notes</label>
      <textarea class="form-control" id="as_notes" rows="3" placeholder="Notes from interview..."></textarea></div>`,
    async () => {
      await api.recruitment.updateApplication(id, {
        status: document.getElementById('as_status').value,
        rating: parseFloat(document.getElementById('as_rating').value)||null,
        interview_notes: document.getElementById('as_notes').value,
      });
      toast.success('Updated!'); loadApplications(); loadPipelineStats();
    });
}
