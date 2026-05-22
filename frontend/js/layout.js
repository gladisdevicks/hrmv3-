// ===== LAYOUT MANAGER =====
const layout = {
  // roles: null = all roles; array = only listed roles can see this item
  NAV_ITEMS: [
    { section: 'Overview', items: [
      { label: 'Dashboard', icon: '📊', href: '/dashboard.html', id: 'dashboard', roles: null },
    ]},
    { section: 'HR Core', items: [
      { label: 'Employees', icon: '👥', href: '/employees/index.html', id: 'employees', roles: ['admin','hr','manager'] },
      { label: 'Attendance', icon: '🕐', href: '/attendance/index.html', id: 'attendance', roles: null },
      { label: 'Leave & Holidays', icon: '🏖️', href: '/leave/index.html', id: 'leave', roles: null },
      { label: 'Payroll', icon: '💰', href: '/payroll/index.html', id: 'payroll', roles: null },
    ]},
    { section: 'Growth', items: [
      { label: 'Performance', icon: '🎯', href: '/performance/index.html', id: 'performance', roles: null },
      { label: 'Recruitment', icon: '🔍', href: '/recruitment/index.html', id: 'recruitment', roles: ['admin','hr'] },
      { label: 'Onboarding', icon: '🚀', href: '/onboarding/index.html', id: 'onboarding', roles: ['admin','hr'] },
      { label: 'Training & L&D', icon: '📚', href: '/training/index.html', id: 'training', roles: null },
    ]},
    { section: 'Operations', items: [
      { label: 'Documents', icon: '📁', href: '/documents/index.html', id: 'documents', roles: null },
      { label: 'HR Helpdesk', icon: '🎫', href: '/helpdesk/index.html', id: 'helpdesk', roles: null },
      { label: 'Asset Management', icon: '💻', href: '/assets/index.html', id: 'assets', roles: null },
      { label: 'Expenses', icon: '🧾', href: '/expenses/index.html', id: 'expenses', roles: null },
    ]},
    { section: 'Admin', items: [
      { label: 'Roles & Permissions', icon: '🔐', href: '/settings/roles.html', id: 'roles', roles: ['admin'] },
      { label: 'User Management', icon: '👤', href: '/settings/users.html', id: 'users', roles: ['admin'] },
      { label: 'Settings', icon: '⚙️', href: '/settings/index.html', id: 'settings', roles: ['admin'] },
    ]},
  ],

  getCurrentPage() {
    const path = window.location.pathname;
    if (path.includes('dashboard')) return 'dashboard';
    for (const s of this.NAV_ITEMS) {
      for (const item of s.items) {
        if (path.includes(item.id)) return item.id;
      }
    }
    return '';
  },

  ROLE_COLORS: { admin: '#7C3AED', hr: '#2563EB', manager: '#059669', employee: '#D97706' },
  ROLE_LABELS: { admin: 'Administrator', hr: 'HR Manager', manager: 'Manager', employee: 'Employee' },

  renderSidebar() {
    const user = auth.getUser();
    if (!user) return;
    const current = this.getCurrentPage();
    const isCollapsed = localStorage.getItem('sidebar_collapsed') === 'true';
    const roleColor = this.ROLE_COLORS[user.role] || '#6B7280';
    const roleLabel = this.ROLE_LABELS[user.role] || user.role;

    const navHtml = this.NAV_ITEMS.map(section => {
      const visibleItems = section.items.filter(item =>
        !item.roles || item.roles.includes(user.role)
      );
      if (!visibleItems.length) return '';
      return `
        <div class="nav-section">
          <div class="nav-section-label">${section.section}</div>
        </div>
        ${visibleItems.map(item => `
          <a class="nav-item${current === item.id ? ' active' : ''}"
             href="${item.href}" data-id="${item.id}">
            <span class="nav-icon">${item.icon}</span>
            <span class="nav-label">${item.label}</span>
          </a>
        `).join('')}`;
    }).join('');

    const html = `
      <aside class="sidebar${isCollapsed ? ' collapsed' : ''}" id="sidebar">
        <div class="sidebar-logo">
          <div class="logo-icon" id="sidebar-logo-icon" style="overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700">H</div>
          <div>
            <div class="logo-text" id="sidebar-company-name">HRM Pro</div>
            <div class="logo-sub">v1.0.0</div>
          </div>
        </div>
        <nav class="sidebar-nav">${navHtml}</nav>
        <div class="sidebar-footer">
          <div class="sidebar-user" onclick="layout.showUserMenu()">
            <div class="user-avatar-sm">${auth.getInitials(user.first_name, user.last_name)}</div>
            <div class="user-info-sm">
              <div class="user-name-sm">${user.first_name} ${user.last_name}</div>
              <div style="display:flex;align-items:center;gap:5px;margin-top:2px">
                <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${roleColor};flex-shrink:0"></span>
                <span class="user-role-sm" style="color:${roleColor}">${roleLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </aside>`;
    document.getElementById('sidebar-container').innerHTML = html;
  },

  renderNavbar(title = '') {
    const user = auth.getUser();
    if (!user) return;
    const html = `
      <header class="navbar">
        <button class="navbar-toggle" onclick="layout.toggleSidebar()" title="Toggle sidebar">
          ☰
        </button>
        <div class="navbar-title">${title}</div>
        <div class="navbar-spacer"></div>
        <div class="navbar-search">
          <span>🔍</span>
          <input type="text" placeholder="Quick search..." id="globalSearch">
        </div>
        <button class="navbar-icon-btn" onclick="layout.showNotifications()" title="Notifications">
          🔔
          <span class="navbar-badge"></span>
        </button>
        <div class="navbar-user dropdown" onclick="layout.toggleUserDropdown()">
          <div class="user-avatar avatar-purple">${auth.getInitials(user.first_name, user.last_name)}</div>
          <div>
            <div class="user-name">${user.first_name} ${user.last_name}</div>
            <div class="user-role">${user.role.toUpperCase()}</div>
          </div>
          <span style="color: var(--text-muted)">▾</span>
          <div class="dropdown-menu" id="userDropdown">
            <div class="dropdown-item" onclick="layout.goToProfile()">👤 My Profile</div>
            <div class="dropdown-item" onclick="layout.goToMyAttendance()">🕐 My Attendance</div>
            <div class="dropdown-item" onclick="layout.changePassword()">🔑 Change Password</div>
            <div class="dropdown-divider"></div>
            <div class="dropdown-item danger" onclick="auth.logout()">🚪 Logout</div>
          </div>
        </div>
      </header>`;
    document.getElementById('navbar-container').innerHTML = html;
  },

  // FIX: desktop and mobile toggle separated so they don't conflict
  toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const main = document.querySelector('.main-content');
    if (window.innerWidth <= 1024) {
      sidebar.classList.toggle('mobile-open');
    } else {
      sidebar.classList.toggle('collapsed');
      main.classList.toggle('expanded');
      localStorage.setItem('sidebar_collapsed', sidebar.classList.contains('collapsed'));
    }
  },

  toggleUserDropdown() {
    document.getElementById('userDropdown')?.classList.toggle('show');
  },

  showUserMenu() { this.toggleUserDropdown(); },

  showNotifications() {
    toast.info('No new notifications');
  },

  goToProfile() {
    const user = auth.getUser();
    if (user?.employee_id) {
      window.location.href = `/employees/detail.html?id=${user.employee_id}`;
    }
  },
  goToMyAttendance() { window.location.href = '/attendance/index.html'; },
  changePassword() {
    const html = `
      <div class="form-group">
        <label class="form-label">Current Password <span class="required">*</span></label>
        <input type="password" class="form-control" id="currentPw" placeholder="Current password">
      </div>
      <div class="form-group">
        <label class="form-label">New Password <span class="required">*</span></label>
        <input type="password" class="form-control" id="newPw" placeholder="Min 8 characters">
      </div>
      <div class="form-group">
        <label class="form-label">Confirm New Password <span class="required">*</span></label>
        <input type="password" class="form-control" id="confirmPw" placeholder="Repeat new password">
      </div>`;
    modal.show('Change Password', html, async () => {
      const cp = document.getElementById('currentPw').value;
      const np = document.getElementById('newPw').value;
      const cnp = document.getElementById('confirmPw').value;
      if (!cp || !np || !cnp) { toast.error('All fields required'); return false; }
      if (np !== cnp) { toast.error('Passwords do not match'); return false; }
      if (np.length < 8) { toast.error('Password must be at least 8 characters'); return false; }
      await api.auth.changePassword({ current_password: cp, new_password: np });
      toast.success('Password changed successfully');
    });
  },

  init(title = '') {
    this.renderSidebar();
    this.renderNavbar(title);
    const isCollapsed = localStorage.getItem('sidebar_collapsed') === 'true';
    if (isCollapsed) document.querySelector('.main-content')?.classList.add('expanded');
    // Close dropdown on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.navbar-user')) {
        document.getElementById('userDropdown')?.classList.remove('show');
      }
    });
    this.applyBranding();
  },

  applyBranding() {
    try {
      const s = JSON.parse(localStorage.getItem('hrm_admin_settings') || '{}');
      const nameEl = document.getElementById('sidebar-company-name');
      const logoEl = document.getElementById('sidebar-logo-icon');
      if (nameEl && s.company_name) nameEl.textContent = s.company_name;
      if (s.company_name) document.title = document.title.replace('HRM Pro', s.company_name);
      if (logoEl) {
        if (s.company_logo) {
          logoEl.innerHTML = '<img src="' + s.company_logo + '" style="width:56px;height:56px;object-fit:contain;display:block">';
        } else if (s.company_name) {
          logoEl.textContent = s.company_name.charAt(0).toUpperCase();
        }
      }
    } catch(e) {}
  }
};

