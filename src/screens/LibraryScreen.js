import React, { useCallback, useMemo, useState, useEffect } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator, ScrollView, RefreshControl, Alert, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import MediaCard from '../components/MediaCard';
import Focusable from '../components/Focusable';
import MediaMenuSheet from '../components/MediaMenuSheet';
import AddToPlaylistSheet from '../components/AddToPlaylistSheet';
import { loadBookmarks, loadPlaylists, createPlaylist as createPlaylistApi, deletePlaylist as deletePlaylistApi } from '../userLibrary';
import Select from '../components/Select';
import { useLayout } from '../useLayout';
import { useTvFocused } from '../useTvFocus';
import { colors, radius } from '../theme';

const BOOKMARKS_KEY = 'an:bookmarks';

const CATEGORIES = [
  { key: 'songs', label: 'All Songs', icon: 'musical-notes', color: '#5b6bd6' },
  { key: 'audio', label: 'Audio Songs', icon: 'musical-notes', color: '#5b6bd6' },
  { key: 'video', label: 'Video Songs', icon: 'movie-open-outline', color: '#b91c1c' },
  { key: 'folders', label: 'Folders', icon: 'folder', color: '#3f8efc' },
  { key: 'hierarchy', label: 'Folders Hierarchy', icon: 'git-branch', color: '#3f6ffc' },
  { key: 'albums', label: 'Albums', icon: 'albums', color: '#6c63d8' },
  { key: 'artists', label: 'Artists', icon: 'mic', color: '#6f5fd0' },
  { key: 'albumartists', label: 'Album Artists', icon: 'people', color: '#7b6bd6' },
  { key: 'genres', label: 'Genres', icon: 'pricetag', color: '#8a5fa8' },
  { key: 'years', label: 'Years', icon: 'calendar', color: '#3aa5b5' },
  { key: 'composers', label: 'Composers', icon: 'person', color: '#2f8f6b' },
  { key: 'playlists', label: 'Playlists', icon: 'list', color: '#b06a5a' },
  { key: 'streams', label: 'Streams', icon: 'radio', color: '#5aa87a' },
  { key: 'queue', label: 'Queue', icon: 'reorder-three', color: '#8a8a4a' },
  { key: 'bookmarks', label: 'Bookmarks', icon: 'bookmark', color: '#4f7ef0' },
  { key: 'mostplayed', label: 'Most Played', icon: 'play-circle', color: '#b57edc' },
  { key: 'toprated', label: 'Top Rated', icon: 'star', color: '#5f8a8b' },
  { key: 'lowrated', label: 'Low Rated', icon: 'star-outline', color: '#4a5259' },
  { key: 'recentlyplayed', label: 'Recently Played', icon: 'time', color: '#4c5bb5' },
  { key: 'recentlyadded', label: 'Recently Added', icon: 'add-circle', color: '#4a7a4a' }
];

