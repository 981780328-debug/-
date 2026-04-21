import { User, ClassRoom, Student, ObservationRecord, EvaluationStandard } from '../types';

const API_URL = '/api';

const getHeaders = () => {
  const token = localStorage.getItem('kidosport_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

const request = async (endpoint: string, options: RequestInit = {}) => {
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: { ...getHeaders(), ...options.headers }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'API Request Failed');
  }
  return res.json();
};

export const api = {
  auth: {
    login: (data: any) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    register: (data: any) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request('/auth/me')
  },
  users: {
    get: () => request('/users'),
    createOrUpdate: (user: User) => request('/users', { method: 'POST', body: JSON.stringify(user) }),
    batchCreate: (users: User[]) => request('/users/batch', { method: 'POST', body: JSON.stringify(users) }),
    delete: (id: string) => request(`/users/${id}`, { method: 'DELETE' })
  },
  classes: {
    get: () => request('/classes'),
    createOrUpdate: (cls: ClassRoom) => request('/classes', { method: 'POST', body: JSON.stringify(cls) }),
    batchCreate: (classes: ClassRoom[]) => request('/classes/batch', { method: 'POST', body: JSON.stringify(classes) }),
    delete: (id: string) => request(`/classes/${id}`, { method: 'DELETE' })
  },
  students: {
    get: () => request('/students'),
    createOrUpdate: (student: Student) => request('/students', { method: 'POST', body: JSON.stringify(student) }),
    batchCreate: (students: Student[]) => request('/students/batch', { method: 'POST', body: JSON.stringify(students) }),
    delete: (id: string) => request(`/students/${id}`, { method: 'DELETE' })
  },
  records: {
    get: () => request('/records'),
    batchCreate: (records: ObservationRecord[]) => request('/records/batch', { method: 'POST', body: JSON.stringify(records) })
  },
  config: {
    get: () => request('/config'),
    update: (activeStandard: EvaluationStandard) => request('/config', { method: 'POST', body: JSON.stringify({ activeStandard }) })
  },
  maintenance: {
    getBackup: () => request('/backup'),
    restore: (data: any) => request('/restore', { method: 'POST', body: JSON.stringify(data) })
  },
  fitnessRecords: {
    get: () => request('/fitness-records'),
    createOrUpdate: (record: any) => request('/fitness-records', { method: 'POST', body: JSON.stringify(record) })
  },
  homeExerciseLogs: {
    get: () => request('/home-exercise-logs'),
    create: (log: any) => request('/home-exercise-logs', { method: 'POST', body: JSON.stringify(log) })
  },
  ai: {
    generate: (prompt: string, responseFormat?: 'json' | 'text', mediaData?: string, mimeType?: string) => request('/ai/generate', { method: 'POST', body: JSON.stringify({ prompt, responseFormat, mediaData, mimeType }) })
  }
};
