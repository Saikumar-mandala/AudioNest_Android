import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'an:token';
const USER_KEY = 'an:user';

// SecureStore keeps the token encrypted. Fall back to AsyncStorage only when
// the native module is not available (for example on web).
async function setItem(key, value) {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function getItem(key) {
  try {
    const v = await SecureStore.getItemAsync(key);
    if (v != null) return v;
  } catch {}
  return AsyncStorage.getItem(key);
}

async function removeItem(key) {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {}
  await AsyncStorage.removeItem(key);
}

export async function getToken() {
  return getItem(TOKEN_KEY);
}
export async function getUser() {
  const raw = await getItem(USER_KEY);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export async function saveAuth(token, user) {
  await setItem(TOKEN_KEY, token);
  await setItem(USER_KEY, JSON.stringify(user));
}
export async function clearAuth() {
  await removeItem(TOKEN_KEY);
  await removeItem(USER_KEY);
}
