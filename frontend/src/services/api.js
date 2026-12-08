import axios from 'axios';

const rawBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${rawBaseUrl}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (!config.headers.Authorization) {
    try {
      const saved = localStorage.getItem('medislot_auth');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.token) {
          config.headers.Authorization = `Bearer ${parsed.token}`;
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    }
  }
  return config;
});

export default api;
