import axios from 'axios';

/**
 * Single HTTP client. The backend keeps the login in a session cookie and expects the
 * XSRF-TOKEN cookie echoed in the X-XSRF-TOKEN header (axios does this for same-origin calls).
 */
const client = axios.create({
  baseURL: '/api',
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

/** Normalised error thrown by every API call: { status, message, errors }. */
export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

const listeners = new Set();

/** Lets the auth layer react when the session expires (401 on a normal request). */
export function onSessionExpired(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let csrfRefreshPromise = null;

function refreshCsrfToken() {
  if (!csrfRefreshPromise) {
    csrfRefreshPromise = client.get('/auth/csrf').finally(() => {
      csrfRefreshPromise = null;
    });
  }
  return csrfRefreshPromise;
}

function clearStaleCsrfHeader(config) {
  if (typeof config.headers?.delete === 'function') {
    config.headers.delete('X-XSRF-TOKEN');
  } else if (config.headers) {
    delete config.headers['X-XSRF-TOKEN'];
  }
}

function toApiError(error) {
  if (!error.response) {
    return new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  const { status, data } = error.response;
  const message = data?.message || 'Something went wrong. Please try again.';
  return new ApiError(status, message, data?.errors);
}

client.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const config = error.config;
    const isCsrfError = error.response?.status === 403 && error.response?.headers?.['x-auth-reason'] === 'csrf';
    if (isCsrfError && config && !config._csrfRetried) {
      config._csrfRetried = true;
      clearStaleCsrfHeader(config);
      await refreshCsrfToken().catch(() => {});
      return client.request(config);
    }

    const apiError = toApiError(error);
    const isAuthCall = config?.url?.startsWith('/auth/');
    if (apiError.status === 401 && !isAuthCall) listeners.forEach((listener) => listener());
    return Promise.reject(apiError);
  },
);

export default client;
