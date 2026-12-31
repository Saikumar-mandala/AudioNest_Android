import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator, ScrollView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { API_BASE, POSTER_URL } from '../config';
import { getToken, clearAuth } from '../authStorage';
import { createMediaPoster } from '../native/audioEq';
import Focusable from '../components/Focusable';
import Select from '../components/Select';
import { useTvFocused } from '../useTvFocus';
import { colors, radius } from '../theme';

const LANGS = ['English', 'Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Gujarati', 'Other'];

export default function UploadScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { isAdmin } = useAuth();
  const tvFocused = useTvFocused();
  const [files, setFiles] = useState([]);
  const [poster, setPoster] = useState(null);
  const [posterFrom, setPosterFrom] = useState('');
  const [folderId, setFolderId] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [title, setTitle] = useState('');
  const [singer, setSinger] = useState('');
  const [hero, setHero] = useState('');
  const [heroine, setHeroine] = useState('');
  const [album, setAlbum] = useState('');
  const [composer, setComposer] = useState('');
  const [year, setYear] = useState('');
  const [languageCategory, setLanguageCategory] = useState('');
  const [languageOther, setLanguageOther] = useState('');
  const [tags, setTags] = useState('');
  const [folders, setFolders] = useState([]);
  const [posters, setPosters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [fileStatuses, setFileStatuses] = useState([]);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  // Poster made from each file's cover art or video frame, keyed by file URI.
  const posterCacheRef = React.useRef({});

  const loadOptions = async () => {
    const [fl, ps] = await Promise.all([
      apiFetch('/api/folders').catch(() => []),
      apiFetch('/api/posters').catch(() => [])
    ]);
    setFolders(Array.isArray(fl) ? fl : []);
    setPosters(Array.isArray(ps) ? ps : []);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const [fl, ps] = await Promise.all([
        apiFetch('/api/folders').catch(() => []),
        apiFetch('/api/posters').catch(() => [])
      ]);
      if (!active) return;
      setFolders(Array.isArray(fl) ? fl : []);
      setPosters(Array.isArray(ps) ? ps : []);
    })();
    return () => { active = false; };
  }, []);

  if (!isAdmin) {
    return <View style={styles.center}><Text style={styles.muted}>Admin only.</Text></View>;
  }

  const pickFile = async () => {
    // Pick many files at once for bulk upload.
    const res = await DocumentPicker.getDocumentAsync({ type: ['audio/*', 'video/*', 'image/*'], multiple: true });
    if (res.canceled) return;
    const picked = (res.assets || []).filter(Boolean);
    if (!picked.length) return;
    setFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}:${f.uri}`));
      return [...prev, ...picked.filter((f) => !seen.has(`${f.name}:${f.size}:${f.uri}`))];
    });
    if (picked.length === 1 && !title) setTitle(picked[0].name);
    setSuccess(null);
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const pickPoster = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled) return;
    const a = res.assets?.[0];
    if (a) { setPoster(a); setPosterFrom(''); }
  };

  const resetForm = () => {
    setFiles([]); setPoster(null); setPosterFrom('');
    setFolderId(''); setNewFolderName('');
    setTitle(''); setSinger(''); setHero(''); setHeroine(''); setAlbum('');
    setComposer(''); setYear(''); setLanguageCategory(''); setLanguageOther(''); setTags('');
    setFileStatuses([]);
    setProgress(null);
    posterCacheRef.current = {};
  };

  const uploadOne = (form, token, onProgress) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/api/media/upload`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && typeof onProgress === 'function') onProgress(e.loaded, e.total);
    };
    xhr.onload = () => {
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else {
        const err = new Error(data?.error || `Request failed (${xhr.status})`);
        err.status = xhr.status;
        reject(err);
      }
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.send(form);
  });

  const submit = async () => {
    if (!files.length) { setError('Pick at least one file first'); return; }
    if (folderId === '__new__' && !newFolderName.trim()) { setError('Type a name for the new folder'); return; }
    setLoading(true);
    setError(null);
    setSuccess(null);
    setFileStatuses(files.map(() => 'pending'));
    const totalBytes = files.reduce((s, f) => s + (f.size || 0), 0) || 1;
    setProgress({ current: 0, total: files.length, name: files[0]?.name || '', loaded: 0, totalBytes });
    const token = await getToken();
    const uploadedTitles = [];
    const failed = [];
    let completedBytes = 0;
    let posterSourceId = null;
    try {
      // Upload one by one so each file has its own result and errors are clear.
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setProgress({ current: i + 1, total: files.length, name: f.name, loaded: completedBytes, totalBytes });
        setFileStatuses((prev) => prev.map((s, idx) => (idx === i ? 'uploading' : s)));

        // When no poster is chosen, make one from the file: cover art for audio
        // and a frame for video. Each file gets its own poster.
        let autoPoster = null;
        const isMediaFile = /^(audio|video)\//.test(f.mimeType || '') || /\.(mp3|m4a|aac|wav|flac|ogg|opus|mp4|mkv|webm|mov|3gp)$/i.test(f.name || '');
        if (!poster && !posterFrom && isMediaFile) {
          autoPoster = posterCacheRef.current[f.uri] || createMediaPoster(f.uri);
          if (autoPoster) posterCacheRef.current[f.uri] = autoPoster;
        }

        const buildForm = () => {
          const form = new FormData();
          form.append('file', { uri: f.uri, name: f.name, type: f.mimeType || 'application/octet-stream' });
          if (folderId === '__new__') form.append('newFolderName', newFolderName.trim());
          else if (folderId) form.append('folderId', folderId);
          if (poster && i === 0) {
            const posterBase = (files.length === 1 && files[0]?.name) ? files[0].name.replace(/\.[^.]+$/, '') : 'poster';
            const posterExt = (poster.mimeType || 'image/jpeg').split('/')[1] || 'jpg';
            form.append('poster', { uri: poster.uri, name: poster.fileName || `${posterBase}.${posterExt}`, type: poster.mimeType || 'image/jpeg' });
          } else if (poster && posterSourceId) {
            form.append('posterFrom', posterSourceId);
          } else if (!poster && posterFrom) {
            form.append('posterFrom', posterFrom);
          } else if (!poster && autoPoster) {
            const baseName = (f.name || 'poster').replace(/\.[^.]+$/, '') || 'poster';
            form.append('poster', { uri: autoPoster, name: `${baseName}.jpg`, type: 'image/jpeg' });
          }
          // In bulk mode each file uses its own name as the title.
          if (files.length === 1 && title) form.append('title', title);
          if (singer) form.append('singer', singer);
          if (hero) form.append('hero', hero);
          if (heroine) form.append('heroine', heroine);
          if (album) form.append('album', album);
          if (composer) form.append('musicDirector', composer);
          if (year) form.append('year', year);
          const langValue = languageCategory === 'Other' ? languageOther.trim() : languageCategory;
          if (langValue) form.append('languageCategory', langValue);
          if (tags) tags.split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => form.append('tags', t));
          return form;
        };

        let done = false;
        let attempt = 0;
        while (!done && attempt < 2) {
          attempt++;
          try {
            const data = await uploadOne(buildForm(), token, (loaded) => {
              const pctBytes = completedBytes + loaded;
              setProgress({ current: i + 1, total: files.length, name: f.name, loaded: pctBytes, totalBytes });
            });
            uploadedTitles.push(data?.title || f.name);
            if (data?._id && (poster || posterFrom)) posterSourceId = data._id;
            completedBytes += f.size || 0;
            setFileStatuses((prev) => prev.map((s, idx) => (idx === i ? 'done' : s)));
            done = true;
          } catch (itemErr) {
            if (itemErr.status === 401) {
              try { await clearAuth(); } catch {}
              throw itemErr;
            }
            if (attempt >= 2) {
              failed.push(`${f.name}: ${itemErr.message || 'Upload failed'}`);
              completedBytes += f.size || 0;
              setFileStatuses((prev) => prev.map((s, idx) => (idx === i ? 'failed' : s)));
              done = true;
            }
          }
        }
      }
      if (failed.length) setError(`${failed.length} file(s) failed:\n${failed.join('\n')}`);
      if (uploadedTitles.length) {
        setSuccess(`Uploaded ${uploadedTitles.length} of ${files.length} item(s).`);
        resetForm();
        loadOptions();
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  const chosenPoster = posters.find((p) => String(p.mediaId) === String(posterFrom));
  const previewUri = poster ? poster.uri : chosenPoster ? POSTER_URL(chosenPoster) : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: 12 }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.sub}>Add a new song, video, or image to your library.</Text>

      <Focusable style={[styles.pickBtn, files.length && styles.pickBtnActive]} onPress={pickFile} hasTVPreferredFocus={tvFocused}>
        <Ionicons name={files.length ? 'checkmark-circle' : 'cloud-upload-outline'} size={22} color={files.length ? colors.success : colors.accent} />
        <Text style={[styles.pickText, files.length && styles.pickTextActive]} numberOfLines={1}>
          {files.length ? `${files.length} file(s) selected — tap to add more` : 'Pick files (select many at once)'}
        </Text>
      </Focusable>
      {files.length > 0 ? (
        <View style={styles.fileList}>
          {files.map((f, i) => (
            <View key={`${f.uri}-${i}`} style={styles.fileRow}>
              <Ionicons name="musical-notes-outline" size={16} color={colors.accent} />
              <Text style={styles.fileName} numberOfLines={1}>{f.name}</Text>
              {f.size ? <Text style={styles.fileSize}>{(f.size / 1024 / 1024).toFixed(1)} MB</Text> : null}
              <Focusable onPress={() => removeFile(i)} hitSlop={8} style={styles.fileRemove} accessibilityLabel={`Remove ${f.name}`}>
                <Ionicons name="close" size={16} color={colors.muted} />
              </Focusable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.pickRow}>
        <Focusable style={[styles.pickSmall, (poster || posterFrom) && styles.pickBtnActive]} onPress={pickPoster}>
          <Ionicons name="image-outline" size={18} color={poster ? colors.success : colors.textDim} />
          <Text style={styles.pickSmallText} numberOfLines={1}>{poster ? 'Poster selected' : posterFrom ? 'Using existing poster' : 'Pick poster'}</Text>
        </Focusable>
      </View>
      {previewUri ? <Image source={{ uri: previewUri }} style={styles.posterPreview} /> : null}

      <Text style={styles.section}>Folder</Text>
      <Select
        value={folderId}
        onChange={setFolderId}
        placeholder="Main folder (no folder)"
        options={[
          { value: '', label: 'Main folder (no folder)' },
          ...folders.map((f) => ({ value: f._id, label: f.name })),
          { value: '__new__', label: '+ New folder...' }
        ]}
      />
      {folderId === '__new__' ? (
        <TextInput
          style={[styles.input, { marginTop: 10 }]}
          placeholder="New folder name, for example Telugu Songs"
          value={newFolderName}
          onChangeText={setNewFolderName}
          placeholderTextColor={colors.muted}
        />
      ) : null}
      {!poster ? (
        <>
          <Text style={[styles.label, { marginTop: 14 }]}>Or reuse an existing poster</Text>
          <Select
            value={posterFrom}
            onChange={(v) => { setPosterFrom(v); if (v) setPoster(null); }}
            placeholder="No poster"
            options={[
              { value: '', label: 'No poster' },
              ...posters.map((p) => ({ value: p.mediaId, label: `${p.title} (${p.count})` }))
            ]}
          />
        </>
      ) : null}

      <Text style={styles.section}>Details</Text>
      {files.length > 1 ? (
        <Text style={styles.hint}>Each file uses its own file name as the title. The details below apply to all selected files.</Text>
      ) : null}
      <TextInput style={styles.input} placeholder="Title" value={title} onChangeText={setTitle} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Singer" value={singer} onChangeText={setSinger} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Hero" value={hero} onChangeText={setHero} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Heroine" value={heroine} onChangeText={setHeroine} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Album" value={album} onChangeText={setAlbum} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Composer / Music director" value={composer} onChangeText={setComposer} placeholderTextColor={colors.muted} />
      <TextInput style={styles.input} placeholder="Year" value={year} onChangeText={setYear} placeholderTextColor={colors.muted} keyboardType="numeric" />

      <Text style={styles.label}>Language</Text>
      <View style={styles.chips}>
        {LANGS.map((l) => (
          <Focusable key={l} style={[styles.chip, languageCategory === l && styles.chipActive]} onPress={() => setLanguageCategory(l)}>
            <Text style={[styles.chipText, languageCategory === l && styles.chipTextActive]}>{l}</Text>
          </Focusable>
        ))}
      </View>
      {languageCategory === 'Other' ? (
        <TextInput style={styles.input} placeholder="Enter language" value={languageOther} onChangeText={setLanguageOther} placeholderTextColor={colors.muted} />
      ) : null}
      <TextInput style={styles.input} placeholder="Tags (comma separated)" value={tags} onChangeText={setTags} placeholderTextColor={colors.muted} />

      {loading && progress ? (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(((progress.loaded || 0) / (progress.totalBytes || 1)) * 100)}%` }]} />
          </View>
          <Text style={styles.progressText}>
            Uploading {progress.current} of {progress.total}: {progress.name} ({((progress.loaded || 0) / 1024 / 1024).toFixed(1)} / {((progress.totalBytes || 0) / 1024 / 1024).toFixed(1)} MB)
          </Text>
          <View style={styles.statusList}>
            {files.map((f, i) => (
              <View key={`${f.uri}-${i}`} style={styles.statusRow}>
                <Ionicons
                  name={
                    fileStatuses[i] === 'done'
                      ? 'checkmark-circle'
                      : fileStatuses[i] === 'failed'
                      ? 'close-circle'
                      : fileStatuses[i] === 'uploading'
                      ? 'cloud-upload-outline'
                      : 'time-outline'
                  }
                  size={16}
                  color={
                    fileStatuses[i] === 'done'
                      ? colors.success
                      : fileStatuses[i] === 'failed'
                      ? colors.danger
                      : fileStatuses[i] === 'uploading'
                      ? colors.accent
                      : colors.muted
                  }
                />
                <Text style={styles.statusName} numberOfLines={1}>{f.name}</Text>
                <Text style={styles.statusText}>{fileStatuses[i] || 'pending'}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {error && <Text style={styles.err}>{error}</Text>}
      {success && <Text style={styles.ok}>{success}</Text>}

      <Focusable style={styles.btn} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{files.length > 1 ? `Upload ${files.length} files` : 'Upload'}</Text>}
      </Focusable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, width: '100%', alignSelf: 'center' },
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
  fileList: {
    backgroundColor: colors.surface, borderRadius: radius.md, padding: 8, marginBottom: 10,
    borderWidth: 1, borderColor: colors.border, gap: 2
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingHorizontal: 4 },
  fileName: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '600' },
  fileSize: { color: colors.muted, fontSize: 11 },
  fileRemove: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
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
    borderWidth: 1, borderColor: colors.borderLight, fontSize: 14
  },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  hint: { color: colors.muted, fontSize: 12, marginBottom: 10, lineHeight: 17 },
  progress: { color: colors.accent, marginBottom: 8, fontSize: 13, fontWeight: '600' },
  progressWrap: { marginBottom: 12 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surface3, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
  progressText: { color: colors.accent, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  statusList: { gap: 6 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  statusName: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '600' },
  statusText: { color: colors.muted, fontSize: 11, textTransform: 'capitalize' },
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
