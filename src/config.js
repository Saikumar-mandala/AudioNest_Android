// Backend base URL. Override with EXPO_PUBLIC_API_URL env or app.json extra.backendUrl.
import Constants from 'expo-constants';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromConfig = Constants.expoConfig?.extra?.backendUrl;
// 10.0.2.2 is the Android emulator's alias for the host machine's localhost.
export const API_BASE = (fromEnv || fromConfig || 'http://192.168.1.81:3000').replace(/\/$/, '');
export const STREAM_URL = (id) => `${API_BASE}/api/media/stream/${id}`;
export const POSTER_URL = (m) => m?.posterSrc || m?.posterUrl || null;
