import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from './api';
import { getToken } from './authStorage';

// Bookmarks and playlists live on the server for signed-in users, so web and
// Android show the same data. Guests keep a local copy in AsyncStorage.
const BOOKMARKS_KEY = 'an:bookmarks';
const PLAYLISTS_KEY = 'an:playlists';

async function signedIn() {
  try {
    return !!(await getToken());
  } catch {
    return false;
  }
}

async function localBookmarks() {
  try {
    const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
    const saved = raw ? JSON.parse(raw) : [];
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

async function saveLocalBookmarks(ids) {
  try { await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(ids)); } catch {}
}

export async function loadBookmarks() {
  if (await signedIn()) {
    try {
      const res = await apiFetch('/api/bookmarks');
      if (res && Array.isArray(res.ids)) {
        await saveLocalBookmarks(res.ids);
        return res.ids;
      }
    } catch {}
  }
  return localBookmarks();
}

export async function setBookmark(mediaId, bookmarked) {
  if (!mediaId) return false;
  if (await signedIn()) {
    try {
      const res = await apiFetch('/api/bookmarks', { method: 'POST', body: { mediaId, bookmarked: !!bookmarked } });
      if (res && Array.isArray(res.ids)) {
        await saveLocalBookmarks(res.ids);
        return res.ids.includes(mediaId);
      }
    } catch {}
  }
  const cur = await localBookmarks();
  const next = bookmarked ? [...new Set([...cur, mediaId])] : cur.filter((id) => id !== mediaId);
  await saveLocalBookmarks(next);
  return next.includes(mediaId);
}

async function localPlaylists() {
  try {
    const raw = await AsyncStorage.getItem(PLAYLISTS_KEY);
    const pl = raw ? JSON.parse(raw) : [];
    return Array.isArray(pl) ? pl : [];
  } catch {
    return [];
  }
}

async function saveLocalPlaylists(next) {
  try { await AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(next)); } catch {}
}

export async function loadPlaylists() {
  if (await signedIn()) {
    try {
      const res = await apiFetch('/api/playlists');
      if (Array.isArray(res)) {
        await saveLocalPlaylists(res);
        return res;
      }
    } catch {}
  }
  return localPlaylists();
}

export async function createPlaylist(name, items = []) {
  const clean = String(name || '').trim();
  if (!clean) return localPlaylists();
  if (await signedIn()) {
    try {
      const res = await apiFetch('/api/playlists', {
        method: 'POST',
        body: { name: clean, items: items.map((m) => m._id || m).filter(Boolean) }
      });
      if (Array.isArray(res)) {
        await saveLocalPlaylists(res);
        return res;
      }
    } catch {}
  }
  const cur = await localPlaylists();
  const next = [...cur, { id: String(Date.now()), name: clean, items }];
  await saveLocalPlaylists(next);
  return next;
}

export async function deletePlaylist(id) {
  if (await signedIn()) {
    try {
      const res = await apiFetch(`/api/playlists/${id}`, { method: 'DELETE' });
      if (Array.isArray(res)) {
        await saveLocalPlaylists(res);
        return res;
      }
    } catch {}
  }
  const cur = await localPlaylists();
  const next = cur.filter((p) => p.id !== id);
  await saveLocalPlaylists(next);
  return next;
}

export async function addToPlaylist(playlistId, item) {
  if (!playlistId || !item?._id) return loadPlaylists();
  if (await signedIn()) {
    try {
      const res = await apiFetch(`/api/playlists/${playlistId}`, { method: 'PATCH', body: { addItem: item._id } });
      if (Array.isArray(res)) {
        await saveLocalPlaylists(res);
        return res;
      }
    } catch {}
  }
  const cur = await localPlaylists();
  const next = cur.map((p) => {
    if (p.id !== playlistId) return p;
    const exists = (p.items || []).some((x) => x._id === item._id);
    return exists ? p : { ...p, items: [...(p.items || []), item] };
  });
  await saveLocalPlaylists(next);
  return next;
}
