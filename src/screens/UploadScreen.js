import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { colors, radius } from '../theme';

const LANGS = ['English', 'Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Gujarati', 'Other'];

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
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sub}>Add a new song, video, or image to your library.</Text>

      <TouchableOpacity style={[styles.pickBtn, file && styles.pickBtnActive]} onPress={pickFile} activeOpacity={0.85}>
        <Ionicons name={file ? 'checkmark-circle' : 'cloud-upload-outline'} size={22} color={file ? colors.success : colors.accent} />
        <Text style={[styles.pickText, file && styles.pickTextActive]} numberOfLines={1}>{file ? file.name : 'Pick file'}</Text>
      </TouchableOpacity>

      <View style={styles.pickRow}>
        <TouchableOpacity style={[styles.pickSmall, poster && styles.pickBtnActive]} onPress={pickPoster} activeOpacity={0.85}>
          <Ionicons name="image-outline" size={18} color={poster ? colors.success : colors.textDim} />
          <Text style={styles.pickSmallText} numberOfLines={1}>{poster ? 'Poster selected' : 'Pick poster'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.pickSmall, captions && styles.pickBtnActive]} onPress={pickCaptions} activeOpacity={0.85}>
          <Ionicons name="document-text-outline" size={18} color={captions ? colors.success : colors.textDim} />
          <Text style={styles.pickSmallText} numberOfLines={1}>{captions ? 'Captions selected' : 'Pick captions (.vtt)'}</Text>
        </TouchableOpacity>
      </View>
      {poster && <Image source={{ uri: poster.uri }} style={styles.posterPreview} />}

      <Text style={styles.section}>Details</Text>
      <TextInput style={styles.input} placeholder="Title" value={title} onChangeText={setTitle} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Singer" value={singer} onChangeText={setSinger} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Album" value={album} onChangeText={setAlbum} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Composer / Music director" value={composer} onChangeText={setComposer} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Year" value={year} onChangeText={setYear} placeholderTextColor={colors.muted} keyboardType="numeric" />

      <Text style={styles.label}>Language</Text>
      <View style={styles.chips}>
        {LANGS.map((l) => (
          <TouchableOpacity key={l} style={[styles.chip, languageCategory === l && styles.chipActive]} onPress={() => setLanguageCategory(l)}>
            <Text style={[styles.chipText, languageCategory === l && styles.chipTextActive]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput style={styles.input} placeholder="Tags (comma separated)" value={tags} onChangeText={setTags} placeholderTextColor={colors.muted} />

      {error && <Text style={styles.err}>{error}</Text>}
      {success && <Text style={styles.ok}>{success}</Text>}

      <TouchableOpacity style={styles.btn} onPress={submit} disabled={loading} activeOpacity={0.85}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Upload</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  sub: { color: colors.muted, fontSize: 13, marginBottom: 14 },
  pickBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, marginBottom: 10,
    borderWidth: 1, borderColor: colors.accent, borderStyle: 'dashed'
  },
  pickBtnActive: { borderColor: colors.border, borderStyle: 'solid' },
  pickText: { color: colors.textDim, fontWeight: '600', flex: 1 },
  pickTextActive: { color: colors.text },
  pickRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  pickSmall: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.surface, borderRadius: radius.md, padding: 12,
    borderWidth: 1, borderColor: colors.border
  },
  pickSmallText: { color: colors.textDim, fontSize: 12, fontWeight: '600', flex: 1 },
  posterPreview: { width: 84, height: 84, borderRadius: radius.sm, marginBottom: 12 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 8, marginBottom: 10 },
  input: {
    backgroundColor: colors.surface, color: colors.text, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
    borderWidth: 1, borderColor: colors.border, fontSize: 14
  },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  err: { color: colors.danger, marginBottom: 10, fontSize: 13 },
  ok: { color: colors.success, marginBottom: 10, fontSize: 13, fontWeight: '600' },
  btn: {
    backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 15,
    alignItems: 'center', marginTop: 10,
    shadowColor: colors.accent, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  muted: { color: colors.muted }
});