// ===== TOAST NOTIFICATIONS =====
const toast = {
  container: null,
  init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  },
  // FIX: use textContent for msg to prevent XSS
  show(msg, type = 'info', duration = 3500) {
    this.init();
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    const iconEl = document.createElement('span');
    iconEl.className = 'toast-icon';
    iconEl.textContent = icons[type];
    const msgEl = document.createElement('span');
    msgEl.className = 'toast-msg';
    msgEl.textContent = msg;
    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.textContent = '✕';
    closeBtn.onclick = () => t.remove();
    t.appendChild(iconEl);
    t.appendChild(msgEl);
    t.appendChild(closeBtn);
    this.container.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(100%)'; t.style.transition = '0.3s'; setTimeout(() => t.remove(), 300); }, duration);
  },
  success: (m) => toast.show(m, 'success'),
  error: (m) => toast.show(m, 'error'),
  warning: (m) => toast.show(m, 'warning'),
  info: (m) => toast.show(m, 'info'),
};

// ===== MODAL =====
const modal = {
  el: null,
  onConfirm: null,
  init() {
    if (!document.getElementById('globalModal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div class="modal-overlay" id="globalModal">
          <div class="modal modal-lg" id="globalModalBox">
            <div class="modal-header">
              <div class="modal-title" id="modalTitle"></div>
              <button class="modal-close" onclick="modal.hide()">✕</button>
            </div>
            <div class="modal-body" id="modalBody"></div>
            <div class="modal-footer" id="modalFooter">
              <button class="btn btn-secondary" onclick="modal.hide()">Cancel</button>
              <button class="btn btn-primary" id="modalConfirmBtn" onclick="modal.confirm()">Confirm</button>
            </div>
          </div>
        </div>`);
    }
  },
  show(title, body, onConfirm, confirmText = 'Save', size = '') {
    this.init();
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = body;
    const confirmBtn = document.getElementById('modalConfirmBtn');
    if (onConfirm) {
      confirmBtn.style.display = '';
      confirmBtn.textContent = confirmText || 'Save';
      confirmBtn.dataset.text = confirmText || 'Save';
    } else {
      confirmBtn.style.display = 'none';
    }
    const box = document.getElementById('globalModalBox');
    box.className = (typeof size === 'string' && size) ? `modal ${size}` : 'modal modal-lg';
    this.onConfirm = onConfirm;
    document.getElementById('globalModal').classList.add('show');
    // Close on backdrop click
    document.getElementById('globalModal').onclick = (e) => {
      if (e.target === document.getElementById('globalModal')) this.hide();
    };
  },
  hide() {
    document.getElementById('globalModal')?.classList.remove('show');
    this.onConfirm = null;
  },
  async confirm() {
    if (this.onConfirm) {
      const btn = document.getElementById('modalConfirmBtn');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Saving...';
      try {
        const result = await this.onConfirm();
        if (result !== false) this.hide();
      } catch (e) {
        toast.error(e.message || 'An error occurred');
      } finally {
        btn.disabled = false;
        btn.textContent = btn.dataset.text || 'Save';
      }
    }
  }
};

// ===== UTILITY FUNCTIONS =====
function formatDate(dateStr) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function formatCurrency(amount) {
  if (!amount && amount !== 0) return '-';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}
function formatTime(timeStr) {
  if (!timeStr) return '-';
  const [h, m] = timeStr.slice(0, 5).split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}
function getStatusBadge(status) {
  const map = {
    active: 'success', inactive: 'gray', terminated: 'danger',
    present: 'success', absent: 'danger', late: 'warning', half_day: 'info',
    pending: 'warning', approved: 'success', rejected: 'danger', cancelled: 'gray',
    open: 'success', closed: 'gray', on_hold: 'warning',
    draft: 'gray', processed: 'info', paid: 'success',
    completed: 'success', in_progress: 'info', failed: 'danger',
    available: 'success', assigned: 'purple', maintenance: 'warning', disposed: 'gray',
    full_time: 'purple', part_time: 'blue', contract: 'orange',
    low: 'success', medium: 'warning', high: 'danger', critical: 'danger',
    resolved: 'success', on_leave: 'info',
  };
  const cls = map[status?.toLowerCase()] || 'gray';
  return `<span class="badge badge-${cls}">${status || '-'}</span>`;
}
function getAvatarColor(name) {
  const colors = ['avatar-purple', 'avatar-green', 'avatar-blue', 'avatar-orange', 'avatar-red'];
  const idx = (name || '').charCodeAt(0) % colors.length;
  return colors[idx];
}
function initials(firstName, lastName) {
  if (lastName === undefined) {
    const parts = (firstName || '').trim().split(/\s+/);
    return `${(parts[0]||'')[0]||''}${(parts[1]||'')[0]||''}`.toUpperCase();
  }
  return `${(firstName||'')[0]||''}${(lastName||'')[0]||''}`.toUpperCase();
}
// Supports two call styles:
// renderPagination(domElement, total, currentPage, perPage, callback) — employees style
// renderPagination('containerId', currentPage, totalPages, callback)  — other modules
function renderPagination(containerOrId, arg2, arg3, arg4, arg5) {
  let container, currentPage, totalPages, callback;
  if (typeof containerOrId === 'string') {
    container = document.getElementById(containerOrId);
    currentPage = arg2; totalPages = arg3; callback = arg4;
  } else {
    container = containerOrId;
    const total = arg2; currentPage = arg3; const perPage = arg4; callback = arg5;
    totalPages = Math.ceil(total / perPage);
  }
  if (!container) return;
  if (totalPages <= 1) { container.innerHTML = ''; return; }
  const fnName = callback.name || 'loadPage';
  let html = `<div class="pagination">`;
  html += `<button class="page-btn" ${currentPage <= 1 ? 'disabled' : ''} onclick="${fnName}(${currentPage-1})">‹</button>`;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
      html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="${fnName}(${i})">${i}</button>`;
    } else if (Math.abs(i - currentPage) === 2) {
      html += `<span class="page-btn" style="cursor:default">…</span>`;
    }
  }
  html += `<button class="page-btn" ${currentPage >= totalPages ? 'disabled' : ''} onclick="${fnName}(${currentPage+1})">›</button>`;
  html += `</div>`;
  container.innerHTML = html;
}
function renderEmpty(container, msg = 'No records found', icon = '📋') {
  container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">${icon}</div><h3>${msg}</h3><p>Try adjusting your search or filters.</p></div>`;
}
async function handleError(fn) {
  try { return await fn(); }
  catch(e) { toast.error(e.message || 'An error occurred'); }
}
function confirmDelete(msg) {
  return confirm(`Delete ${msg || 'this item'}? This cannot be undone.`);
}
function getQueryParam(key) {
  return new URLSearchParams(window.location.search).get(key);
}
function debounce(fn, ms = 300) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}