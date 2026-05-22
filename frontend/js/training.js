function initTrainingPage() {
  if (!auth.isAdminOrHR()) {
    document.getElementById('hrActions').style.display = 'none';
    document.getElementById('enrollmentsTabBtn').style.display = 'none';
  }
  loadTrainingStats();
  loadCourses();
}

function switchTrainingTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById(`trn-tab-${tab}`).classList.add('active');
  if (tab === 'courses') loadCourses();
  else if (tab === 'my-learning') loadMyLearning();
  else if (tab === 'enrollments') loadEnrollments();
}

async function loadTrainingStats() {
  try {
    const s = await api.training.stats();
    document.getElementById('trainingStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon purple">📚</div><div><div class="stat-value">${s.total_courses}</div><div class="stat-label">Total Courses</div></div></div>
      <div class="stat-card"><div class="stat-icon blue">👥</div><div><div class="stat-value">${s.total_enrollments}</div><div class="stat-label">Enrollments</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-value">${s.completed}</div><div class="stat-label">Completed</div></div></div>
      <div class="stat-card"><div class="stat-icon orange">🔄</div><div><div class="stat-value">${s.in_progress}</div><div class="stat-label">In Progress</div></div></div>`;
  } catch(e) {}
}

async function loadCourses() {
  const container = document.getElementById('coursesGrid');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const params = {
      status: document.getElementById('filterCourseStatus').value,
      type: document.getElementById('filterCourseType').value,
      search: document.getElementById('courseSearch').value,
    };
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.training.courses(params);
    const courses = data.courses || [];
    if (!courses.length) { renderEmpty(container, 'No courses found', '📚'); return; }
    const isHR = auth.isAdminOrHR();
    container.innerHTML = `<div class="grid-3">${courses.map(c => {
      const typeColors = { online: 'badge-info', offline: 'badge-purple', blended: 'badge-warning' };
      const statusColors = { active: 'badge-success', draft: 'badge-warning', archived: 'badge-gray' };
      return `<div class="card">
        <div class="card-body">
          <div class="d-flex justify-between align-start mb-2">
            <span class="badge ${typeColors[c.type]||'badge-gray'}">${c.type||'online'}</span>
            <span class="badge ${statusColors[c.status]||'badge-gray'}">${c.status||'active'}</span>
          </div>
          <h3 style="font-size:15px;margin:0 0 6px">${c.title}</h3>
          ${c.description ? `<p style="font-size:12px;color:var(--text-muted);margin:0 0 12px;line-height:1.5">${c.description.substring(0,100)}${c.description.length>100?'...':''}</p>` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;font-size:12px">
            ${c.duration_hours ? `<div><span style="color:var(--text-muted)">Duration:</span> ${c.duration_hours}h</div>` : ''}
            ${c.max_participants ? `<div><span style="color:var(--text-muted)">Capacity:</span> ${c.enrolled_count||0}/${c.max_participants}</div>` : ''}
            ${c.instructor ? `<div><span style="color:var(--text-muted)">Instructor:</span> ${c.instructor}</div>` : ''}
            ${c.start_date ? `<div><span style="color:var(--text-muted)">Starts:</span> ${formatDate(c.start_date)}</div>` : ''}
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-sm btn-primary" style="flex:1" onclick="enrollCourse(${c.id}, '${c.title.replace(/'/g,"\\'")}')">🎓 Enroll</button>
            ${isHR ? `<button class="btn btn-sm btn-secondary" onclick="editCourse(${c.id})">✏️</button>
            <button class="btn btn-sm btn-danger" onclick="deleteCourse(${c.id})">🗑️</button>` : ''}
          </div>
        </div>
      </div>`;
    }).join('')}</div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function loadMyLearning() {
  const container = document.getElementById('myLearningContent');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const data = await api.training.enrollments({});
    const enrollments = data.enrollments || [];
    if (!enrollments.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">🎓</div><h3>No enrollments yet</h3><p>Browse the Courses tab and enroll in a course to get started.</p></div>`;
      return;
    }
    const statusColors = { enrolled: 'badge-info', in_progress: 'badge-warning', completed: 'badge-success', dropped: 'badge-gray' };
    container.innerHTML = `<div class="card"><div class="card-body" style="padding:0">
      <table class="table">
        <thead><tr><th>Course</th><th>Type</th><th>Status</th><th>Enrolled</th><th>Completed</th><th>Actions</th></tr></thead>
        <tbody>${enrollments.map(e => `<tr>
          <td><div class="fw-bold">${e.course_title}</div>${e.instructor ? `<div style="font-size:11px;color:var(--text-muted)">${e.instructor}</div>` : ''}</td>
          <td><span class="badge badge-purple">${e.course_type||'online'}</span></td>
          <td>${getStatusBadge(e.status)}</td>
          <td>${formatDate(e.enrolled_at)}</td>
          <td>${e.completed_at ? formatDate(e.completed_at) : '—'}</td>
          <td><div class="d-flex gap-1">
            ${e.status !== 'completed' ? `<button class="btn btn-sm btn-success" onclick="markComplete(${e.id})">✅ Complete</button>` : ''}
            ${e.status !== 'dropped' && e.status !== 'completed' ? `<button class="btn btn-sm btn-danger" onclick="dropCourse(${e.id})">Drop</button>` : ''}
          </div></td>
        </tr>`).join('')}
        </tbody>
      </table>
    </div></div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function loadEnrollments() {
  const container = document.getElementById('enrollmentsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const params = { status: document.getElementById('filterEnrollStatus').value };
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.training.enrollments(params);
    const enrollments = data.enrollments || [];
    if (!enrollments.length) { renderEmpty(container, 'No enrollments found', '👥'); return; }
    container.innerHTML = `<div class="table-responsive"><table class="table">
      <thead><tr><th>Employee</th><th>Course</th><th>Type</th><th>Status</th><th>Enrolled On</th><th>Completed</th></tr></thead>
      <tbody>${enrollments.map(e => `<tr>
        <td><div class="fw-bold">${e.employee_name}</div><div style="font-size:11px;color:var(--text-muted)">${e.employee_code||''}</div></td>
        <td>${e.course_title}</td>
        <td><span class="badge badge-purple">${e.course_type||'online'}</span></td>
        <td>${getStatusBadge(e.status)}</td>
        <td>${formatDate(e.enrolled_at)}</td>
        <td>${e.completed_at ? formatDate(e.completed_at) : '—'}</td>
      </tr>`).join('')}
      </tbody>
    </table></div>`;
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

async function enrollCourse(courseId, courseTitle) {
  try {
    await api.training.enroll({ course_id: courseId });
    toast.success(`Enrolled in "${courseTitle}"!`);
    loadMyLearning();
    loadTrainingStats();
  } catch(e) { toast.error(e.message || 'Already enrolled or enrollment failed'); }
}

async function markComplete(enrollmentId) {
  try {
    await api.training.updateEnrollment(enrollmentId, { status: 'completed' });
    toast.success('Course marked as completed!');
    loadMyLearning();
    loadTrainingStats();
  } catch(e) { toast.error(e.message); }
}

async function dropCourse(enrollmentId) {
  if (!confirm('Drop this course?')) return;
  try {
    await api.training.updateEnrollment(enrollmentId, { status: 'dropped' });
    toast.success('Dropped from course.');
    loadMyLearning();
    loadTrainingStats();
  } catch(e) { toast.error(e.message); }
}

function showAddCourse() { showCourseForm(null); }

async function editCourse(id) {
  try {
    const data = await api.training.getCourse(id);
    showCourseForm(data.course || data);
  } catch(e) { toast.error('Failed to load course'); }
}

function showCourseForm(course) {
  modal.show(course ? 'Edit Course' : 'Add Course', `
    <div class="form-group"><label class="form-label">Course Title <span class="required">*</span></label>
      <input class="form-control" id="cTitle" value="${course?.title||''}" placeholder="e.g. Leadership Fundamentals"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Type</label>
        <select class="form-control" id="cType">
          <option value="online" ${course?.type==='online'?'selected':''}>Online</option>
          <option value="offline" ${course?.type==='offline'?'selected':''}>Offline</option>
          <option value="blended" ${course?.type==='blended'?'selected':''}>Blended</option>
        </select></div>
      <div class="form-group"><label class="form-label">Status</label>
        <select class="form-control" id="cStatus">
          <option value="active" ${course?.status==='active'||!course?'selected':''}>Active</option>
          <option value="draft" ${course?.status==='draft'?'selected':''}>Draft</option>
          <option value="archived" ${course?.status==='archived'?'selected':''}>Archived</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Duration (hours)</label>
        <input type="number" class="form-control" id="cDuration" value="${course?.duration_hours||''}" min="0.5" step="0.5"></div>
      <div class="form-group"><label class="form-label">Max Participants</label>
        <input type="number" class="form-control" id="cMax" value="${course?.max_participants||''}" min="1"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Instructor</label>
        <input class="form-control" id="cInstructor" value="${course?.instructor||''}" placeholder="Instructor name"></div>
      <div class="form-group"><label class="form-label">Start Date</label>
        <input type="date" class="form-control" id="cStartDate" value="${course?.start_date||''}"></div>
    </div>
    <div class="form-group"><label class="form-label">Description</label>
      <textarea class="form-control" id="cDesc" rows="3">${course?.description||''}</textarea></div>`,
    async () => {
      const title = document.getElementById('cTitle').value.trim();
      if (!title) { toast.error('Title is required'); return false; }
      const payload = {
        title,
        type: document.getElementById('cType').value,
        mode: document.getElementById('cType').value,
        status: document.getElementById('cStatus').value,
        duration_hours: document.getElementById('cDuration').value || null,
        max_participants: document.getElementById('cMax').value || null,
        instructor: document.getElementById('cInstructor').value,
        start_date: document.getElementById('cStartDate').value || null,
        description: document.getElementById('cDesc').value
      };
      if (course) await api.training.updateCourse(course.id, payload);
      else await api.training.createCourse(payload);
      toast.success(course ? 'Course updated!' : 'Course created!');
      loadCourses(); loadTrainingStats();
    }, course ? 'Save Changes' : 'Add Course');
}

async function deleteCourse(id) {
  if (!await confirmDelete('this course')) return;
  try {
    await api.training.deleteCourse(id);
    toast.success('Course deleted!');
    loadCourses(); loadTrainingStats();
  } catch(e) { toast.error(e.message); }
}
