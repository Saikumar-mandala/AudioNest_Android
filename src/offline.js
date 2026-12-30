import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STREAM_URL } from './config';

const KEY = 'an:downloads';

export async function getDownloads() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Download a track to the app folder and remember its local file path.
export async function downloadMedia(item, onProgress) {
  if (!item?._id) throw new Error('No item to download.');
  if (!FileSystem.documentDirectory) throw new Error('Offline storage is not available on this device.');
  const dir = `${FileSystem.documentDirectory}audio/`;
  const uri = `${dir}${item._id}`;
  try { await FileSystem.makeDirectoryAsync(dir, { intermediates: true }); } catch {}
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) {
    const job = FileSystem.createDownloadResumable(STREAM_URL(item._id), uri, {}, (p) => {
      if (p?.totalBytesExpectedToWrite > 0 && onProgress) {
        onProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
      }
    });
    const out = await job.downloadAsync();
    if (!out?.uri) throw new Error('Download failed.');
  }
  const map = await getDownloads();
  map[item._id] = uri;
  await AsyncStorage.setItem(KEY, JSON.stringify(map));
  return map;
}

export async function removeDownload(id) {
  const map = await getDownloads();
  const uri = map[id];
  if (uri) {
    try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
  }
  delete map[id];
  await AsyncStorage.setItem(KEY, JSON.stringify(map));
  return map;
}
