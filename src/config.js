// Backend base URL. Override with EXPO_PUBLIC_API_URL env or app.json extra.backendUrl.
import Constants from 'expo-constants';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromAppJson = Constants.expoConfig?.extra?.backendUrl;
// Fallback is the LAN address for local development only.
export const API_BASE = (fromEnv || fromAppJson || 'https://audionest-gr5o.onrender.com').replace(/\/$/, '');
export const STREAM_URL = (id) => `${API_BASE}/api/media/stream/${id}`;
export const POSTER_URL = (m) => m?.posterSrc || m?.posterUrl || null;
