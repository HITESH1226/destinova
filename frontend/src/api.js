/**
 * Shared helper for talking to the Django backend API.
 * Automatically attaches the saved login token and turns server errors
 * into a simple readable message.
 */
const TOKEN_KEY = 'destinova_token';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/** Read the saved login token from browser localStorage. */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

/** Save a new login token (or remove it when token is null). */
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/** Core fetch wrapper used by api.get, api.post, api.patch, api.put, and api.del. */
export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  // Set JSON content-type unless we are uploading a file (FormData)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  // Attach login token so Django knows who is making the request
  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  // Convert error responses (400, 401, 402, 403, 404, 500) into a clean Error object
  if (!res.ok) {
    let message = 'Something went wrong. Please try again.';
    if (data) {
      if (typeof data.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data.detail)) {
        message = data.detail[0];
      } else if (typeof data === 'object') {
        const firstKey = Object.keys(data)[0];
        const val = data[firstKey];
        if (Array.isArray(val)) message = `${firstKey}: ${val[0]}`;
        else if (typeof val === 'string') message = `${firstKey}: ${val}`;
      }
    }
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

/** Shortcut methods for calling Django API endpoints. */
export const api = {
  get: (path) => apiFetch(path, { method: 'GET' }),
  post: (path, body) => apiFetch(path, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body || {}) }),
  patch: (path, body) => apiFetch(path, { method: 'PATCH', body: JSON.stringify(body || {}) }),
  put: (path, body) => apiFetch(path, { method: 'PUT', body: JSON.stringify(body || {}) }),
  del: (path) => apiFetch(path, { method: 'DELETE' }),
};
