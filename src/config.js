// Backend base URL. Override with EXPO_PUBLIC_API_URL env or app.json extra.backendUrl.
import Constants from 'expo-constants';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
// Hardcoded LAN IP so the app always reaches the backend on a real device.
export const API_BASE = (fromEnv || 'http://192.168.1.81:3000').replace(/\/$/, '');
export const STREAM_URL = (id) => `${API_BASE}/api/media/stream/${id}`;
export const POSTER_URL = (m) => m?.posterSrc || m?.posterUrl || null;
