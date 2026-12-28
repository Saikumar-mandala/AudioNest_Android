import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Image,
  StyleSheet, ActivityIndicator
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import { STREAM_URL } from '../config';

const KINDS = [{ v: '', l: 'All' }, { v: 'audio', l: 'Audio' }, { v: 'video', l: 'Video' }, { v: 'image', l: 'Image' }];

export default function HomeScreen({ navigation }) {
  const { user, ready } = useAuth();
  const player = usePlayer();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');

  useEffect(() => {
    if (!ready) return;
    let mounted = true;
    setLoading(true);
    setError(null);
    apiFetch('/api/media')
      .then((data) => {
        if (!mounted) return;
        setItems(Array.isArray(data) ? data : data?.items || []);
      })
      .catch((e) => { if (mounted) setError(e.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [ready]);

  const filtered = useMemo(() => {
    let list = [...items];
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter((m) => {
        const hay = [m.title, m.singer, m.album, m.musicDirector, ...(m.tags || [])].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(needle);
      });
    }
    if (kind) list = list.filter((m) => m.kind === kind);
    list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return list;
  }, [items, q, kind]);

  const play = (m) => {
    player.playItem(m, filtered);
    navigation.navigate('Player');
  };

  const renderItem = ({ item }) => {
    const poster = item.posterSrc || item.posterUrl;
    return (
      <TouchableOpacity style={styles.card} onPress={() => play(item)}>
        {poster ? (
          <Image source={{ uri: poster }} style={styles.poster} />
        ) : (
          <View style={[styles.poster, styles.posterFallback]}>
            <Text style={styles.fallbackIcon}>{item.kind === 'video' ? '🎬' : item.kind === 'audio' ? '🎵' : '🖼️'}</Text>
          </View>
        )}
        <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.sub} numberOfLines={1}>{[item.singer, item.album].filter(Boolean).join(' • ') || 'No metadata'}</Text>
      </TouchableOpacity>
    );
  };

  if (!ready) {
    return <View style={styles.center}><ActivityIndicator color="#7c3aed" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.h1}>Your music</Text>
        <Text style={styles.p}>Everyone can listen.</Text>
        <View style={styles.row}>
          <TextInput
            style={styles.search}
            placeholder="Search title, singer, album..."
            placeholderTextColor="#8a8f98"
            value={q}
            onChangeText={setQ}
          />
        </View>
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <TouchableOpacity
              key={k.v}
              style={[styles.chip, kind === k.v && styles.chipActive]}
              onPress={() => setKind(k.v)}
            >
              <Text style={[styles.chipText, kind === k.v && styles.chipTextActive]}>{k.l}</Text>
            </TouchableOpacity>
          ))}
          {!user && (
            <TouchableOpacity style={styles.chip} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.chipText}>Sign in</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#7c3aed" /><Text style={styles.muted}>Loading media...</Text></View>
      ) : error ? (
        <View style={styles.center}><Text style={styles.err}>{error}</Text></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(m) => String(m._id)}
          renderItem={renderItem}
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
  search: {
    backgroundColor: '#1a1b20', color: '#fff', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#2a2b31'
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#1a1b20', borderWidth: 1, borderColor: '#2a2b31' },
  chipActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  chipText: { color: '#9ca3af', fontSize: 12 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  grid: { padding: 8 },
  card: { flex: 1, margin: 6, minWidth: 0 },
  poster: { width: '100%', aspectRatio: 1, borderRadius: 16, backgroundColor: '#1a1b20' },
  posterFallback: { alignItems: 'center', justifyContent: 'center' },
  fallbackIcon: { fontSize: 40 },
  title: { color: '#fff', fontWeight: '600', marginTop: 6, fontSize: 13 },
  sub: { color: '#9ca3af', fontSize: 11, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  muted: { color: '#9ca3af', marginTop: 8 },
  err: { color: '#f87171' }
});
