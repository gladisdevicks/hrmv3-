let assetPage = 1;

function initAssetsPage() {
  // Show employee name in title if coming from profile
  const _empTitle = new URLSearchParams(window.location.search).get('emp');
  if (_empTitle) {
    api.employees.get(_empTitle).then(emp => {
      const h1 = document.querySelector('h1');
      if (h1) h1.innerHTML = '🖥️ Asset Management — ' + emp.first_name + ' ' + emp.last_name;
      document.title = 'Asset Management — ' + emp.first_name + ' ' + emp.last_name + ' — HRM Pro';
    }).catch(() => {});
  }

  if (!auth.isAdminOrHR()) {
    document.getElementById('hrActions').style.display = 'none';
  }
  loadAssetStats();
  loadAssets();
}

async function loadAssetStats() {
  try {
    const s = await api.assets.stats();
    const typeIcons = { laptop: '💻', desktop: '🖥️', mobile: '📱', monitor: '🖥️', other: '📦' };
    document.getElementById('assetStats').innerHTML = `
      <div class="stat-card"><div class="stat-icon purple">📦</div><div><div class="stat-value">${s.total}</div><div class="stat-label">Total Assets</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-value">${s.available}</div><div class="stat-label">Available</div></div></div>
      <div class="stat-card"><div class="stat-icon blue">👤</div><div><div class="stat-value">${s.assigned}</div><div class="stat-label">Assigned</div></div></div>
      <div class="stat-card"><div class="stat-icon orange">🔧</div><div><div class="stat-value">${s.maintenance||0}</div><div class="stat-label">Maintenance</div></div></div>`;
  } catch(e) {}
}

