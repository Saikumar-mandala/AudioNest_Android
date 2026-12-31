// Backend base URL. Override with EXPO_PUBLIC_API_URL env or app.json extra.backendUrl.
import Constants from 'expo-constants';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromAppJson = Constants.expoConfig?.extra?.backendUrl;
// Fallback is the live Render backend.
export const API_BASE = (fromEnv || fromAppJson || 'https://audionest-gr5o.onrender.com').replace(/\/$/, '');
export const STREAM_URL = (id) => `${API_BASE}/api/media/stream/${id}`;

// The web API returns posterSrc as a relative path like /api/media/poster/<id>.
// React Native needs a full URL, so add the backend address when it is relative.
// The updatedAt version makes the same image URL load fresh after an edit,
// because React Native would show the old cached image otherwise.
export const POSTER_URL = (m) => {
  const raw = m?.posterSrc || m?.posterUrl;
  if (!raw) return null;
  if (raw.startsWith('data:')) return raw;
  let url = /^https?:\/\//i.test(raw)
    ? raw
    : `${API_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
  const stamp = m?.updatedAt ? new Date(m.updatedAt).getTime() : NaN;
  const version = Number.isFinite(stamp) ? String(stamp) : (m?.updatedAt ? encodeURIComponent(String(m.updatedAt)) : '');
  if (version) url += `${url.includes('?') ? '&' : '?'}v=${version}`;
  return url;
};
