import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, FlatList, TextInput, StyleSheet, ActivityIndicator, ScrollView, RefreshControl, Alert
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import MediaCard from '../components/MediaCard';
import MediaMenuSheet from '../components/MediaMenuSheet';
import AddToPlaylistSheet from '../components/AddToPlaylistSheet';
import Select from '../components/Select';
import Focusable from '../components/Focusable';
import { useLayout } from '../useLayout';
import { useTvFocused } from '../useTvFocus';
import { colors, radius } from '../theme';

const KINDS = [
  { value: '', label: 'All', icon: 'apps-outline' },
  { value: 'audio', label: 'Audio', icon: 'musical-notes-outline' },
  { value: 'video', label: 'Video', icon: 'film-outline' },
  { value: 'image', label: 'Image', icon: 'images-outline' }
];
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A-Z' },
  { value: 'title_desc', label: 'Title Z-A' },
  { value: 'plays', label: 'Most played' },
  { value: 'plays_asc', label: 'Least played' },
  { value: 'rating_desc', label: 'Top rated' },
  { value: 'rating_asc', label: 'Low rated' },
  { value: 'last_played', label: 'Recently played' }
];

function uniq(arr) { return [...new Set(arr.filter((v) => v !== undefined && v !== null && String(v).trim() !== ''))].sort(); }

