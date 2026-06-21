import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE,
});

// Attach Authorization header if recruiter token exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('recruiter_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const authService = {
  login: async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.token) {
      localStorage.setItem('recruiter_token', res.data.token);
      localStorage.setItem('recruiter_name', res.data.name);
    }
    return res.data;
  },
  register: async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    if (res.data.token) {
      localStorage.setItem('recruiter_token', res.data.token);
      localStorage.setItem('recruiter_name', res.data.name);
    }
    return res.data;
  },
  logout: () => {
    localStorage.removeItem('recruiter_token');
    localStorage.removeItem('recruiter_name');
  }
};

export const jobService = {
  create: async (title, description) => {
    const res = await api.post('/jobs', { title, description });
    return res.data;
  },
  getAll: async () => {
    const res = await api.get('/jobs');
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/jobs/${id}`);
    return res.data;
  }
};

export const candidateService = {
  invite: async (name, email, jobId) => {
    const res = await api.post('/candidates/invite', { name, email, jobId });
    return res.data;
  },
  uploadResume: async (formData) => {
    const res = await api.post('/candidates/upload-resume', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return res.data;
  },
  getByJobId: async (jobId) => {
    const res = await api.get(`/candidates/job/${jobId}`);
    return res.data;
  }
};

export const testService = {
  verify: async (token) => {
    const res = await api.get(`/test/verify/${token}`);
    return res.data;
  },
  start: async (token) => {
    const res = await api.post(`/test/start/${token}`);
    return res.data;
  },
  runCode: async (code, questionId, jobId) => {
    const res = await api.post('/test/run', { code, questionId, jobId });
    return res.data;
  },
  submitTest: async (token, submissions) => {
    const res = await api.post(`/test/submit/${token}`, { submissions });
    return res.data;
  }
};

export default api;
