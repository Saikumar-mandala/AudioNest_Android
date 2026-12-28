import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';

const LANGS = ['', 'English', 'Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Gujarati', 'Other'];

export default function UploadScreen({ navigation }) {
  const { isAdmin } = useAuth();
  const [file, setFile] = useState(null);
  const [poster, setPoster] = useState(null);
  const [captions, setCaptions] = useState(null);
  const [title, setTitle] = useState('');
  const [singer, setSinger] = useState('');
  const [album, setAlbum] = useState('');
  const [composer, setComposer] = useState('');
  const [year, setYear] = useState('');
  const [languageCategory, setLanguageCategory] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  if (!isAdmin) {
    return <View style={styles.center}><Text style={styles.muted}>Admin only.</Text></View>;
  }

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['audio/*', 'video/*', 'image/*'] });
    if (res.canceled) return;
    const a = res.assets?.[0];
    if (a) { setFile(a); if (!title) setTitle(a.name); }
  };

  const pickPoster = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (res.canceled) return;
    const a = res.assets?.[0];
    if (a) setPoster(a);
  };

  const pickCaptions = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/vtt', 'application/x-subrip', '*/*'] });
    if (res.canceled) return;
    const a = res.assets?.[0];
    if (a) setCaptions(a);
  };

  const submit = async () => {
    if (!file) { setError('Pick a file first'); return; }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const form = new FormData();
      form.append('file', { uri: file.uri, name: file.name, type: file.mimeType || 'application/octet-stream' });
      if (poster) form.append('poster', { uri: poster.uri, name: poster.fileName || 'poster.jpg', type: poster.mimeType || 'image/jpeg' });
      if (captions) form.append('captions', { uri: captions.uri, name: captions.name, type: captions.mimeType || 'text/vtt' });
      if (title) form.append('title', title);
      if (singer) form.append('singer', singer);
      if (album) form.append('album', album);
      if (composer) form.append('musicDirector', composer);
      if (year) form.append('year', year);
      if (languageCategory) form.append('languageCategory', languageCategory);
      if (tags) tags.split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => form.append('tags', t));

      // apiFetch doesn't handle FormData token automatically? It does set Authorization.
      const token = await (await import('../authStorage')).getToken();
      const base = (await import('../config')).API_BASE;
      const res = await fetch(`${base}/api/media/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Upload failed');
      setSuccess('Uploaded: ' + (data.title || ''));
      setFile(null); setPoster(null); setCaptions(null); setTitle(''); setSinger(''); setAlbum(''); setComposer(''); setYear(''); setTags('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.h1}>Upload media</Text>

      <TouchableOpacity style={styles.pickBtn} onPress={pickFile}>
        <Text style={styles.pickText}>{file ? file.name : 'Pick file'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.pickBtn} onPress={pickPoster}>
        <Text style={styles.pickText}>{poster ? 'Poster selected' : 'Pick poster (optional)'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.pickBtn} onPress={pickCaptions}>
        <Text style={styles.pickText}>{captions ? captions.name : 'Pick captions .vtt (optional)'}</Text>
      </TouchableOpacity>
      {poster && <Image source={{ uri: poster.uri }} style={styles.posterPreview} />}

      <TextInput style={styles.input} placeholder="Title" value={title} onChangeText={setTitle} placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} placeholder="Singer" value={singer} onChangeText={setSinger} placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} placeholder="Album" value={album} onChangeText={setAlbum} placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} placeholder="Composer / Music director" value={composer} onChangeText={setComposer} placeholderTextColor="#8a8f98" />
      <TextInput style={styles.input} placeholder="Year" value={year} onChangeText={setYear} placeholderTextColor="#8a8f98" keyboardType="numeric" />
      <Text style={styles.label}>Language</Text>
      <View style={styles.chips}>
        {LANGS.filter(Boolean).map((l) => (
          <TouchableOpacity key={l} style={[styles.chip, languageCategory === l && styles.chipActive]} onPress={() => setLanguageCategory(l)}>
            <Text style={[styles.chipText, languageCategory === l && styles.chipTextActive]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput style={styles.input} placeholder="Tags (comma separated)" value={tags} onChangeText={setTags} placeholderTextColor="#8a8f98" />

      {error && <Text style={styles.err}>{error}</Text>}
      {success && <Text style={styles.ok}>{success}</Text>}

      <TouchableOpacity style={styles.btn} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Upload</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 16 },
  pickBtn: { backgroundColor: '#1a1b20', borderRadius: 10, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#2a2b31', borderStyle: 'dashed' },
  pickText: { color: '#9ca3af', textAlign: 'center' },
  posterPreview: { width: 80, height: 80, borderRadius: 8, marginBottom: 10 },
  input: { backgroundColor: '#1a1b20', color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10, borderWidth: 1, borderColor: '#2a2b31' },
  label: { color: '#9ca3af', marginBottom: 6, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#1a1b20', borderWidth: 1, borderColor: '#2a2b31' },
  chipActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  chipText: { color: '#9ca3af', fontSize: 12 },
  chipTextActive: { color: '#fff' },
  err: { color: '#f87171', marginBottom: 10 },
  ok: { color: '#34d399', marginBottom: 10 },
  btn: { backgroundColor: '#7c3aed', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#fff', fontWeight: '600' },
  muted: { color: '#9ca3af' }
});
