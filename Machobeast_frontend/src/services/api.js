import axios from 'axios';

export const PRODUCTION_BACKEND_URL = 'https://machobeast-backend.onrender.com';

export const getServerBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) {
    return envUrl.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  }
  return import.meta.env.PROD ? PRODUCTION_BACKEND_URL : 'http://localhost:5000';
};

const getBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) {
    return envUrl.endsWith('/api/v1') ? envUrl : `${envUrl.replace(/\/+$/, '')}/api/v1`;
  }
  return import.meta.env.PROD ? `${PRODUCTION_BACKEND_URL}/api/v1` : '/api/v1';
};

const API = axios.create({
  baseURL: getBaseUrl(),
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request Interceptor: Attach JWT Token from localStorage if exists
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('machobeast_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Global Error Handler
API.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred';
    
    // Auto logout if 401 Unauthorized
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('machobeast_token');
      localStorage.removeItem('machobeast_user');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('machobeast:unauthorized'));
      }
    }

    return Promise.reject(
      Object.assign(new Error(message), {
        status: error.response?.status,
        data: error.response?.data
      })
    );
  }
);

export default API;
