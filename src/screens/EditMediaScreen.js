import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { colors, radius } from '../theme';

export default function EditMediaScreen({ route, navigation }) {
  const { isAdmin } = useAuth();
  const mediaId = route?.params?.id;
  const passedItem = route?.params?.item;
  const [item, setItem] = useState(passedItem || null);
  const [title, setTitle] = useState('');
  const [singer, setSinger] = useState('');
  const [album, setAlbum] = useState('');
  const [year, setYear] = useState('');
  const [composer, setComposer] = useState('');
  const [tags, setTags] = useState('');
  const [rating, setRating] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (passedItem) {
      setTitle(passedItem.title || '');
      setSinger(passedItem.singer || '');
      setAlbum(passedItem.album || '');
      setYear(passedItem.year ? String(passedItem.year) : '');
      setComposer(passedItem.musicDirector || '');
      setTags(Array.isArray(passedItem.tags) ? passedItem.tags.join(', ') : '');
      setRating(passedItem.rating ? String(passedItem.rating) : '');
    }
  }, [passedItem]);

  if (!isAdmin) return <View style={styles.center}><Text style={styles.muted}>Admin only.</Text></View>;

  const save = async () => {
    setLoading(true);
    setError(null);
    try {
      const body = {
        title, singer, album, musicDirector: composer,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      };
      if (year) body.year = year;
      if (rating) body.rating = Number(rating);
      await apiFetch(`/api/media/${mediaId}`, { method: 'PATCH', body });
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const remove = async () => {
    setLoading(true);
    setError(null);
    try {
      await apiFetch(`/api/media/${mediaId}`, { method: 'DELETE' });
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!mediaId) return <View style={styles.center}><Text style={styles.muted}>No item.</Text></View>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sub}>Update the details of this media item.</Text>
      <Text style={styles.section}>Details</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={singer} onChangeText={setSinger} placeholder="Singer" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={album} onChangeText={setAlbum} placeholder="Album" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={year} onChangeText={setYear} placeholder="Year" placeholderTextColor={colors.muted} keyboardType="numeric" />
      <TextInput style={styles.input} value={composer} onChangeText={setComposer} placeholder="Composer" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={tags} onChangeText={setTags} placeholder="Tags (comma)" placeholderTextColor={colors.muted} />
      <Text style={styles.section}>Rating</Text>
      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity key={n} onPress={() => setRating(String(n))} hitSlop={4}>
            <Ionicons name={Number(rating) >= n ? 'star' : 'star-outline'} size={28} color={colors.warning} />
          </TouchableOpacity>
        ))}
        <Text style={styles.ratingValue}>{rating ? `${rating}/5` : 'Not rated'}</Text>
      </View>
      <TextInput style={styles.input} value={rating} onChangeText={setRating} placeholder="Rating 0-5" placeholderTextColor={colors.muted} keyboardType="numeric" />

      {error && <Text style={styles.err}>{error}</Text>}

      <TouchableOpacity style={styles.btn} onPress={save} disabled={loading} activeOpacity={0.85}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Save changes</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, styles.danger]} onPress={remove} disabled={loading} activeOpacity={0.85}>
        <Ionicons name="trash-outline" size={18} color={colors.danger} />
        <Text style={[styles.btnText, { color: colors.danger }]}>Delete item</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  sub: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 14, marginBottom: 10 },
  input: {
    backgroundColor: colors.surface, color: colors.text, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
    borderWidth: 1, borderColor: colors.border, fontSize: 14
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  ratingValue: { color: colors.muted, fontSize: 13, marginLeft: 8 },
  err: { color: colors.danger, marginBottom: 10, fontSize: 13 },
  btn: {
    flexDirection: 'row', gap: 8, backgroundColor: colors.accent, borderRadius: radius.md,
    paddingVertical: 15, alignItems: 'center', justifyContent: 'center', marginTop: 10,
    shadowColor: colors.accent, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6
  },
  danger: {
    backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: 'rgba(248,113,113,0.3)',
    shadowOpacity: 0, elevation: 0
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  muted: { color: colors.muted }
});
