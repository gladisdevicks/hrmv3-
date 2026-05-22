const API_BASE = 'http://localhost:5000/api';

const api = {
  _token() { return localStorage.getItem('hrm_token'); },

  async request(method, endpoint, body = null, isFormData = false) {
    const headers = {};
    const token = this._token();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!isFormData) headers['Content-Type'] = 'application/json';
    const opts = { method, headers };
    if (body) opts.body = isFormData ? body : JSON.stringify(body);
    const res = await fetch(`${API_BASE}${endpoint}`, opts);
    if (res.status === 401) {
      auth.logout();
      return null;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw { status: res.status, message: data.error || data.message || 'Request failed', data };
    return data;
  },

  get: (url) => api.request('GET', url),
  post: (url, body) => api.request('POST', url, body),
  put: (url, body) => api.request('PUT', url, body),
  patch: (url, body) => api.request('PATCH', url, body),
  delete: (url) => api.request('DELETE', url),
  postForm: (url, fd) => api.request('POST', url, fd, true),

  // Auth
  auth: {
    login: (creds) => api.post('/auth/login', creds),
    me: () => api.get('/auth/me'),
    changePassword: (d) => api.post('/auth/change-password', d),
    getUsers: () => api.get('/auth/users'),
    createUser: (d) => api.post('/auth/users', d),
    updateUser: (id, d) => api.put(`/auth/users/${id}`, d),
    permissions: () => api.get('/auth/permissions'),
    myPermissions: () => api.get('/auth/permissions/me'),
  },

  // Dashboard
  dashboard: {
    overview: () => api.get('/dashboard/overview'),
    attendanceTrend: (days) => api.get(`/dashboard/attendance-trend?days=${days}`),
    payrollTrend: (months) => api.get(`/dashboard/payroll-trend?months=${months}`),
    activities: () => api.get('/dashboard/recent-activities'),
    announcements: () => api.get('/dashboard/announcements'),
    myDashboard: () => api.get('/dashboard/my-dashboard'),
    headcountTrend: (m) => api.get(`/dashboard/headcount-trend?months=${m}`),
    createAnnouncement: (d) => api.post('/dashboard/announcements', d),
  },

  // Employees
  employees: {
    list: (params = {}) => api.get(`/employees?${new URLSearchParams(params)}`),
    get: (id) => api.get(`/employees/${id}`),
    create: (d) => api.post('/employees', d),
    update: (id, d) => api.put(`/employees/${id}`, d),
    delete: (id) => api.delete(`/employees/${id}`),
    resetPassword: (id, data) => api.post(`/employees/${id}/reset-password`, data),
    stats: () => api.get('/employees/stats'),
    departments: () => api.get('/employees/departments'),
    createDepartment: (d) => api.post('/employees/departments', d),
    updateDepartment: (id, d) => api.put(`/employees/departments/${id}`, d),
    designations: (deptId) => api.get(`/employees/designations${deptId ? `?department_id=${deptId}` : ''}`),
    createDesignation: (d) => api.post('/employees/designations', d),
  },

  // Attendance
  attendance: {
    list: (params = {}) => api.get(`/attendance?${new URLSearchParams(params)}`),
    checkIn: () => api.post('/attendance/checkin'),
    checkOut: () => api.post('/attendance/checkout'),
    mark: (d) => api.post('/attendance', d),
    get: (id) => api.get(`/attendance/${id}`),
update: (id, d) => api.put(`/attendance/${id}`, d),
    summary: (params = {}) => api.get(`/attendance/summary?${new URLSearchParams(params)}`),
    today: () => api.get('/attendance/today'),
    startBreak: () => api.post('/attendance/break/start'),
    endBreak: () => api.post('/attendance/break/end'),
    breakStatus: () => api.get('/attendance/break/status'),
    holidays: (year) => api.get(`/attendance/holidays?year=${year}`),
    createHoliday: (d) => api.post('/attendance/holidays', d),
  },

  // Leave
  leave: {
    types: () => api.get('/leave/types'),
    createType: (d) => api.post('/leave/types', d),
    requests: (params = {}) => api.get(`/leave/requests?${new URLSearchParams(params)}`),
    apply: (d) => api.post('/leave/requests', d),
    updateRequest: (id, d) => api.put(`/leave/requests/${id}`, d),
    balances: (params = {}) => api.get(`/leave/balances?${new URLSearchParams(params)}`),
    allocate: (d) => api.post('/leave/balances/allocate', d),
    pendingApprovals: () => api.get('/leave/pending-approvals'),
  },

  // Payroll
  payroll: {
    list: (params = {}) => api.get(`/payroll?${new URLSearchParams(params)}`),
    process: (d) => api.post('/payroll/process', d),
    get: (id) => api.get(`/payroll/${id}`),
    update: (id, d) => api.put(`/payroll/${id}`, d),
    updateFull: (id, d) => api.put(`/payroll/${id}/full`, d),
    payslip: (id) => api.get(`/payroll/payslip/${id}`),
    summary: (params = {}) => api.get(`/payroll/summary?${new URLSearchParams(params)}`),
    structures: () => api.get('/payroll/structures'),
    createStructure: (d) => api.post('/payroll/structures', d),
  },

  // Performance
  performance: {
    reviews: (params = {}) => api.get(`/performance/reviews?${new URLSearchParams(params)}`),
    createReview: (d) => api.post('/performance/reviews', d),
    getReview: (id) => api.get(`/performance/reviews/${id}`),
    updateReview: (id, d) => api.put(`/performance/reviews/${id}`, d),
    deleteReview: (id) => api.delete(`/performance/reviews/${id}`),
    goals: (params = {}) => api.get(`/performance/goals?${new URLSearchParams(params)}`),
    createGoal: (d) => api.post('/performance/goals', d),
    updateGoal: (id, d) => api.put(`/performance/goals/${id}`, d),
    getGoal: (id) => api.get(`/performance/goals/${id}`),
deleteGoal: (id) => api.delete(`/performance/goals/${id}`),

    stats: (params = {}) => api.get(`/performance/stats?${new URLSearchParams(params)}`),
  },

  // Recruitment
  recruitment: {
    jobs: (params = {}) => api.get(`/recruitment/jobs?${new URLSearchParams(params)}`),
    createJob: (d) => api.post('/recruitment/jobs', d),
    getJob: (id) => api.get(`/recruitment/jobs/${id}`),
    updateJob: (id, d) => api.put(`/recruitment/jobs/${id}`, d),
    deleteJob: (id) => api.delete(`/recruitment/jobs/${id}`),
    applications: (params = {}) => api.get(`/recruitment/applications?${new URLSearchParams(params)}`),
    createApplication: (d) => api.post('/recruitment/applications', d),
    getApplication: (id) => api.get(`/recruitment/applications/${id}`),
updateApplication: (id, d) => api.put(`/recruitment/applications/${id}`, d),

    pipeline: () => api.get('/recruitment/pipeline'),
  },

  // Onboarding
  onboarding: {
    tasks: (params = {}) => api.get(`/onboarding/tasks?${new URLSearchParams(params)}`),
    createTask: (d) => api.post('/onboarding/tasks', d),
    updateTask: (id, d) => api.put(`/onboarding/tasks/${id}`, d),
    deleteTask: (id) => api.delete(`/onboarding/tasks/${id}`),
    initialize: (empId) => api.post(`/onboarding/initialize/${empId}`),
    progress: (empId) => api.get(`/onboarding/progress/${empId}`),
    employees: () => api.get('/onboarding/employees'),
  },

  // Training
  training: {
    courses: (params = {}) => api.get(`/training/courses?${new URLSearchParams(params)}`),
    createCourse: (d) => api.post('/training/courses', d),
    getCourse: (id) => api.get(`/training/courses/${id}`),
    updateCourse: (id, d) => api.put(`/training/courses/${id}`, d),
    deleteCourse: (id) => api.delete(`/training/courses/${id}`),
    enrollments: (params = {}) => api.get(`/training/enrollments?${new URLSearchParams(params)}`),
    enroll: (d) => api.post('/training/enroll', d),
    updateEnrollment: (id, d) => api.put(`/training/enrollments/${id}`, d),
    stats: () => api.get('/training/stats'),
  },

  // Documents
  documents: {
    list: (params = {}) => api.get(`/documents?${new URLSearchParams(params)}`),
    get: (id) => api.get(`/documents/${id}`),
    create: (d) => api.post('/documents', d),
    upload: (fd) => api.postForm('/documents/upload', fd),
    update: (id, d) => api.put(`/documents/${id}`, d),
    delete: (id) => api.delete(`/documents/${id}`),
    categories: () => api.get('/documents/categories'),
  },

  // Helpdesk
  helpdesk: {
    list: (params = {}) => api.get(`/helpdesk/tickets?${new URLSearchParams(params)}`),
    tickets: (params = {}) => api.get(`/helpdesk/tickets?${new URLSearchParams(params)}`),
    create: (d) => api.post('/helpdesk/tickets', d),
    get: (id) => api.get(`/helpdesk/tickets/${id}`),
    update: (id, d) => api.put(`/helpdesk/tickets/${id}`, d),
    delete: (id) => api.delete(`/helpdesk/tickets/${id}`),
    stats: () => api.get('/helpdesk/stats'),
    categories: () => api.get('/helpdesk/categories'),
  },

  // Assets
  assets: {
    list: (params = {}) => api.get(`/assets?${new URLSearchParams(params)}`),
    create: (d) => api.post('/assets', d),
    get: (id) => api.get(`/assets/${id}`),
    update: (id, d) => api.put(`/assets/${id}`, d),
    delete: (id) => api.delete(`/assets/${id}`),
    assign: (id, d) => api.post(`/assets/${id}/assign`, d),
    stats: () => api.get('/assets/stats'),
    types: () => api.get('/assets/types'),
  },

  // Expenses
  expenses: {
    list: (params = {}) => api.get(`/expenses?${new URLSearchParams(params)}`),
    create: (d) => api.post('/expenses', d),
    get: (id) => api.get(`/expenses/${id}`),
    update: (id, d) => api.put(`/expenses/${id}`, d),
    delete: (id) => api.delete(`/expenses/${id}`),
    action: (id, action, d) => api.post(`/expenses/${id}/${action}`, d),
    stats: (params = {}) => api.get(`/expenses/stats?${new URLSearchParams(params)}`),
    categories: () => api.get('/expenses/categories'),
  },
  // Settings
  settings: {
    get: () => api.get('/settings'),
    save: (d) => api.post('/settings', d),
    public: () => fetch(`${API_BASE}/settings/public`).then(r => r.json()),
  },
};

