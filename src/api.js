import { API_BASE } from './config';
import { getToken, clearAuth } from './authStorage';

// AuthContext registers a callback here, so an expired session signs the user out.
let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export async function apiFetch(path, { method = 'GET', body, params } = {}) {
  const token = await getToken();
  const url = new URL(path, API_BASE);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    }
  }
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  // FormData uploads (for example a new poster image) go through XMLHttpRequest.
  // React Native handles multipart file uploads more reliably with XHR.
  if (isForm) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, url.toString());
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.onload = async () => {
        let data = null;
        try { data = JSON.parse(xhr.responseText); } catch { data = null; }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
          return;
        }
        if (xhr.status === 401 && !path.startsWith('/api/auth/')) {
          try { await clearAuth(); } catch {}
          try { unauthorizedHandler?.(); } catch {}
        }
        const err = new Error(data?.error || `Request failed (${xhr.status})`);
        err.status = xhr.status;
        err.data = data;
        reject(err);
      };
      xhr.onerror = () => reject(new Error('Cannot reach the server. Check your internet connection and try again.'));
      xhr.ontimeout = () => reject(new Error('The upload timed out. Try again.'));
      xhr.send(body);
    });
  }

  let res;
  try {
    res = await fetch(url.toString(), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (e) {
    const err = new Error('Cannot reach the server. Check your internet connection and try again.');
    err.cause = e;
    throw err;
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) {
    // Invalid or expired token on a normal API call: clear the saved session.
    if (res.status === 401 && !path.startsWith('/api/auth/')) {
      try { await clearAuth(); } catch {}
      try { unauthorizedHandler?.(); } catch {}
    }
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
