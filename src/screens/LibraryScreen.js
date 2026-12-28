import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, ScrollView, TouchableOpacity } from 'react-native';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import MediaCard from '../components/MediaCard';

const SECTIONS = [
  { key: 'plays', title: 'Most played' },
  { key: 'last_played', title: 'Recently played' },
  { key: 'rating_desc', title: 'Top rated' },
  { key: 'rating_asc', title: 'Low rated' },
  { key: 'newest', title: 'Newest' }
];

export default function LibraryScreen({ navigation }) {
  const player = usePlayer();
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        SECTIONS.map((s) => apiFetch('/api/media', { params: { sort: s.key === 'newest' ? undefined : s.key, limit: 12 } }).catch(() => []))
      );
      const map = {};
      SECTIONS.forEach((s, i) => { map[s.key] = Array.isArray(results[i]) ? results[i] : results[i]?.items || []; });
      setData(map);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const play = (m, list) => {
    player.playItem(m, list);
    navigation.navigate('Player');
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#7c3aed" /></View>;
  if (error) return <View style={styles.center}><Text style={styles.err}>{error}</Text></View>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 20 }}>
      {SECTIONS.map((s) => {
        const list = data[s.key] || [];
        if (!list.length) return null;
        return (
          <View key={s.key} style={styles.section}>
            <Text style={styles.sectionTitle}>{s.title}</Text>
            <FlatList
              horizontal
              data={list}
              keyExtractor={(m) => String(m._id)}
              renderItem={({ item }) => (
                <View style={{ width: 140, marginRight: 8 }}>
                  <MediaCard item={item} onPress={() => play(item, list)} />
                </View>
              )}
              showsHorizontalScrollIndicator={false}
            />
          </View>
        );
      })}
      {Object.values(data).every((v) => !v || !v.length) && (
        <View style={styles.center}><Text style={styles.muted}>No media yet.</Text></View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10' },
  section: { marginTop: 16, paddingHorizontal: 12 },
  sectionTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  muted: { color: '#9ca3af' },
  err: { color: '#f87171' }
});