const SORT_OPTIONS = [
  { value: '', label: 'Default order' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A-Z' },
  { value: 'title_desc', label: 'Title Z-A' },
  { value: 'plays', label: 'Most played' },
  { value: 'rating_desc', label: 'Top rated' },
  { value: 'last_played', label: 'Recently played' }
];

function sortList(list, sort) {
  if (!sort) return list;
  const titleOf = (m) => String(m?.title || '');
  const arr = [...list];
  arr.sort((a, b) => {
    switch (sort) {
      case 'oldest': return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      case 'title': return titleOf(a).localeCompare(titleOf(b), undefined, { sensitivity: 'base', numeric: true });
      case 'title_desc': return titleOf(b).localeCompare(titleOf(a), undefined, { sensitivity: 'base', numeric: true });
      case 'plays': return Number(b.playCount || 0) - Number(a.playCount || 0);
      case 'rating_desc': return Number(b.rating || 0) - Number(a.rating || 0);
      case 'last_played': return new Date(b.lastPlayedAt || 0) - new Date(a.lastPlayedAt || 0);
      case 'newest':
      default: return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    }
  });
  return arr;
}

const GROUP_META = {
  albums: { title: 'Albums', field: 'album', param: 'album', icon: 'albums' },
  artists: { title: 'Artists', field: 'singer', param: 'singer', icon: 'mic' },
  albumartists: { title: 'Album Artists', field: 'singer', param: 'singer', icon: 'people' },
  genres: { title: 'Genres', field: 'tags', param: 'tag', icon: 'pricetag' },
  years: { title: 'Years', field: 'year', param: 'year', icon: 'calendar' },
  composers: { title: 'Composers', field: 'musicDirector', param: 'composer', icon: 'person' }
};

export default function LibraryScreen({ navigation, route }) {
  const { isAdmin } = useAuth();
  const player = usePlayer();
  const insets = useSafeAreaInsets();
  const { isWide, isTV, columns, contentWidth, gap } = useLayout();
  const tvFocused = useTvFocused();
  const cardW = isWide ? 180 : 138;
  const gridCardW = (contentWidth - 32 - (columns - 1) * gap) / columns;

  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [bookmarkIds, setBookmarkIds] = useState([]);

  const [cat, setCat] = useState('');
  const [folderParam, setFolderParam] = useState('');
  const [albumParam, setAlbumParam] = useState('');
  const [singerParam, setSingerParam] = useState('');
  const [tagParam, setTagParam] = useState('');
  const [yearParam, setYearParam] = useState('');
  const [composerParam, setComposerParam] = useState('');

  const [sort, setSort] = useState('');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleting, setDeleting] = useState(false);

  const [playlists, setPlaylists] = useState([]);
  const [playlistName, setPlaylistName] = useState('');
  const [streams, setStreams] = useState([]);
  const [streamName, setStreamName] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [menuItem, setMenuItem] = useState(null);
  const [playlistItem, setPlaylistItem] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [media, fl] = await Promise.all([
        apiFetch('/api/media'),
        apiFetch('/api/folders').catch(() => [])
      ]);
      setItems(Array.isArray(media) ? media : media?.items || []);
      setFolders(Array.isArray(fl) ? fl : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadBookmarks = async () => {
    try {
      const saved = await loadBookmarks();
      setBookmarkIds(Array.isArray(saved) ? saved : []);
    } catch { setBookmarkIds([]); }
    try {
      const pl = await loadPlaylists();
      setPlaylists(Array.isArray(pl) ? pl : []);
    } catch {}
    try {
      const st = JSON.parse(await AsyncStorage.getItem('an:streams') || '[]');
      setStreams(Array.isArray(st) ? st : []);
    } catch {}
  };

  const createPlaylist = async () => {
    const name = playlistName.trim();
    if (!name || !player.queue.length) return;
    const list = await createPlaylistApi(name, player.queue);
    setPlaylists(Array.isArray(list) ? list : []);
    setPlaylistName('');
  };
  const deletePlaylist = async (id) => {
    const list = await deletePlaylistApi(id);
    setPlaylists(Array.isArray(list) ? list : []);
  };

  const saveStreams = async (next) => {
    setStreams(next);
    try { await AsyncStorage.setItem('an:streams', JSON.stringify(next)); } catch {}
  };
  const addStream = async () => {
    const name = streamName.trim();
    const url = streamUrl.trim();
    if (!name || !url) return;
    await saveStreams([...streams, { id: String(Date.now()), name, url }]);
    setStreamName('');
    setStreamUrl('');
  };
  const deleteStream = async (id) => saveStreams(streams.filter((s) => s.id !== id));

  useFocusEffect(useCallback(() => {
    load();
    loadBookmarks();
  }, []));
  useEffect(() => {
    if (route?.params?.kind && ['audio', 'video'].includes(route.params.kind)) {
      setCat(route.params.kind);
    }
  }, [route?.params?.kind]);

  const uniq = (vals) => [...new Set(vals.filter(Boolean).map(String))].sort();

  const stats = useMemo(() => {
    const genreVals = items.flatMap((m) => (Array.isArray(m.tags) ? m.tags : []));
    const folderCounts = {};
    folders.forEach((f) => { folderCounts[String(f._id)] = items.filter((m) => String(m.folder?._id) === String(f._id)).length; });
    folderCounts.none = items.filter((m) => !m.folder).length;
    return {
      songs: items.length,
      folders: folders.length,
      hierarchy: folders.length,
      albums: uniq(items.map((m) => m.album)).length,
      artists: uniq(items.map((m) => m.singer)).length,
      albumartists: uniq(items.map((m) => m.singer)).length,
      genres: uniq(genreVals).length,
      years: uniq(items.map((m) => m.year)).length,
      composers: uniq(items.map((m) => m.musicDirector)).length,
      mostplayed: items.filter((m) => Number(m.playCount || 0) > 0).length,
      toprated: items.filter((m) => Number(m.rating || 0) > 0).length,
      lowrated: items.filter((m) => m.rating !== undefined).length,
      recentlyplayed: items.filter((m) => m.lastPlayedAt).length,
      recentlyadded: items.length,
      bookmarks: bookmarkIds.filter((id) => items.some((m) => m._id === id)).length,
      folderCounts
    };
  }, [items, folders, bookmarkIds]);

  const songsFor = (filter) => {
    let list = [...items];
    if (filter.folder === 'none') list = list.filter((m) => !m.folder);
    else if (filter.folder) list = list.filter((m) => String(m.folder?._id) === filter.folder);
    if (filter.album) list = list.filter((m) => String(m.album) === filter.album);
    if (filter.singer) list = list.filter((m) => String(m.singer) === filter.singer);
    if (filter.tag) list = list.filter((m) => Array.isArray(m.tags) && m.tags.includes(filter.tag));
    if (filter.year) list = list.filter((m) => String(m.year) === filter.year);
    if (filter.composer) list = list.filter((m) => String(m.musicDirector) === filter.composer);
    return list;
  };

  const groupsFor = (meta) => {
    const map = new Map();
    for (const m of items) {
      const value = meta.field === 'tags' ? (Array.isArray(m.tags) ? m.tags : []) : [m[meta.field]];
      for (const v of value) {
        if (v === undefined || v === null || String(v).trim() === '') continue;
        const key = String(v);
        if (!map.has(key)) map.set(key, 0);
        map.set(key, map.get(key) + 1);
      }
    }
    return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  };

  const go = (nextCat, params = {}) => {
    setCat(nextCat);
    setFolderParam(params.folder || '');
    setAlbumParam(params.album || '');
    setSingerParam(params.singer || '');
    setTagParam(params.tag || '');
    setYearParam(params.year || '');
    setComposerParam(params.composer || '');
  };

  const backToMenu = () => {
    setCat('');
    setFolderParam(''); setAlbumParam(''); setSingerParam(''); setTagParam(''); setYearParam(''); setComposerParam('');
  };

  const activeFilterLabel = () => {
    if (folderParam) return folderParam === 'none' ? 'Main folder' : (folders.find((f) => f._id === folderParam)?.name || 'Folder');
    if (albumParam) return albumParam;
    if (singerParam) return singerParam;
    if (tagParam) return tagParam;
    if (yearParam) return yearParam;
    if (composerParam) return composerParam;
    return '';
  };

  // selection (admin)
  const toggleSelectMode = () => { setSelectionMode((v) => !v); setSelectedIds([]); };
  const toggleSelected = (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allItems = useMemo(() => items, [items]);
  const allSelected = allItems.length > 0 && selectedIds.length === allItems.length;
  const toggleSelectAll = () => setSelectedIds(allSelected ? [] : allItems.map((m) => m._id));
  const deleteSelected = () => {
    if (!selectedIds.length || deleting) return;
    Alert.alert('Delete selected items?', `This deletes ${selectedIds.length} item(s). Cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setDeleting(true);
        try {
          const res = await apiFetch('/api/media/bulk', { method: 'DELETE', body: { ids: selectedIds } });
          const deleted = res?.deleted ?? res?.deletedIds?.length ?? 0;
          const failed = res?.failed?.length || 0;
          setSelectedIds([]); setSelectionMode(false);
          if (failed) Alert.alert('Some items were not deleted', `${deleted} deleted. ${failed} failed.`);
          await load();
        } catch (e) { Alert.alert('Delete failed', e.message || 'Could not delete.'); }
        finally { setDeleting(false); }
      }}
    ]);
  };

  const play = (m, list) => { player.playKind(m, list); navigation.navigate('Player'); };
  const showQueueMenu = (m) => setMenuItem(m);
  const playAll = (list, opts) => { player.playAll(list, opts); navigation.navigate('Player'); };

  if (loading && items.length === 0) return <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>;
  if (error && items.length === 0) return <View style={styles.center}><Text style={styles.err}>{error}</Text></View>;

  const counts = stats;

  // ---------- category views ----------
  if (cat) {
    const meta = GROUP_META[cat];
    const showSongs = cat === 'songs' || cat === 'audio' || cat === 'video' || cat === 'recentlyadded' || cat === 'mostplayed' || cat === 'toprated' || cat === 'lowrated' || cat === 'recentlyplayed' || cat === 'bookmarks';

    let list = [];
    let title = CATEGORIES.find((c) => c.key === cat)?.label || 'Library';
    if (cat === 'songs') list = songsFor({ folder: folderParam, album: albumParam, singer: singerParam, tag: tagParam, year: yearParam, composer: composerParam });
    else if (cat === 'audio') list = items.filter((m) => m.kind === 'audio');
    else if (cat === 'video') list = items.filter((m) => m.kind === 'video');
    else if (cat === 'recentlyadded') list = [...items].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (cat === 'mostplayed') list = items.filter((m) => Number(m.playCount || 0) > 0).sort((a, b) => Number(b.playCount || 0) - Number(a.playCount || 0));
    else if (cat === 'toprated') list = items.filter((m) => Number(m.rating || 0) > 0).sort((a, b) => Number(b.rating) - Number(a.rating));
    else if (cat === 'lowrated') list = [...items].sort((a, b) => Number(a.rating || 0) - Number(b.rating || 0));
    else if (cat === 'recentlyplayed') list = items.filter((m) => m.lastPlayedAt).sort((a, b) => new Date(b.lastPlayedAt) - new Date(a.lastPlayedAt));
    else if (cat === 'bookmarks') list = items.filter((m) => bookmarkIds.includes(m._id));
    else if (cat === 'queue') list = player.queue || [];
    const sortable = showSongs || cat === 'bookmarks';
    if (sortable && sort) list = sortList(list, sort);

    const subtitle = activeFilterLabel();

    return (
      <View style={styles.container}>
        <ScrollView key={cat} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: selectionMode ? 96 : 28 }} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} colors={[colors.accent]} />}>
          <View style={styles.header}>
            <View style={styles.row}>
              <Focusable style={styles.backBtn} onPress={backToMenu} hitSlop={6} hasTVPreferredFocus={tvFocused && !(showSongs && list.length > 0)}>
                <Ionicons name="arrow-back" size={20} color={colors.text} />
              </Focusable>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.sub}>{showSongs ? `${list.length} song${list.length === 1 ? '' : 's'}` : ''}{showSongs && subtitle ? ` • ${subtitle}` : ''}</Text>
              </View>
            </View>
            {sortable && list.length > 0 && (
              <View style={styles.sortRow}>
                <Text style={styles.sortLabel}>Sort</Text>
                <Select value={sort} onChange={setSort} options={SORT_OPTIONS} style={{ flex: 1, maxWidth: 260 }} />
              </View>
            )}
            {showSongs && list.length > 0 && (
              <View style={styles.actionRow}>
                <Focusable style={styles.actionBtn} onPress={() => playAll(list)}>
                  <Ionicons name="play" size={16} color="#fff" /><Text style={styles.actionText}>Play all</Text>
                </Focusable>
                <Focusable style={styles.actionBtn} onPress={() => playAll(list, { shuffle: true })}>
                  <Ionicons name="shuffle" size={16} color="#fff" /><Text style={styles.actionText}>Shuffle</Text>
                </Focusable>
                <Focusable style={styles.actionBtn} onPress={() => player.downloadAll?.(list)} accessibilityLabel="Download all songs in this list">
                  <Ionicons name="download-outline" size={16} color="#fff" /><Text style={styles.actionText}>Download all</Text>
                </Focusable>
              </View>
            )}
            {subtitle ? (
              <Focusable style={styles.clearBtn} onPress={() => go(cat)}>
                <Ionicons name="close" size={14} color={colors.textDim} /><Text style={styles.clearText}>Clear filter</Text>
              </Focusable>
            ) : null}
          </View>

          {showSongs && (
            <View style={styles.gridWrap}>
              <FlatList
                data={list}
                keyExtractor={(m) => String(m._id)}
                numColumns={columns}
                scrollEnabled={false}
                columnWrapperStyle={{ gap }}
                contentContainerStyle={{ paddingHorizontal: 16, gap }}
                renderItem={({ item, index }) => (
                  <MediaCard
                    item={item}
                    hasPreferredFocus={tvFocused && index === 0}
                    isTV={isTV}
                    width={gridCardW}
                    selectable={selectionMode}
                    selected={selectedIds.includes(item._id)}
                    onPress={() => (selectionMode ? toggleSelected(item._id) : play(item, list))}
                    onMore={!selectionMode ? () => showQueueMenu(item) : undefined}
                    onEdit={isAdmin && !selectionMode ? () => navigation.navigate('EditMedia', { id: item._id, item }) : undefined}
                  />
                )}
                ListEmptyComponent={<View style={styles.empty}><MaterialCommunityIcons name="music-box-outline" size={48} color={colors.muted} /><Text style={styles.muted}>Nothing here yet.</Text></View>}
              />
            </View>
          )}

          {cat === 'folders' && (
            <View style={styles.listCard}>
              {folders.length === 0 ? <Text style={styles.muted}>No folders yet. Create one from Admin.</Text> : (
                <>
                  <RowItem icon="folder" label="Main folder" count={stats.folderCounts.none} onPress={() => go('songs', { folder: 'none' })} />
                  {folders.map((f) => <RowItem key={f._id} icon="folder" label={f.name} count={stats.folderCounts[String(f._id)] ?? f.itemCount} onPress={() => go('songs', { folder: f._id })} />)}
                </>
              )}
            </View>
          )}

          {cat === 'hierarchy' && (
            <View style={styles.listCard}>
              {folders.length === 0 ? <Text style={styles.muted}>No folders yet.</Text> : (
                <>
                  <Text style={styles.groupTitle}>Main folder ({stats.folderCounts.none})</Text>
                  <View style={{ marginLeft: 16, borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 12 }}>
                    {folders.map((f) => (
                      <Focusable key={f._id} style={styles.rowItem} onPress={() => go('songs', { folder: f._id })}>
                        <Ionicons name="corner-down-right" size={14} color={colors.muted} />
                        <Ionicons name="folder" size={16} color={colors.accent} />
                        <Text style={styles.rowLabel}>{f.name}</Text>
                        <Text style={styles.rowCount}>{stats.folderCounts[String(f._id)] ?? f.itemCount}</Text>
                      </Focusable>
                    ))}
                  </View>
                </>
              )}
            </View>
          )}

          {meta && (
            (() => {
              const groups = groupsFor(meta);
              if (groups.length === 0) return <View style={styles.empty}><MaterialCommunityIcons name="inbox-outline" size={48} color={colors.muted} /><Text style={styles.muted}>{meta.empty || 'Nothing here yet.'}</Text></View>;
              return (
                <View style={styles.listCard}>
                  {groups.map((g) => (
                    <RowItem key={g.name} icon={meta.icon || 'pricetag'} label={g.name} count={g.count} onPress={() => go('songs', { [meta.param]: g.name })} />
                  ))}
                </View>
              );
            })()
          )}

          {cat === 'queue' && (
            (player.queue || []).length === 0 ? <View style={styles.empty}><MaterialCommunityIcons name="playlist-play" size={48} color={colors.muted} /><Text style={styles.muted}>Queue is empty.</Text></View> : (
              <View style={styles.listCard}>
                {(player.queue || []).map((m, i) => (
                  <Focusable key={`${m._id}-${i}`} style={styles.rowItem} onPress={() => { player.loadIndex ? player.loadIndex(i, true) : player.playItem(m, player.queue); navigation.navigate('Player'); }}>
                    <Text style={styles.rowNum}>{i + 1}</Text>
                    <Text style={styles.rowLabel}>{m.title}</Text>
                    {i === player.index && <Ionicons name="volume-high" size={16} color={colors.accent} />}
                  </Focusable>
                ))}
              </View>
            )
          )}

          {cat === 'playlists' && (
            <View style={styles.listCard}>
              <View style={styles.rowPad}>
                <TextInput
                  style={styles.input}
                  placeholder="New playlist name"
                  placeholderTextColor={colors.muted}
                  value={playlistName}
                  onChangeText={setPlaylistName}
                />
                <Focusable style={styles.actionBtn} onPress={createPlaylist} disabled={!player.queue.length || !playlistName.trim()}>
                  <Ionicons name="save-outline" size={16} color="#fff" /><Text style={styles.actionText}>Save queue ({player.queue.length})</Text>
                </Focusable>
              </View>
              {playlists.length === 0 ? (
                <Text style={styles.muted}>No playlists yet. Play some songs, then save the queue as a playlist.</Text>
              ) : playlists.map((pl) => (
                <View key={pl.id} style={styles.rowItem}>
                  <MaterialCommunityIcons name="playlist-play" size={18} color={colors.accent} />
                  <Text style={styles.rowLabel} numberOfLines={1}>{pl.name}</Text>
                  <Text style={styles.rowCount}>{(pl.items || []).length}</Text>
                  <Focusable style={styles.backBtn} onPress={() => (pl.items || []).length && playAll(pl.items)} hitSlop={6}>
                    <Ionicons name="play" size={16} color={colors.accent} />
                  </Focusable>
                  <Focusable
                    style={styles.backBtn}
                    onPress={() => (pl.items || []).length && player.downloadAll?.(pl.items)}
                    hitSlop={6}
                    accessibilityLabel={`Download all songs in ${pl.name}`}
                  >
                    <Ionicons name="download-outline" size={16} color={colors.accent} />
                  </Focusable>
                  <Focusable style={styles.backBtn} onPress={() => deletePlaylist(pl.id)} hitSlop={6}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </Focusable>
                </View>
              ))}
            </View>
          )}
          {cat === 'streams' && (
            <View style={styles.listCard}>
              <TextInput
                style={styles.input}
                placeholder="Stream name"
                placeholderTextColor={colors.muted}
                value={streamName}
                onChangeText={setStreamName}
              />
              <TextInput
                style={styles.input}
                placeholder="Stream URL (https://...)"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="url"
                value={streamUrl}
                onChangeText={setStreamUrl}
              />
              <Focusable style={styles.actionBtn} onPress={addStream} disabled={!streamName.trim() || !streamUrl.trim()}>
                <Ionicons name="add" size={16} color="#fff" /><Text style={styles.actionText}>Add stream</Text>
              </Focusable>
              {streams.length === 0 ? (
                <Text style={styles.muted}>No streams yet. Add an internet radio link.</Text>
              ) : streams.map((s) => (
                <View key={s.id} style={styles.rowItem}>
                  <MaterialCommunityIcons name="radio" size={18} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel} numberOfLines={1}>{s.name}</Text>
                    <Text style={[styles.rowCount, { marginTop: 0 }]} numberOfLines={1}>{s.url}</Text>
                  </View>
                  <Focusable style={styles.backBtn} onPress={() => Linking.openURL(s.url).catch(() => {})} hitSlop={6}>
                    <Ionicons name="open-outline" size={16} color={colors.accent} />
                  </Focusable>
                  <Focusable style={styles.backBtn} onPress={() => deleteStream(s.id)} hitSlop={6}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </Focusable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <MediaMenuSheet
          visible={!!menuItem}
          item={menuItem}
          onClose={() => setMenuItem(null)}
          onPlayNext={() => player.playNext(menuItem)}
          onAddToQueue={() => player.addToQueue(menuItem)}
          onAddToPlaylist={() => setPlaylistItem(menuItem)}
        />
        <AddToPlaylistSheet visible={!!playlistItem} item={playlistItem} onClose={() => setPlaylistItem(null)} />

        {selectionMode && (
          <View style={[styles.selBar, { bottom: insets.bottom + 78 }]}>
            <Text style={styles.selBarText}>{selectedIds.length} selected</Text>
            <Focusable style={[styles.selBarBtn, !selectedIds.length && styles.selBarBtnOff]} onPress={deleteSelected} disabled={deleting || !selectedIds.length}>
              {deleting ? <ActivityIndicator size="small" color="#fff" /> : (<><Ionicons name="trash-outline" size={17} color="#fff" /><Text style={styles.selBarBtnText}>Delete selected</Text></>)}
            </Focusable>
          </View>
        )}
      </View>
    );
  }

  // ---------- menu ----------
  const menuCounts = counts;
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: selectionMode ? 96 : 28, paddingHorizontal: 16 }} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} colors={[colors.accent]} />}>
        <View style={styles.menuHeader}>
          <Focusable style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={6} hasTVPreferredFocus={tvFocused}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Focusable>
          <Text style={styles.title}>Library</Text>
          <View style={{ flex: 1 }} />
          {isAdmin && (
            <Focusable style={[styles.selectChip, selectionMode && styles.selectChipActive]} onPress={toggleSelectMode}>
              <Ionicons name={selectionMode ? 'close-outline' : 'checkbox-outline'} size={16} color={selectionMode ? '#fff' : colors.textDim} />
              <Text style={[styles.selectChipText, selectionMode && styles.selectChipTextActive]}>{selectionMode ? 'Cancel' : 'Select'}</Text>
            </Focusable>
          )}
        </View>
        {selectionMode && (
          <View style={styles.countRow}>
            <Text style={styles.count}>{selectedIds.length} of {items.length} selected</Text>
            <Focusable style={styles.smallBtn} onPress={toggleSelectAll} hitSlop={6}><Text style={styles.smallBtnText}>{allSelected ? 'Unselect all' : 'Select all'}</Text></Focusable>
          </View>
        )}
        <View style={styles.menuList}>
          {CATEGORIES.map((c, idx) => {
            const count = menuCounts[c.key];
            const queueLabel = c.key === 'queue' ? ((player.queue || []).length === 0 ? 'empty' : String((player.queue || []).length)) : null;
            return (
              <Focusable key={c.key} style={styles.menuItem} onPress={() => go(c.key)} hasTVPreferredFocus={tvFocused && idx === 0}>
                <View style={[styles.iconBubble, { backgroundColor: c.color }]}>
                  <Ionicons name={c.icon} size={20} color="#fff" />
                </View>
                <Text style={styles.menuLabel}>{c.label}</Text>
                <Text style={styles.menuCount}>{c.key === 'queue' ? queueLabel : (typeof count === 'number' ? count : '')}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Focusable>
            );
          })}
        </View>
      </ScrollView>

      {selectionMode && (
        <View style={[styles.selBar, { bottom: insets.bottom + 78 }]}>
          <Text style={styles.selBarText}>{selectedIds.length} selected</Text>
          <Focusable style={[styles.selBarBtn, !selectedIds.length && styles.selBarBtnOff]} onPress={deleteSelected} disabled={deleting || !selectedIds.length}>
            {deleting ? <ActivityIndicator size="small" color="#fff" /> : (<><Ionicons name="trash-outline" size={17} color="#fff" /><Text style={styles.selBarBtnText}>Delete selected</Text></>)}
          </Focusable>
        </View>
      )}
    </View>
  );
}

function RowItem({ icon, label, count, onPress }) {
  return (
    <Focusable style={styles.rowItem} onPress={onPress}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowCount}>{count}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Focusable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 10, paddingHorizontal: 24 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  err: { color: colors.danger, textAlign: 'center' },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowPad: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 8 },
  input: { flex: 1, backgroundColor: colors.surface2, color: colors.text, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, marginVertical: 4, borderWidth: 1, borderColor: colors.borderLight, fontSize: 14 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 22, fontWeight: '800', marginLeft: 10 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  sortLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.accent },
  actionText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  clearText: { color: colors.textDim, fontSize: 12 },
  gridWrap: { paddingTop: 8 },
  listCard: { marginHorizontal: 16, marginTop: 8, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 4 },
  rowItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  rowCount: { color: colors.muted, fontSize: 13 },
  rowNum: { color: colors.muted, fontSize: 13, width: 24, textAlign: 'right' },
  groupTitle: { color: colors.text, fontSize: 14, fontWeight: '700', padding: 8 },
  menuHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 8 },
  selectChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  selectChipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  selectChipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  selectChipTextActive: { color: colors.accent },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  count: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent },
  smallBtnText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  menuList: { gap: 2 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  iconBubble: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  menuCount: { color: colors.muted, fontSize: 13 },
  selBar: { position: 'absolute', bottom: 12, alignSelf: 'center', width: '90%', maxWidth: 560, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.surface2, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderLight, paddingHorizontal: 16, paddingVertical: 10, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 10 },
  selBarText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  selBarBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.danger, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10 },
  selBarBtnOff: { opacity: 0.45 },
  selBarBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' }
});