async function loadAssets(page) {
  if (page) assetPage = page;
  const container = document.getElementById('assetsTable');
  container.innerHTML = '<div class="loading-overlay"><span class="spinner"></span></div>';
  try {
    const _empAsset = new URLSearchParams(window.location.search).get('emp');
    const params = {
      asset_type: document.getElementById('filterAssetType').value,
      status: document.getElementById('filterAssetStatus').value,
      search: document.getElementById('assetSearch').value,
      page: assetPage, per_page: 20
    };
    if (_empAsset) params.employee_id = _empAsset;
    Object.keys(params).forEach(k => !params[k] && delete params[k]);
    const data = await api.assets.list(params);
    const assets = data.assets || [];
    if (!assets.length) { renderEmpty(container, 'No assets found', '🖥️'); return; }

    const isHR = auth.isAdminOrHR();
    const typeIcons = { laptop: '💻', desktop: '🖥️', mobile: '📱', tablet: '📱', monitor: '🖥️',
      keyboard: '⌨️', mouse: '🖱️', headset: '🎧', other: '📦' };

    container.innerHTML = `<div class="table-responsive"><table class="table">
      <thead><tr>
        <th>Asset</th><th>Type</th><th>Status</th><th>Assigned To</th><th>Purchase Date</th><th>Value</th>
        ${isHR ? '<th>Actions</th>' : ''}
      </tr></thead>
      <tbody>${assets.map(a => `<tr>
        <td>
          <div class="d-flex align-center gap-2">
            <span style="font-size:22px">${typeIcons[a.asset_type]||'📦'}</span>
            <div>
              <div class="fw-bold">${a.name}</div>
              <div style="font-family:monospace;font-size:11px;color:var(--primary)">${a.asset_tag}</div>
              ${a.serial_number ? `<div style="font-size:11px;color:var(--text-muted)">S/N: ${a.serial_number}</div>` : ''}
            </div>
          </div>
        </td>
        <td><span class="badge badge-purple">${a.asset_type||'other'}</span></td>
        <td>${getAssetStatusBadge(a.status)}</td>
        <td>${a.assigned_to_name ? `<div class="fw-bold">${a.assigned_to_name}</div><div style="font-size:11px;color:var(--text-muted)">${a.assigned_to_code||''}</div>` : '<span style="color:var(--text-muted)">—</span>'}</td>
        <td>${a.purchase_date ? formatDate(a.purchase_date) : '—'}</td>
        <td>${a.purchase_price ? formatCurrency(a.purchase_price) : '—'}</td>
        ${isHR ? `<td><div class="d-flex gap-1">
          ${a.status === 'available' ? `<button class="btn btn-sm btn-primary" onclick="showAssignAsset(${a.id}, '${a.name.replace(/'/g,"\\'")}')">Assign</button>` : ''}
          ${a.status === 'assigned' ? `<button class="btn btn-sm btn-warning" onclick="unassignAsset(${a.id})">Unassign</button>` : ''}
          <button class="btn btn-sm btn-secondary" onclick="editAsset(${a.id})">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteAsset(${a.id})">🗑️</button>
        </div></td>` : ''}
      </tr>`).join('')}
      </tbody>
    </table></div>`;
    renderPagination('assetPagination', data.page, data.pages || Math.ceil(data.total / 20), loadAssets);
  } catch(e) { container.innerHTML = `<p class="text-danger" style="padding:20px">${e.message}</p>`; }
}

function getAssetStatusBadge(status) {
  const map = { available: 'badge-success', assigned: 'badge-info', maintenance: 'badge-warning', retired: 'badge-gray' };
  return `<span class="badge ${map[status]||'badge-gray'}">${status||'available'}</span>`;
}

function showAddAsset() { showAssetForm(null); }

async function editAsset(id) {
  try {
    const data = await api.assets.get(id);
    showAssetForm(data.asset || data);
  } catch(e) { toast.error('Failed to load asset'); }
}

function showAssetForm(asset) {
  modal.show(asset ? 'Edit Asset' : 'Add Asset', `
    <div class="form-row">
      <div class="form-group"><label class="form-label">Asset Name <span class="required">*</span></label>
        <input class="form-control" id="aName" value="${asset?.name||''}" placeholder="e.g. Dell Laptop XPS 15"></div>
      <div class="form-group"><label class="form-label">Type</label>
        <select class="form-control" id="aType">
          ${['laptop','desktop','mobile','tablet','monitor','keyboard','mouse','headset','other']
            .map(t => `<option value="${t}" ${asset?.asset_type===t?'selected':''}>${t.charAt(0).toUpperCase()+t.slice(1)}</option>`).join('')}
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Serial Number</label>
        <input class="form-control" id="aSerial" value="${asset?.serial_number||''}" placeholder="S/N"></div>
      <div class="form-group"><label class="form-label">Status</label>
        <select class="form-control" id="aStatus">
          <option value="available" ${!asset||asset?.status==='available'?'selected':''}>Available</option>
          <option value="maintenance" ${asset?.status==='maintenance'?'selected':''}>Maintenance</option>
          <option value="retired" ${asset?.status==='retired'?'selected':''}>Retired</option>
        </select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Purchase Date</label>
        <input type="date" class="form-control" id="aPurchaseDate" value="${asset?.purchase_date||''}"></div>
      <div class="form-group"><label class="form-label">Purchase Price (₹)</label>
        <input type="number" class="form-control" id="aPrice" value="${asset?.purchase_price||''}" min="0"></div>
    </div>
    <div class="form-group"><label class="form-label">Notes</label>
      <textarea class="form-control" id="aNotes" rows="2">${asset?.notes||''}</textarea></div>`,
    async () => {
      const name = document.getElementById('aName').value.trim();
      if (!name) { toast.error('Asset name is required'); return false; }
      const payload = {
        name, asset_type: document.getElementById('aType').value,
        serial_number: document.getElementById('aSerial').value,
        status: document.getElementById('aStatus').value,
        purchase_date: document.getElementById('aPurchaseDate').value || null,
        purchase_price: document.getElementById('aPrice').value || null,
        notes: document.getElementById('aNotes').value
      };
      if (asset) await api.assets.update(asset.id, payload);
      else await api.assets.create(payload);
      toast.success(asset ? 'Asset updated!' : 'Asset added!');
      loadAssets(); loadAssetStats();
    }, asset ? 'Save Changes' : 'Add Asset');
}

async function showAssignAsset(id, name) {
  try {
    const data = await api.employees.list({ per_page: 500, status: 'active' });
    const opts = (data.employees || []).map(e =>
      `<option value="${e.id}">${e.first_name} ${e.last_name} (${e.employee_code})</option>`).join('');
    modal.show(`Assign Asset — ${name}`, `
      <div class="form-group"><label class="form-label">Assign To <span class="required">*</span></label>
        <select class="form-control" id="assignEmpId"><option value="">-- Select Employee --</option>${opts}</select></div>
      <div class="form-group"><label class="form-label">Notes</label>
        <input class="form-control" id="assignNotes" placeholder="Optional notes"></div>`,
      async () => {
        const empId = document.getElementById('assignEmpId').value;
        if (!empId) { toast.error('Please select an employee'); return false; }
        await api.assets.assign(id, { employee_id: parseInt(empId), notes: document.getElementById('assignNotes').value });
        toast.success('Asset assigned!');
        loadAssets(); loadAssetStats();
      }, 'Assign');
  } catch(e) { toast.error('Failed to load employees'); }
}

async function unassignAsset(id) {
  if (!confirm('Unassign this asset?')) return;
  try {
    await api.assets.assign(id, { employee_id: null, unassign: true });

    toast.success('Asset unassigned!');
    loadAssets(); loadAssetStats();
  } catch(e) { toast.error(e.message); }
}

async function deleteAsset(id) {
  if (!await confirmDelete('this asset')) return;
  try {
    await api.assets.delete(id);
    toast.success('Asset deleted!');
    loadAssets(); loadAssetStats();
  } catch(e) { toast.error(e.message); }
}