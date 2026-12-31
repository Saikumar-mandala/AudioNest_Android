import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator, ScrollView, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { apiFetch } from '../api';
import { POSTER_URL } from '../config';
import Focusable from '../components/Focusable';
import Select from '../components/Select';
import { colors, radius } from '../theme';

const LANGS = ['English', 'Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Gujarati', 'Other'];

export default function EditMediaScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { isAdmin } = useAuth();
  const player = usePlayer();
  const mediaId = route?.params?.id;
  const passedItem = route?.params?.item;
  const [item, setItem] = useState(passedItem || null);
  const [title, setTitle] = useState('');
  const [singer, setSinger] = useState('');
  const [hero, setHero] = useState('');
  const [heroine, setHeroine] = useState('');
  const [album, setAlbum] = useState('');
  const [year, setYear] = useState('');
  const [composer, setComposer] = useState('');
  const [tags, setTags] = useState('');
  const [rating, setRating] = useState('');
  const [languageCategory, setLanguageCategory] = useState('');
  const [folderId, setFolderId] = useState('');
  const [folders, setFolders] = useState([]);
  const [posterFile, setPosterFile] = useState(null);
  const [removePoster, setRemovePoster] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (passedItem) {
      setItem(passedItem);
      setTitle(passedItem.title || '');
      setSinger(passedItem.singer || '');
      setHero(passedItem.hero || '');
      setHeroine(passedItem.heroine || '');
      setAlbum(passedItem.album || '');
      setYear(passedItem.year ? String(passedItem.year) : '');
      setComposer(passedItem.musicDirector || '');
      setTags(Array.isArray(passedItem.tags) ? passedItem.tags.join(', ') : '');
      setRating(passedItem.rating ? String(passedItem.rating) : '');
      setLanguageCategory(passedItem.languageCategory || '');
      setFolderId(passedItem.folder?._id || '');
      setPosterFile(null);
      setRemovePoster(false);
    }
  }, [passedItem]);

  useEffect(() => {
    apiFetch('/api/folders').then((d) => setFolders(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  const pickPoster = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled) return;
    const a = res.assets?.[0];
    if (a) { setPosterFile(a); setRemovePoster(false); }
  };

  if (!isAdmin) return <View style={styles.center}><Text style={styles.muted}>Admin only.</Text></View>;
  if (!mediaId) return <View style={styles.center}><Text style={styles.muted}>No item.</Text></View>;

  const save = async () => {
    if (!title.trim()) { setError('Title cannot be empty'); return; }
    setLoading(true);
    setError(null);
    try {
      const fields = {
        title: title.trim(),
        singer, hero, heroine, album, musicDirector: composer,
        year: year.trim(),
        languageCategory,
        folderId,
        rating: Number(rating || 0),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean)
      };
      let body = fields;
      if (posterFile) {
        // Multipart upload when a new poster image is selected.
        const fd = new FormData();
        for (const [k, v] of Object.entries(fields)) {
          if (k === 'tags') fd.append('tags', Array.isArray(v) ? v.join(',') : '');
          else fd.append(k, v === undefined || v === null ? '' : String(v));
        }
        const posterBase = (title || item?.title || 'poster').replace(/[^\w.-]+/g, '_');
        const posterExt = (posterFile.mimeType || 'image/jpeg').split('/')[1] || 'jpg';
        fd.append('poster', { uri: posterFile.uri, name: posterFile.fileName || `${posterBase}.${posterExt}`, type: posterFile.mimeType || 'image/jpeg' });
        body = fd;
      } else if (removePoster) {
        body = { ...fields, posterFrom: '' };
      }
      const updated = await apiFetch(`/api/media/${mediaId}`, { method: 'PATCH', body });
      // Update the player and queue at once so a new poster shows without a reload.
      if (updated?._id) player.updateMediaItem?.(updated);
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const remove = () => {
    Alert.alert(
      'Delete item?',
      'This removes the item from the library and deletes its file from Google Drive. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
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
          }
        }
      ]
    );
  };

  const existingPoster = removePoster ? null : POSTER_URL(item);
  const previewUri = posterFile ? posterFile.uri : existingPoster;

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: 12 }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.sub}>Update the details of this media item.</Text>
      <Text style={styles.section}>Details</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={singer} onChangeText={setSinger} placeholder="Singer" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={hero} onChangeText={setHero} placeholder="Hero" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={heroine} onChangeText={setHeroine} placeholder="Heroine" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={album} onChangeText={setAlbum} placeholder="Album" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={year} onChangeText={setYear} placeholder="Year" placeholderTextColor={colors.muted} keyboardType="numeric" />
      <TextInput style={styles.input} value={composer} onChangeText={setComposer} placeholder="Composer / Music director" placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} value={tags} onChangeText={setTags} placeholder="Tags (comma separated)" placeholderTextColor={colors.muted} />

      <Text style={styles.label}>Language</Text>
      <View style={styles.chips}>
        {LANGS.map((l) => (
          <Focusable key={l} style={[styles.chip, languageCategory === l && styles.chipActive]} onPress={() => setLanguageCategory(l)}>
            <Text style={[styles.chipText, languageCategory === l && styles.chipTextActive]}>{l}</Text>
          </Focusable>
        ))}
      </View>

      <Text style={styles.label}>Folder</Text>
      <Select
        value={folderId}
        onChange={setFolderId}
        placeholder="Main folder (no folder)"
        options={[
          { value: '', label: 'Main folder (no folder)' },
          ...folders.map((f) => ({ value: f._id, label: f.name }))
        ]}
      />
      <Text style={styles.hint}>If you change the folder, the file also moves in Google Drive.</Text>

      <Text style={styles.section}>Rating</Text>
      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Focusable key={n} onPress={() => setRating(String(n))} hitSlop={4}>
            <Ionicons name={Number(rating) >= n ? 'star' : 'star-outline'} size={28} color={colors.warning} />
          </Focusable>
        ))}
        <Text style={styles.ratingValue}>{rating ? `${rating}/5` : 'Not rated'}</Text>
      </View>
      <TextInput style={styles.input} value={rating} onChangeText={setRating} placeholder="Rating 0-5" placeholderTextColor={colors.muted} keyboardType="numeric" />

      <Text style={styles.section}>Poster</Text>
      {previewUri ? <Image source={{ uri: previewUri }} style={styles.posterPreview} /> : <Text style={styles.hint}>No poster image.</Text>}
      <View style={styles.posterBtns}>
        <Focusable style={styles.posterBtn} onPress={pickPoster}>
          <Ionicons name="image-outline" size={17} color={colors.text} />
          <Text style={styles.posterBtnText}>{posterFile ? 'Change selected image' : 'Pick new poster'}</Text>
        </Focusable>
        {existingPoster || posterFile ? (
          <Focusable style={styles.posterBtn} onPress={() => { setPosterFile(null); setRemovePoster(true); }}>
            <Ionicons name="trash-outline" size={17} color={colors.danger} />
            <Text style={[styles.posterBtnText, { color: colors.danger }]}>Remove poster</Text>
          </Focusable>
        ) : null}
      </View>

      {error && <Text style={styles.err}>{error}</Text>}

      <Focusable style={styles.btn} onPress={save} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Save changes</Text>}
      </Focusable>
      <Focusable style={[styles.btn, styles.danger]} onPress={remove} disabled={loading}>
        <Ionicons name="trash-outline" size={18} color={colors.danger} />
        <Text style={[styles.btnText, { color: colors.danger }]}>Delete item</Text>
      </Focusable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  sub: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 14, marginBottom: 10 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 6, marginBottom: 6, lineHeight: 17 },
  input: {
    backgroundColor: colors.surface, color: colors.text, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
    borderWidth: 1, borderColor: colors.borderLight, fontSize: 14
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  ratingValue: { color: colors.muted, fontSize: 13, marginLeft: 8 },
  posterPreview: { width: 96, height: 96, borderRadius: radius.sm, marginBottom: 10 },
  posterBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  posterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border
  },
  posterBtnText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  err: { color: colors.danger, marginBottom: 10, marginTop: 10, fontSize: 13 },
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
