import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import MediaCard from '../components/MediaCard';
import { useLayout } from '../useLayout';
import { colors } from '../theme';

const SECTIONS = [
  { key: 'plays', title: 'Most played' },
  { key: 'last_played', title: 'Recently played' },
  { key: 'rating_desc', title: 'Top rated' },
  { key: 'rating_asc', title: 'Low rated' },
  { key: 'newest', title: 'Newest' }
];

export default function LibraryScreen({ navigation }) {
  const player = usePlayer();
  const { isWide } = useLayout();
  const cardW = isWide ? 180 : 138;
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

  // Refresh each time the screen is shown, so new plays, ratings and edits appear.
  useFocusEffect(useCallback(() => { load(); }, []));

  const play = (m, list) => {
    player.playItem(m, list);
    navigation.navigate('Player');
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>;
  if (error) return <View style={styles.center}><Text style={styles.err}>{error}</Text></View>;

  const allEmpty = Object.values(data).every((v) => !v || !v.length);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 28, width: '100%', maxWidth: 1440, alignSelf: 'center' }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} colors={[colors.accent]} />}
    >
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
                <View style={{ width: cardW, marginRight: 12 }}>
                  <MediaCard item={item} width={cardW} onPress={() => play(item, list)} />
                </View>
              )}
              showsHorizontalScrollIndicator={false}
            />
          </View>
        );
      })}
      {allEmpty && (
        <View style={styles.center}>
          <MaterialCommunityIcons name="music-box-outline" size={46} color={colors.muted} />
          <Text style={styles.muted}>No media yet.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  section: { marginTop: 20, paddingHorizontal: 16 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 48, gap: 10, flex: 1 },
  muted: { color: colors.muted },
  err: { color: colors.danger, textAlign: 'center' }
});
