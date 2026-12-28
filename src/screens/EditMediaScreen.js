import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';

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
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.h1}>Edit media</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} value={singer} onChangeText={setSinger} placeholder="Singer" placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} value={album} onChangeText={setAlbum} placeholder="Album" placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} value={year} onChangeText={setYear} placeholder="Year" placeholderTextColor="#8a8f98" keyboardType="numeric" />
      <TextInput style={styles.input} value={composer} onChangeText={setComposer} placeholder="Composer" placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} value={tags} onChangeText={setTags} placeholder="Tags (comma)" placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} value={rating} onChangeText={setRating} placeholder="Rating 0-5" placeholderTextColor="#8a8f98" keyboardType="numeric" />

      {error && <Text style={styles.err}>{error}</Text>}

      <TouchableOpacity style={styles.btn} onPress={save} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Save</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, styles.danger]} onPress={remove} disabled={loading}>
        <Text style={styles.btnText}>Delete</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 16 },
  input: { backgroundColor: '#1a1b20', color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10, borderWidth: 1, borderColor: '#2a2b31' },
  err: { color: '#f87171', marginBottom: 10 },
  btn: { backgroundColor: '#7c3aed', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  danger: { backgroundColor: '#dc2626' },
  btnText: { color: '#fff', fontWeight: '600' },
  muted: { color: '#9ca3af' }
});
