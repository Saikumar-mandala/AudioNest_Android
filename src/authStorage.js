import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'an:token';
const USER_KEY = 'an:user';

export async function getToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}
export async function getUser() {
  const raw = await AsyncStorage.getItem(USER_KEY);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export async function saveAuth(token, user) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}
export async function clearAuth() {
  await AsyncStorage.removeItem(TOKEN_KEY);
  await AsyncStorage.removeItem(USER_KEY);
}
