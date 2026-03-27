import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

// Create axios instance
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

// Services API
export const servicesAPI = {
  getAll: () => api.get('/services'),
  getOne: (id) => api.get(`/services/${id}`),
};

// Topology API
export const topologyAPI = {
  get: () => api.get('/topology'),
  import: (data) => api.post('/topology/import', data),
};

// Incidents API
export const incidentsAPI = {
  getAll: (params = {}) => api.get('/incidents', { params }),
  getOne: (id) => api.get(`/incidents/${id}`),
  create: (data) => api.post('/incidents', data),
  update: (id, data) => api.patch(`/incidents/${id}`, data),
  refreshCorrelation: (id) => api.post(`/incidents/${id}/refresh-correlation`),
  refreshRCA: (id) => api.post(`/incidents/${id}/refresh-rca`),
  getEvidencePack: (id) => api.get(`/incidents/${id}/evidence-pack`),
  getAuditEvents: (id) => api.get(`/incidents/${id}/audit-events`),
  getSimilar: (id) => api.get(`/incidents/${id}/similar-incidents`),
};

// Events/Ingestion API
export const eventsAPI = {
  ingestMetric: (data) => api.post('/events/metrics', data),
  ingestLog: (data) => api.post('/events/logs', data),
  ingestChange: (data) => api.post('/events/changes', data),
};

// Copilot API
export const copilotAPI = {
  chat: (incident_id, message) => api.post('/copilot/chat', { incident_id, message }),
  getContext: (incident_id) => api.get(`/copilot/context/${incident_id}`),
};

// Actions API
export const actionsAPI = {
  propose: (data) => api.post('/actions/propose', data),
  getOne: (id) => api.get(`/actions/${id}`),
  evaluatePolicy: (id) => api.post(`/actions/${id}/evaluate-policy`),
  approve: (id) => api.post(`/actions/${id}/approve`),
  reject: (id, reason) => api.post(`/actions/${id}/reject`, null, { params: { reason } }),
  execute: (id) => api.post(`/actions/${id}/execute`),
  verify: (id) => api.post(`/actions/${id}/verify`),
};

// Dashboard API
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getRecentActivity: (limit = 20) => api.get('/dashboard/recent-activity', { params: { limit } }),
};

// Seed API
export const seedAPI = {
  seed: () => api.post('/seed'),
};

export default api;
