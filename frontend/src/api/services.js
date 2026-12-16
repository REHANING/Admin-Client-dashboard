/**
 * Thin, typed-by-convention wrappers around the backend. Each function returns
 * the `data` field of the API envelope so components never touch raw responses.
 */
import axiosClient from './axiosClient';

const unwrap = (promise) => promise.then((res) => res.data.data);
/** For paginated endpoints: returns { data, meta }. */
const unwrapPage = (promise) => promise.then((res) => ({ data: res.data.data, meta: res.data.meta }));

/**
 * Catalog requests normally use the browser's HTTP cache (the API sends
 * `max-age=60, stale-while-revalidate=600`). Pass { force: true } to bypass a
 * fresh cached copy and revalidate with the server (used after admin edits).
 */
const catalogOpts = ({ force } = {}) => (force ? { headers: { 'Cache-Control': 'no-cache' } } : {});

export const publicApi = {
  getPlans: (category, opts) => unwrap(axiosClient.get('/public/plans', { params: category ? { category } : {}, ...catalogOpts(opts) })),
  getDomainExtensions: (opts) => unwrap(axiosClient.get('/public/domains', catalogOpts(opts))),
  getSiteConfig: (opts) => unwrap(axiosClient.get('/public/site-config', catalogOpts(opts))),
  checkDomain: (domain) => unwrap(axiosClient.get('/public/domains/check', { params: { domain } })),
  getStatus: () => unwrap(axiosClient.get('/public/status')),
};

export const authApi = {
  login: (email, password) => unwrap(axiosClient.post('/auth/login', { email, password })),
  register: (payload) => unwrap(axiosClient.post('/auth/register', payload)),
  getMe: () => unwrap(axiosClient.get('/auth/me')),
  /** → { blob, filename } of the full personal-data export (GDPR Art. 15/20) */
  exportMyData: async () => {
    const res = await axiosClient.get('/auth/me/export', { responseType: 'blob' });
    const match = /filename="([^"]+)"/.exec(res.headers['content-disposition'] || '');
    return { blob: res.data, filename: match?.[1] || 'pkhosting-my-data.json' };
  },
  updatePrivacy: (marketingOptIn) => unwrap(axiosClient.patch('/auth/me/privacy', { marketingOptIn })),
  deleteAccount: (password) => axiosClient.delete('/auth/me', { data: { password, confirm: 'DELETE' } }).then((r) => r.data),
};

export const clientApi = {
  getDashboard: () => unwrap(axiosClient.get('/client/dashboard')),
  getSubscriptions: (params) => unwrap(axiosClient.get('/client/subscriptions', { params })),
  getSubscription: (id) => unwrap(axiosClient.get(`/client/subscriptions/${id}`)),
  purchase: (payload) => unwrap(axiosClient.post('/client/subscriptions', payload)),
  toggleSsl: (id, enabled) => unwrap(axiosClient.patch(`/client/subscriptions/${id}/ssl`, { enabled })),
  toggleAutoRenew: (id, enabled) => unwrap(axiosClient.patch(`/client/subscriptions/${id}/auto-renew`, { enabled })),
  listBackups: (id) => unwrapPage(axiosClient.get(`/client/subscriptions/${id}/backups`)),
  createBackup: (id, label) => unwrap(axiosClient.post(`/client/subscriptions/${id}/backups`, label ? { label } : {})),
  restoreBackup: (id, backupId) => axiosClient.post(`/client/subscriptions/${id}/backups/${backupId}/restore`).then((r) => r.data),
  deleteBackup: (id, backupId) => unwrap(axiosClient.delete(`/client/subscriptions/${id}/backups/${backupId}`)),
};

/** Admin-only endpoints (/api/admin). */
const crud = (base) => ({
  list: (params) => unwrap(axiosClient.get(base, { params })),
  create: (payload) => unwrap(axiosClient.post(base, payload)),
  update: (id, payload) => unwrap(axiosClient.patch(`${base}/${id}`, payload)),
  toggle: (id, isActive) => unwrap(axiosClient.patch(`${base}/${id}/toggle`, typeof isActive === 'boolean' ? { isActive } : {})),
  remove: (id) => unwrap(axiosClient.delete(`${base}/${id}`)),
});

export const adminApi = {
  stats: () => unwrap(axiosClient.get('/admin/stats')),
  monitoring: () => unwrap(axiosClient.get('/admin/monitoring')),
  plans: crud('/admin/plans'),
  domains: crud('/admin/domains'),
  siteConfig: {
    list: () => unwrap(axiosClient.get('/admin/site-config')),
    bulkUpdate: (items) => unwrap(axiosClient.put('/admin/site-config', { items })),
    reset: (keys) => unwrap(axiosClient.post('/admin/site-config/reset', keys ? { keys } : {})),
  },
  users: {
    list: (params) => unwrapPage(axiosClient.get('/admin/users', { params })),
    get: (id) => unwrap(axiosClient.get(`/admin/users/${id}`)),
    setStatus: (id, isActive) => unwrap(axiosClient.patch(`/admin/users/${id}/status`, { isActive })),
    setRole: (id, role) => unwrap(axiosClient.patch(`/admin/users/${id}/role`, { role })),
  },
  subscriptions: {
    list: (params) => unwrapPage(axiosClient.get('/admin/subscriptions', { params })),
    setStatus: (id, status, reason) => unwrap(axiosClient.patch(`/admin/subscriptions/${id}/status`, { status, ...(reason ? { reason } : {}) })),
  },
  staging: {
    list: (params) => unwrapPage(axiosClient.get('/admin/staging', { params })),
    get: (id) => unwrap(axiosClient.get(`/admin/staging/${id}`)),
    reset: (id) => unwrap(axiosClient.post(`/admin/staging/${id}/reset`)),
  },
  deployments: (params) => unwrapPage(axiosClient.get('/admin/deployments', { params })),
  deployment: (logId) => unwrap(axiosClient.get(`/admin/deployments/${logId}`)),
};

export const stagingApi = {
  /** → { name, connectedToPKHosting, label } */
  provider: () => unwrap(axiosClient.get('/staging/provider')),
  list: () => unwrap(axiosClient.get('/staging')),
  /** → { staging, latestLog } */
  get: (id) => unwrap(axiosClient.get(`/staging/${id}`)),
  /** → { staging, deploymentLogId, credentials } */
  provision: (payload) => unwrap(axiosClient.post('/staging/provision', payload)),
  updateSettings: (id, payload) => unwrap(axiosClient.patch(`/staging/${id}/settings`, payload)),
  clone: (id) => unwrap(axiosClient.post(`/staging/${id}/clone`)),
  reset: (id) => unwrap(axiosClient.post(`/staging/${id}/reset`)),
  deploy: (id, { scope = 'full', createBackup = true } = {}) =>
    unwrap(axiosClient.post(`/staging/${id}/deploy`, { confirm: true, scope, createBackup })),
  destroy: (id) => unwrap(axiosClient.delete(`/staging/${id}`)),
  logs: (id, params) => unwrapPage(axiosClient.get(`/staging/${id}/logs`, { params })),
  deployments: (params) => unwrapPage(axiosClient.get('/staging/deployments', { params })),
  deployment: (logId) => unwrap(axiosClient.get(`/staging/deployments/${logId}`)),
};
