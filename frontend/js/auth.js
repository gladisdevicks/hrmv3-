// Role hierarchy: admin > hr > manager > employee
const ROLE_PAGES = {
  admin:    null,  // null = unrestricted
  hr:       null,
  manager:  ['dashboard','employees','attendance','leave','payroll','performance','training','documents','helpdesk','assets','expenses'],
  employee: ['dashboard','attendance','leave','payroll','performance','training','documents','helpdesk','assets','expenses'],
};

const auth = {
  TOKEN_KEY: 'hrm_token',
  USER_KEY: 'hrm_user',

  getToken() { return localStorage.getItem(this.TOKEN_KEY); },
  getUser() {
    try { return JSON.parse(localStorage.getItem(this.USER_KEY) || 'null'); }
    catch { return null; }
  },
  setSession(token, user) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  },
  isLoggedIn() { return !!this.getToken(); },
  hasRole(...roles) {
    const user = this.getUser();
    return user && roles.includes(user.role);
  },
  isAdminOrHR() { return this.hasRole('admin', 'hr'); },
  isManager() { return this.hasRole('admin', 'hr', 'manager'); },

  canAccessPage(pageId) {
    const user = this.getUser();
    if (!user) return false;
    const allowed = ROLE_PAGES[user.role];
    return allowed === null || (allowed && allowed.includes(pageId));
  },

  // Returns false and renders access-denied if user lacks required roles.
  // Call at top of every init function for restricted pages.
  requireRole(...roles) {
    if (!this.isLoggedIn()) { window.location.href = '/index.html'; return false; }
    if (roles.length && !this.hasRole(...roles)) {
      const content = document.querySelector('.page-content') || document.body;
      content.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;text-align:center">
          <div style="font-size:64px;margin-bottom:16px">🚫</div>
          <h2 style="font-size:24px;font-weight:800;margin-bottom:8px">Access Denied</h2>
          <p style="color:var(--text-muted);margin-bottom:24px">Your role (<strong>${this.getUser()?.role}</strong>) does not have permission to view this page.</p>
          <a href="/dashboard.html" class="btn btn-primary">← Back to Dashboard</a>
        </div>`;
      return false;
    }
    return true;
  },

  async requireAuth() {
    if (!this.isLoggedIn()) {
      window.location.href = '/index.html';
      return false;
    }
    return true;
  },

  async login(email, password) {
    const data = await api.auth.login({ email, password });
    if (data?.access_token) {
      this.setSession(data.access_token, data.user);
      return data.user;
    }
    throw new Error('Login failed');
  },

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    window.location.href = '/index.html';
  },

  getInitials(firstName, lastName) {
    return `${(firstName || '')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase();
  },
};

// Redirect if not logged in (call on protected pages)
function requireAuth() {
  if (!auth.isLoggedIn()) {
    window.location.href = '/index.html';
    return false;
  }
  return true;
}

// Redirect if already logged in (call on login page)
function redirectIfLoggedIn() {
  if (auth.isLoggedIn()) {
    window.location.href = '/dashboard.html';
  }
}