export default function HomeScreen({ navigation }) {
  const { user, ready, isAdmin } = useAuth();
  const player = usePlayer();
  const insets = useSafeAreaInsets();
  const { columns, contentWidth, isTV } = useLayout();
  const tvFocused = useTvFocused();
  const gap = 14;
  // Nudge the first result card when a search finishes, so a TV remote can
  // move from the search box to the result and press OK to play it.
  const [resultFocus, setResultFocus] = useState(0);
  const cardWidth = (contentWidth - 32 - (columns - 1) * gap) / columns;
  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [folder, setFolder] = useState('');
  const [album, setAlbum] = useState('');
  const [singer, setSinger] = useState('');
  const [tag, setTag] = useState('');
  const [year, setYear] = useState('');
  const [composer, setComposer] = useState('');
  const [sort, setSort] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);
  // Admin bulk delete: select many cards, then delete them in one request.
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [menuItem, setMenuItem] = useState(null);
  const [playlistItem, setPlaylistItem] = useState(null);
  // Quick title filter on TV: jump to items that start with a letter.
  const [letter, setLetter] = useState('');
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (q) params.q = q;
      if (kind) params.kind = kind;
      if (folder === 'none') params.folder = 'none';
      else if (folder) params.folder = folder;
      if (album) params.album = album;
      if (singer) params.singer = singer;
      if (tag) params.tag = tag;
      if (year) params.year = year;
      if (composer) params.composer = composer;
      if (sort) params.sort = sort;
      const [media, fl] = await Promise.all([
        apiFetch('/api/media', { params }),
        apiFetch('/api/folders').catch(() => [])
      ]);
      const list = Array.isArray(media) ? media : media?.items || [];
      setItems(list);
      setSelectedIds((prev) => prev.filter((id) => list.some((m) => m._id === id)));
      setFolders(Array.isArray(fl) ? fl : []);
      if (isTV && q.trim() && list.length) setResultFocus((v) => v + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Reload when filters change, and again when the screen gets focus
  // (for example after an upload or edit on another screen).
  useFocusEffect(
    React.useCallback(() => {
      if (ready) load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, kind, folder, album, singer, tag, year, composer, sort])
  );

  const lastQRef = React.useRef(q);
  useEffect(() => {
    if (!ready || lastQRef.current === q) return;
    lastQRef.current = q;
    const t = setTimeout(() => load(), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, ready]);

  const albums = useMemo(() => uniq(items.map((m) => m.album)), [items]);
  const singers = useMemo(() => uniq(items.map((m) => m.singer)), [items]);
  const tags = useMemo(() => uniq(items.flatMap((m) => (Array.isArray(m.tags) ? m.tags : []))), [items]);
  const years = useMemo(() => uniq(items.map((m) => m.year)), [items]);
  const composers = useMemo(() => uniq(items.map((m) => m.musicDirector)), [items]);

  const hasFilters = q || kind || folder || album || singer || tag || year || composer;

  const play = (m) => {
    player.playKind(m);
    navigation.navigate('Player');
  };

  // Long press a card (or pick its menu) to add it to the queue or a playlist.
  const showQueueMenu = (m) => setMenuItem(m);

  const clearFilters = () => {
    setQ(''); setKind(''); setFolder(''); setAlbum(''); setSinger('');
    setTag(''); setYear(''); setComposer(''); setSort('newest'); setLetter('');
  };

  const shownItems = letter
    ? items.filter((m) => String(m.title || '').trim().toUpperCase().startsWith(letter))
    : items;

  const toggleSelectMode = () => {
    setSelectionMode((v) => !v);
    setSelectedIds([]);
  };

  const toggleSelected = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allSelected = items.length > 0 && selectedIds.length === items.length;
  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : items.map((m) => m._id));
  };

  const deleteSelected = () => {
    if (!selectedIds.length || deleting) return;
    Alert.alert(
      'Delete selected items?',
      `This deletes ${selectedIds.length} item(s) from the library and from Google Drive. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              const res = await apiFetch('/api/media/bulk', { method: 'DELETE', body: { ids: selectedIds } });
              const deleted = res?.deleted ?? res?.deletedIds?.length ?? 0;
              const failed = res?.failed?.length || 0;
              setSelectedIds([]);
              setSelectionMode(false);
              if (failed) Alert.alert('Some items were not deleted', `${deleted} deleted. ${failed} failed.`);
              await load();
            } catch (e) {
              Alert.alert('Delete failed', e.message || 'Could not delete the selected items.');
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  if (!ready) {
    return <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>;
  }

  const chip = (key, label, icon, active, onPress, activeStyle, preferredFocus = false) => (
    <Focusable
      key={key}
      style={[styles.chip, active && (activeStyle || styles.chipActive)]}
      onPress={onPress}
      hasTVPreferredFocus={preferredFocus}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? '#fff' : colors.textDim} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Focusable>
  );

  const header = (
    <View style={styles.header}>
      <View style={styles.brandRow}>
        <View style={styles.logo}>
          <MaterialCommunityIcons name="music-note" size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>AudioNest</Text>
          <Text style={styles.brandSub}>Your personal music library</Text>
        </View>
        <Focusable style={styles.iconBtn} onPress={() => navigation.navigate('Library', { kind: 'video' })} hitSlop={6}>
          <Ionicons name="film-outline" size={22} color={colors.text} />
        </Focusable>
        <Focusable style={styles.iconBtn} onPress={() => navigation.navigate('Library')} hitSlop={6}>
          <Ionicons name="albums-outline" size={22} color={colors.text} />
        </Focusable>
        <Focusable style={styles.iconBtn} onPress={() => navigation.navigate('Settings')} hitSlop={6}>
          <Ionicons name="settings-outline" size={22} color={colors.text} />
        </Focusable>
      </View>

      <Text style={styles.h1}>Your music</Text>
      <Text style={styles.p}>Pick up where the library left off.</Text>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={colors.muted} />
        <TextInput
          style={styles.search}
          placeholder="Search title, singer, album"
          placeholderTextColor={colors.muted}
          value={q}
          onChangeText={setQ}
          returnKeyType="search"
        />
        {q ? (
          <Focusable onPress={() => setQ('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Focusable>
        ) : null}
      </View>

      {isTV ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Focusable style={[styles.chip, !letter && styles.chipActive]} onPress={() => setLetter('')}>
            <Text style={[styles.chipText, !letter && styles.chipTextActive]}>All</Text>
          </Focusable>
          {ALPHABET.map((ch) => (
            <Focusable
              key={ch}
              style={[styles.letterChip, letter === ch && styles.chipActive]}
              onPress={() => setLetter((cur) => (cur === ch ? '' : ch))}
            >
              <Text style={[styles.chipText, letter === ch && styles.chipTextActive]}>{ch}</Text>
            </Focusable>
          ))}
        </ScrollView>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {KINDS.map((k) => chip(k.value || 'all', k.label, k.icon, kind === k.value, () => setKind(k.value), undefined, tvFocused && items.length === 0 && k.value === ''))}
        {chip('filters', showFilters ? 'Filters on' : 'Filters', 'options-outline', showFilters, () => setShowFilters((v) => !v), styles.chipSoftActive)}
        {hasFilters ? chip('clear', 'Clear', 'close-outline', false, clearFilters) : null}
        {isAdmin ? chip('upload', 'Upload', 'cloud-upload-outline', false, () => navigation.navigate('Upload')) : null}
        {isAdmin ? chip('folders', 'Folders', 'folder-open-outline', false, () => navigation.navigate('Folders')) : null}
        {isAdmin ? chip('select', selectionMode ? 'Cancel select' : 'Select', selectionMode ? 'close-outline' : 'checkbox-outline', selectionMode, toggleSelectMode, styles.chipSoftActive) : null}
        {!user ? chip('signin', 'Sign in', 'log-in-outline', false, () => navigation.navigate('Login')) : null}
        {!user ? chip('signup', 'Sign up', 'person-add-outline', false, () => navigation.navigate('Register')) : null}
      </ScrollView>

      {showFilters ? (
        <View style={styles.filters}>
          <Text style={styles.filterTitle}>Filter & sort</Text>
          <Select value={folder} onChange={setFolder} options={[{ value: '', label: 'All folders' }, { value: 'none', label: 'Main folder only' }, ...folders.map((f) => ({ value: f._id, label: f.name }))]} />
          <Select value={album} onChange={setAlbum} options={[{ value: '', label: 'All albums' }, ...albums.map((a) => ({ value: a, label: a }))]} />
          <Select value={singer} onChange={setSinger} options={[{ value: '', label: 'All singers' }, ...singers.map((s) => ({ value: s, label: s }))]} />
          <Select value={tag} onChange={setTag} options={[{ value: '', label: 'All tags' }, ...tags.map((t) => ({ value: t, label: t }))]} />
          <Select value={year} onChange={setYear} options={[{ value: '', label: 'All years' }, ...years.map((y) => ({ value: y, label: String(y) }))]} />
          <Select value={composer} onChange={setComposer} options={[{ value: '', label: 'All composers' }, ...composers.map((c) => ({ value: c, label: c }))]} />
          <Select value={sort} onChange={setSort} options={SORTS} />
        </View>
      ) : null}

      <View style={styles.countRow}>
        <Text style={styles.count}>
          {selectionMode ? `${selectedIds.length} of ${items.length} selected` : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}
        </Text>
        {selectionMode && items.length > 0 ? (
          <Focusable style={styles.smallBtn} onPress={toggleSelectAll} hitSlop={6}>
            <Text style={styles.smallBtnText}>{allSelected ? 'Unselect all' : 'Select all'}</Text>
          </Focusable>
        ) : null}
        {selectionMode ? (
          <Text style={styles.selHint}>Tap a card to select it.</Text>
        ) : null}
        {loading && items.length > 0 ? <ActivityIndicator size="small" color={colors.accent} /> : null}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        key={`grid-${columns}`}
        data={shownItems}
        keyExtractor={(m) => String(m._id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item, index }) => (
          <MediaCard
            key={index === 0 && resultFocus ? `first-${resultFocus}` : undefined}
            item={item}
            hasPreferredFocus={tvFocused && index === 0}
            isTV={isTV}
            width={cardWidth}
            selectable={selectionMode}
            selected={selectedIds.includes(item._id)}
            onPress={() => (selectionMode ? toggleSelected(item._id) : play(item))}
            onMore={!selectionMode ? () => showQueueMenu(item) : undefined}
            onEdit={isAdmin && !selectionMode ? () => navigation.navigate('EditMedia', { id: item._id, item }) : undefined}
          />
        )}
        numColumns={columns}
        columnWrapperStyle={[styles.column, { gap }]}
        ListHeaderComponent={header}
        contentContainerStyle={[styles.listContent, { paddingTop: insets.top + 12, paddingBottom: selectionMode ? 96 : 28, maxWidth: contentWidth, alignSelf: 'center', width: '100%' }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading && items.length > 0} onRefresh={load} tintColor={colors.accent} colors={[colors.accent]} />
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.muted}>Loading media...</Text>
            </View>
          ) : error ? (
            <View style={styles.empty}>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.danger} />
              <Text style={styles.err}>{error}</Text>
            </View>
          ) : (
            <View style={styles.empty}>
              <MaterialCommunityIcons name="music-box-outline" size={48} color={colors.muted} />
              <Text style={styles.muted}>No media yet.</Text>
            </View>
          )
        }
      />

      <MediaMenuSheet
        visible={!!menuItem}
        item={menuItem}
        onClose={() => setMenuItem(null)}
        onPlayNext={() => player.playNext(menuItem)}
        onAddToQueue={() => player.addToQueue(menuItem)}
        onAddToPlaylist={() => setPlaylistItem(menuItem)}
      />
      <AddToPlaylistSheet
        visible={!!playlistItem}
        item={playlistItem}
        onClose={() => setPlaylistItem(null)}
      />

      {/* Bulk delete action bar */}
      {selectionMode ? (
        <View style={styles.selBar}>
          <Text style={styles.selBarText}>{selectedIds.length} selected</Text>
          <Focusable
            style={[styles.selBarBtn, !selectedIds.length && styles.selBarBtnOff]}
            onPress={deleteSelected}
            disabled={deleting || !selectedIds.length}
            focusStyle={styles.selBarBtnFocus}
          >
            {deleting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="trash-outline" size={17} color="#fff" />
                <Text style={styles.selBarBtnText}>Delete selected</Text>
              </>
            )}
          </Focusable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  listContent: { paddingHorizontal: 0 },
  column: { paddingHorizontal: 16, justifyContent: 'flex-start' },
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  logo: {
    width: 42, height: 42, borderRadius: 14, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
    shadowColor: colors.accent, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6
  },
  brand: { color: colors.text, fontSize: 18, fontWeight: '800' },
  brandSub: { color: colors.muted, fontSize: 12, marginTop: 1 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginLeft: 8
  },
  h1: { fontSize: 28, fontWeight: '800', color: colors.text },
  p: { color: colors.muted, marginTop: 4, fontSize: 14 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: 14, marginTop: 16,
    borderWidth: 1, borderColor: colors.borderLight
  },
  search: { flex: 1, color: colors.text, paddingVertical: 12, fontSize: 14 },
  chipRow: { paddingTop: 14, paddingBottom: 4, gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipSoftActive: { backgroundColor: 'rgba(139,92,246,0.24)', borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  letterChip: {
    minWidth: 34, alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border
  },
  chipTextActive: { color: '#fff' },
  filters: {
    marginTop: 14, padding: 14, gap: 8,
    backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border
  },
  filterTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 2 },
  countRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  count: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  selHint: { color: colors.muted, fontSize: 12 },
  smallBtn: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill,
    backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent
  },
  smallBtnText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  selBar: {
    position: 'absolute', bottom: 84, alignSelf: 'center', width: '90%', maxWidth: 560,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    backgroundColor: colors.surface2, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.borderLight,
    paddingHorizontal: 16, paddingVertical: 10,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 10
  },
  selBarText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  selBarBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.danger, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10
  },
  selBarBtnOff: { opacity: 0.45 },
  selBarBtnFocus: { outlineColor: '#FFFFFF' },
  selBarBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 10, paddingHorizontal: 24 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  err: { color: colors.danger, textAlign: 'center' }
});
