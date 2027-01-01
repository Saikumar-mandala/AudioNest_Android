import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, TextInput, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Focusable from './Focusable';
import { loadPlaylists, addToPlaylist, createPlaylist } from '../userLibrary';
import { colors, radius } from '../theme';

// Bottom sheet to add one media item to a playlist, or to a new playlist.
export default function AddToPlaylistSheet({ visible, item, onClose }) {
  const insets = useSafeAreaInsets();
  const [playlists, setPlaylists] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setMessage('');
    setName('');
    (async () => {
      setLoading(true);
      const list = await loadPlaylists();
      if (active) {
        setPlaylists(list);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [visible]);

  const addTo = async (playlistId) => {
    if (!item?._id || busy) return;
    setBusy(true);
    const list = await addToPlaylist(playlistId, item);
    setPlaylists(list);
    setBusy(false);
    setMessage('Added to playlist.');
    setTimeout(() => { onClose?.(); }, 350);
  };

  const createAndAdd = async () => {
    const clean = name.trim();
    if (!clean || !item?._id || busy) return;
    setBusy(true);
    let list = await createPlaylist(clean, []);
    const created = list.find((p) => p.name === clean);
    if (created) list = await addToPlaylist(created.id, item);
    setPlaylists(list);
    setName('');
    setBusy(false);
    setMessage('Created and added.');
    setTimeout(() => { onClose?.(); }, 350);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} focusable={false} accessible={false} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>Add to playlist</Text>
            <Focusable onPress={onClose} hitSlop={10} hasTVPreferredFocus>
              <Ionicons name="close" size={22} color={colors.muted} />
            </Focusable>
          </View>
          <Text style={styles.sub} numberOfLines={1}>{item?.title || ''}</Text>

          <View style={styles.newRow}>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="New playlist name"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              onSubmitEditing={createAndAdd}
            />
            <Focusable style={[styles.createBtn, !name.trim() && styles.btnOff]} onPress={createAndAdd} disabled={!name.trim() || busy}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.createText}>Create</Text>
            </Focusable>
          </View>

          {message ? <Text style={styles.message}>{message}</Text> : null}

          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            {loading ? (
              <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
            ) : playlists.length === 0 ? (
              <Text style={styles.empty}>No playlists yet. Create one above.</Text>
            ) : playlists.map((pl) => {
              const has = (pl.items || []).some((x) => x._id === item?._id);
              return (
                <Focusable
                  key={pl.id}
                  style={styles.row}
                  onPress={() => !has && addTo(pl.id)}
                  disabled={has || busy}
                >
                  <MaterialCommunityIcons name="playlist-play" size={20} color={colors.accent} />
                  <Text style={styles.rowLabel} numberOfLines={1}>{pl.name}</Text>
                  <Text style={styles.rowCount}>{(pl.items || []).length}</Text>
                  {has ? (
                    <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
                  ) : (
                    <Ionicons name="add-circle-outline" size={18} color={colors.muted} />
                  )}
                </Focusable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10, width: '100%', maxWidth: 620, alignSelf: 'center'
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderLight, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 },
  sub: { color: colors.muted, fontSize: 12, marginBottom: 12 },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  input: {
    flex: 1, backgroundColor: colors.surface2, color: colors.text,
    borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.borderLight, fontSize: 14
  },
  createBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  btnOff: { opacity: 0.45 },
  createText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  message: { color: colors.accent, fontSize: 12, marginBottom: 6 },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  rowCount: { color: colors.muted, fontSize: 12, marginRight: 6 }
});
