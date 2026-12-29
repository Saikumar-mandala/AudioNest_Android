// Backend base URL. Override with EXPO_PUBLIC_API_URL env or app.json extra.backendUrl.
import Constants from 'expo-constants';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromAppJson = Constants.expoConfig?.extra?.backendUrl;
// Fallback is the live Render backend.
export const API_BASE = (fromEnv || fromAppJson || 'https://audionest-gr5o.onrender.com').replace(/\/$/, '');
export const STREAM_URL = (id) => `${API_BASE}/api/media/stream/${id}`;
export const CAPTIONS_URL = (m) => (m?.captionsDriveFileId ? `${API_BASE}/api/media/captions/${m._id}` : null);

// The web API returns posterSrc as a relative path like /api/media/poster/<id>.
// React Native needs a full URL, so add the backend address when it is relative.
export const POSTER_URL = (m) => {
  const raw = m?.posterSrc || m?.posterUrl;
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  return `${API_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
};
