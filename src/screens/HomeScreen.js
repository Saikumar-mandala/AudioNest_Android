import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import MediaCard from '../components/MediaCard';
import Select from '../components/Select';

const KINDS = [{ value: '', label: 'All types' }, { value: 'audio', label: 'Audio' }, { value: 'video', label: 'Video' }, { value: 'image', label: 'Image' }];
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A-Z' },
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
      setItems(Array.isArray(media) ? media : media?.items || []);
      setFolders(Array.isArray(fl) ? fl : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, kind, folder, album, singer, tag, year, composer, sort]);

  // search debounce-ish: reload on q change
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => load(), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const albums = useMemo(() => uniq(items.map((m) => m.album)), [items]);
  const singers = useMemo(() => uniq(items.map((m) => m.singer)), [items]);
  const tags = useMemo(() => uniq(items.flatMap((m) => (Array.isArray(m.tags) ? m.tags : []))), [items]);
  const years = useMemo(() => uniq(items.map((m) => m.year)), [items]);
  const composers = useMemo(() => uniq(items.map((m) => m.musicDirector)), [items]);

  const hasFilters = q || kind || folder || album || singer || tag || year || composer;

  const play = (m) => {
    player.playItem(m, items);
    navigation.navigate('Player');
  };

  const clearFilters = () => {
    setQ(''); setKind(''); setFolder(''); setAlbum(''); setSinger('');
    setTag(''); setYear(''); setComposer(''); setSort('newest');
  };

  if (!ready) {
    return <View style={styles.center}><ActivityIndicator color="#7c3aed" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.h1}>Your music</Text>
        <Text style={styles.p}>Everyone can listen. Pick up where the library left off.</Text>
        <View style={styles.row}>
          <TextInput style={styles.search} placeholder="Search title, singer, album..." placeholderTextColor="#8a8f98" value={q} onChangeText={setQ} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {KINDS.map((k) => (
            <TouchableOpacity key={k.value} style={[styles.chip, kind === k.value && styles.chipActive]} onPress={() => setKind(k.value)}>
              <Text style={[styles.chipText, kind === k.value && styles.chipTextActive]}>{k.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.chip} onPress={() => setShowFilters((v) => !v)}>
            <Text style={styles.chipText}>Filters {hasFilters ? `(${items.length})` : ''}</Text>
          </TouchableOpacity>
          {hasFilters && (
            <TouchableOpacity style={styles.chip} onPress={clearFilters}>
              <Text style={styles.chipText}>Clear</Text>
            </TouchableOpacity>
          )}
          {isAdmin && (
            <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Upload')}>
              <Text style={styles.chipText}>Upload</Text>
            </TouchableOpacity>
          )}
          {!user && (
            <>
              <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Login')}>
                <Text style={styles.chipText}>Sign in</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Register')}>
                <Text style={styles.chipText}>Sign up</Text>
              </TouchableOpacity>
            </>
          )}
          {isAdmin && (
            <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Folders')}>
              <Text style={styles.chipText}>Folders</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Library')}>
            <Text style={styles.chipText}>Library</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Settings')}>
            <Text style={styles.chipText}>Settings</Text>
          </TouchableOpacity>
        </ScrollView>

        {showFilters && (
          <View style={styles.filters}>
            <Select value={folder} onChange={setFolder} options={[{ value: '', label: 'All folders' }, { value: 'none', label: 'Main folder only' }, ...folders.map((f) => ({ value: f._id, label: f.name }))]} />
            <Select value={album} onChange={setAlbum} options={[{ value: '', label: 'All albums' }, ...albums.map((a) => ({ value: a, label: a }))]} />
            <Select value={singer} onChange={setSinger} options={[{ value: '', label: 'All singers' }, ...singers.map((s) => ({ value: s, label: s }))]} />
            <Select value={tag} onChange={setTag} options={[{ value: '', label: 'All tags' }, ...tags.map((t) => ({ value: t, label: t }))]} />
            <Select value={year} onChange={setYear} options={[{ value: '', label: 'All years' }, ...years.map((y) => ({ value: y, label: String(y) }))]} />
            <Select value={composer} onChange={setComposer} options={[{ value: '', label: 'All composers' }, ...composers.map((c) => ({ value: c, label: c }))]} />
            <Select value={sort} onChange={setSort} options={SORTS} />
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#7c3aed" /><Text style={styles.muted}>Loading media...</Text></View>
      ) : error ? (
        <View style={styles.center}><Text style={styles.err}>{error}</Text></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(m) => String(m._id)}
          renderItem={({ item }) => <MediaCard item={item} onPress={() => play(item)} onEdit={isAdmin ? () => navigation.navigate('EditMedia', { id: item._id, item }) : undefined} />}
          numColumns={2}
          contentContainerStyle={styles.grid}
          ListEmptyComponent={<Text style={styles.muted}>No media yet.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10' },
  header: { padding: 16 },
  h1: { fontSize: 28, fontWeight: '800', color: '#fff' },
  p: { color: '#9ca3af', marginTop: 4 },
  row: { marginTop: 12 },
  search: { backgroundColor: '#1a1b20', color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#2a2b31' },
  chipRow: { marginTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#1a1b20', borderWidth: 1, borderColor: '#2a2b31', marginRight: 8 },
  chipActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  chipText: { color: '#9ca3af', fontSize: 12 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  filters: { marginTop: 12, gap: 8 },
  grid: { padding: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  muted: { color: '#9ca3af', marginTop: 8, textAlign: 'center' },
  err: { color: '#f87171' }
});
