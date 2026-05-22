let docPage = 1;

function initDocumentsPage() {
  // Show employee name in title if coming from profile
  const _empTitle = new URLSearchParams(window.location.search).get('emp');
  if (_empTitle) {
    api.employees.get(_empTitle).then(emp => {
      const h1 = document.querySelector('h1');
      if (h1) h1.innerHTML = '📁 Document Management — ' + emp.first_name + ' ' + emp.last_name;
      document.title = 'Document Management — ' + emp.first_name + ' ' + emp.last_name + ' — HRM Pro';
    }).catch(() => {});
  }

  if (auth.isAdminOrHR()) {
    document.getElementById('filterDocEmp').style.display = '';
    loadDocEmployeeFilter();
  }
  loadDocuments();
  // Auto-filter by employee from URL ?emp=
  const _urlEmpDoc = new URLSearchParams(window.location.search).get('emp');
  if (_urlEmpDoc && auth.isAdminOrHR()) {
    setTimeout(() => {
      const sel = document.getElementById('filterDocEmp');
      if (sel) { sel.value = _urlEmpDoc; }
    }, 600);
  }

}

async function loadDocEmployeeFilter() {
  try {
    const data = await api.employees.list({ per_page: 500 });
    const sel = document.getElementById('filterDocEmp');
    (data.employees || []).forEach(e => {
      const opt = document.createElement('option');
      opt.value = e.id;
      opt.textContent = `${e.first_name} ${e.last_name} (${e.employee_code})`;
      sel.appendChild(opt);
    });
  } catch(e) {}
}

async function loadDocuments(page) {
  if (page) docPage = page;
  const container = document.getElementById('documentsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const params = {
      category: document.getElementById('filterDocCategory').value,
      employee_id: document.getElementById('filterDocEmp')?.value || '',
      search: document.getElementById('docSearch').value,
      page: docPage, per_page: 20
    };
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.documents.list(params);
    const docs = data.documents || [];
    if (!docs.length) { renderEmpty(container, 'No documents found', '📁'); return; }

    const isHR = auth.isAdminOrHR();
    const catIcons = { identity: '🪪', educational: '🎓', employment: '💼', financial: '💰', medical: '🏥', other: '📄' };
    container.innerHTML = `<div class="table-responsive"><table class="table">
      <thead><tr>
        <th>Document</th>
        ${isHR ? '<th>Employee</th>' : ''}
        <th>Category</th><th>File</th><th>Uploaded</th><th>Actions</th>
      </tr></thead>
      <tbody>${docs.map(d => `<tr>
        <td>
          <div class="d-flex align-center gap-2">
            <span style="font-size:20px">${catIcons[d.category]||'📄'}</span>
            <div>
              <div class="fw-bold">${d.title}</div>
              ${d.description ? `<div style="font-size:11px;color:var(--text-muted)">${d.description}</div>` : ''}
            </div>
          </div>
        </td>
        ${isHR ? `<td><div class="fw-bold">${d.employee_name||'—'}</div><div style="font-size:11px;color:var(--text-muted)">${d.employee_code||''}</div></td>` : ''}
        <td><span class="badge badge-purple">${d.category||'other'}</span></td>
        <td>
          ${d.file_name ? `<div style="font-size:12px">${d.file_name}</div>
          <div style="font-size:11px;color:var(--text-muted)">${d.file_size ? formatFileSize(d.file_size) : ''}</div>` : '—'}
        </td>
        <td>${formatDate(d.created_at)}</td>
        <td><div class="d-flex gap-1">
          ${d.file_path ? `<a href="http://localhost:5000/api${d.file_path}" target="_blank" class="btn btn-sm btn-secondary">👁️ View</a>` : ''}
          ${isHR || d.is_own ? `<button class="btn btn-sm btn-danger" onclick="deleteDoc(${d.id})">🗑️</button>` : ''}
        </div></td>
      </tr>`).join('')}
      </tbody>
    </table></div>`;
    renderPagination('docPagination', data.page, data.pages || Math.ceil(data.total / 20), loadDocuments);
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

async function showUploadDoc() {
  const isHR = auth.isAdminOrHR();
  let empOptions = '';
  if (isHR) {
    const data = await api.employees.list({ per_page: 500 });
    empOptions = (data.employees || []).map(e =>
      `<option value="${e.id}">${e.first_name} ${e.last_name} (${e.employee_code})</option>`).join('');
  }

  modal.show('Upload Document', `
    ${isHR ? `<div class="form-group"><label class="form-label">Employee <span class="required">*</span></label>
      <select class="form-control" id="docEmpId"><option value="">-- My Document --</option>${empOptions}</select></div>` : ''}
    <div class="form-group"><label class="form-label">Title <span class="required">*</span></label>
      <input class="form-control" id="docTitle" placeholder="e.g. Aadhar Card"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Category</label>
        <select class="form-control" id="docCategory">
          <option value="identity">Identity</option>
          <option value="educational">Educational</option>
          <option value="employment">Employment</option>
          <option value="financial">Financial</option>
          <option value="medical">Medical</option>
          <option value="other">Other</option>
        </select></div>
    </div>
    <div class="form-group"><label class="form-label">Description</label>
      <input class="form-control" id="docDesc" placeholder="Optional description"></div>
    <div class="form-group"><label class="form-label">File <span class="required">*</span></label>
      <input type="file" class="form-control" id="docFile" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls"></div>
    <p style="font-size:11px;color:var(--text-muted)">Supported: PDF, DOC, DOCX, JPG, PNG, XLSX. Max 10MB.</p>`,
    async () => {
      const title = document.getElementById('docTitle').value.trim();
      const file = document.getElementById('docFile').files[0];
      if (!title) { toast.error('Title is required'); return false; }
      if (!file) { toast.error('Please select a file'); return false; }

      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', document.getElementById('docCategory').value);
      formData.append('description', document.getElementById('docDesc').value || '');
      if (isHR && document.getElementById('docEmpId')?.value)
        formData.append('employee_id', document.getElementById('docEmpId').value);
      formData.append('file', file);

      await api.documents.upload(formData);
      toast.success('Document uploaded!');
      loadDocuments();
    }, 'Upload');
}

async function deleteDoc(id) {
  if (!await confirmDelete('this document')) return;
  try {
    await api.documents.delete(id);
    toast.success('Document deleted!');
    loadDocuments();
  } catch(e) { toast.error(e.message); }
}