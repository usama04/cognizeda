import axios from 'axios';

// Compute a sensible default API base that works behind a path prefix and with direct IP:port
// Priority:
// 1) VITE_API_BASE_URL (absolute or relative) if provided at build-time
// 2) If the app is being served under "/cognizeda" (e.g., dev.cogniz.tech/cognizeda),
//    call the API under "/cognizedaapi"
// 3) Fallback to local dev default
function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (configured && configured.trim().length > 0) {
    return configured;
  }

  const path = window.location.pathname;

  // Prefer relative URL to avoid CORS and preserve scheme/host
  if (path.startsWith('/cognizeda')) return '/cognizedaapi/api/v1';
  if (path.startsWith('/cognizeda/')) return '/cognizedaapi/api/v1';

  // Default for local dev
  return 'http://localhost:5050/api/v1';
}

const API_BASE_URL = resolveApiBaseUrl();

// Ensure no trailing slash to avoid double slashes
const baseURL = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;

// Create axios instance with default configuration
export const apiClient = axios.create({
  baseURL: baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
});

// Request interceptor to add auth token when implemented
apiClient.interceptors.request.use(
  (config) => {
    // Log the full request details for debugging
    console.log('Axios request interceptor - Full config:', {
      method: config.method,
      baseURL: config.baseURL,
      url: config.url,
      fullURL: `${config.baseURL}${config.url}`,
      data: config.data ? 'Present' : 'None'
    });
    
    // TODO: Add authentication token when implemented
    // const token = getAuthToken();
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // Handle specific error cases
      switch (error.response.status) {
        case 401:
          // TODO: Handle unauthorized - redirect to login
          console.error('Unauthorized access');
          break;
        case 404:
          console.error('Resource not found');
          break;
        case 500:
          console.error('Server error');
          break;
      }
    } else if (error.request) {
      console.error('Network error - no response received');
    } else {
      console.error('Error setting up request');
    }
    
    return Promise.reject(error);
  }
);

export default apiClient; 