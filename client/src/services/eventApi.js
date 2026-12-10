import axios from 'axios';
import { supabase } from './supabase';
import { getApiBaseUrl } from './apiConfig';

const API_BASE = `${getApiBaseUrl()}/api/events`;
const RENDER_API_BASE = 'https://labs-backend-ra23.onrender.com/api/events';

const eventApi = axios.create({
  baseURL: API_BASE,
  timeout: 65000,
  headers: {
    'Content-Type': 'application/json',
  },
});

eventApi.interceptors.request.use(async (config) => {
  try {
    const { data } = await supabase.auth.getSession();
    const accessToken = data?.session?.access_token;
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
  } catch {
    // Ignore session fetch failure for public endpoints
  }

  try {
    const mockRaw = localStorage.getItem('mockUser');
    const mockDataRaw = localStorage.getItem('mockUserData');
    if (mockRaw) {
      const mock = JSON.parse(mockRaw);
      if (mock?.email === 'admin@aclap.org' && mock?.uid === 'master-root') {
        config.headers['X-Dev-Root-Email'] = mock.email;
        config.headers['X-Dev-Root-Uid'] = mock.uid;
      }
      if (mock?.email) {
        config.headers['X-Admin-Email'] = mock.email;
      }
    }
    if (mockDataRaw) {
      const mockData = JSON.parse(mockDataRaw);
      if (mockData?.role) {
        config.headers['X-Admin-Role'] = mockData.role;
      }
      if (mockData?.district) {
        config.headers['X-Admin-District'] = mockData.district;
      }
    }
  } catch {
    // Ignore localStorage parse error
  }

  return config;
});

// Automatic fallback to Render backend if local server (port 5001) is not running
eventApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config;
    if (
      config &&
      !config._retriedOnRender &&
      !error.response &&
      API_BASE !== RENDER_API_BASE
    ) {
      config._retriedOnRender = true;
      config.baseURL = RENDER_API_BASE;
      if (typeof config.url === 'string' && config.url.startsWith(API_BASE)) {
        config.url = config.url.slice(API_BASE.length);
      }
      return eventApi.request(config);
    }
    return Promise.reject(error);
  }
);

export default eventApi;
