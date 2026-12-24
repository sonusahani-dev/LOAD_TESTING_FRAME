import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor for auth token
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Don't redirect on auth errors - let the app handle it
        if (error.response?.status === 401) {
            console.warn('Authentication required for this request');
        }
        return Promise.reject(error);
    }
);

// Test API
export const testsApi = {
    getAll: (params) => api.get('/tests', { params }),
    getById: (id) => api.get(`/tests/${id}`),
    create: (data) => api.post('/tests', data),
    update: (id, data) => api.put(`/tests/${id}`, data),
    delete: (id) => api.delete(`/tests/${id}`),
    run: (id) => api.post(`/tests/${id}/run`),
    stop: (id) => api.post(`/tests/${id}/stop`),
    getRuns: (id, params) => api.get(`/tests/${id}/runs`, { params }),
    getTemplates: (engine) => api.get('/tests/templates', { params: { engine } }),
    createDashboard: (id) => api.post(`/tests/${id}/dashboard`),
};

// Metrics API
export const metricsApi = {
    getHealth: () => api.get('/metrics/health'),
    getTestRunMetrics: (runId, params) => api.get(`/metrics/runs/${runId}`, { params }),
    getTestRunSummary: (runId) => api.get(`/metrics/runs/${runId}/summary`),
    getPrometheusMetrics: (testName, params) => api.get(`/metrics/prometheus/${testName}`, { params }),
    getInfrastructure: (params) => api.get('/metrics/infrastructure', { params }),
    getTargets: () => api.get('/metrics/targets'),
    getAvailable: () => api.get('/metrics/available'),
};

// Reports API
export const reportsApi = {
    generate: (runId, format = 'json') => api.get(`/reports/${runId}`, { params: { format } }),
    compare: (runId1, runId2) => api.get('/reports/compare', { params: { runId1, runId2 } }),
    getTrends: (testId, params) => api.get(`/reports/trends/${testId}`, { params }),
};

// Users API
export const usersApi = {
    register: (data) => api.post('/users/register', data),
    login: (data) => api.post('/users/login', data),
    getMe: () => api.get('/users/me'),
    updateProfile: (data) => api.put('/users/me', data),
    changePassword: (data) => api.put('/users/password', data),
    generateApiKey: () => api.post('/users/api-key'),
    getAll: (params) => api.get('/users', { params }),
    update: (id, data) => api.put(`/users/${id}`, data),
    delete: (id) => api.delete(`/users/${id}`),
};

export default api;
