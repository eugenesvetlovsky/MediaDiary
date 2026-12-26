import axios from 'axios';

const API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('mediadiary_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/users/me'),
  updateMe: (data) => api.patch('/users/me', data),
};

export const catalogAPI = {
  getItems: (params) => api.get('/catalog/', { params }),
  getItemDetail: (id) => api.get(`/catalog/${id}`),
  createItem: (data) => api.post('/catalog/', data),
  getPendingItems: (params) => api.get('/catalog/pending', { params }),
  moderateItem: (id, data) => api.patch(`/catalog/${id}/moderate`, data),
};

export const libraryAPI = {
  getItems: (params) => api.get('/library/', { params }),
  createItem: (data) => api.post('/library/', data),
  updateItem: (id, data) => api.patch(`/library/${id}`, data),
  deleteItem: (id) => api.delete(`/library/${id}`),
};

export default api;