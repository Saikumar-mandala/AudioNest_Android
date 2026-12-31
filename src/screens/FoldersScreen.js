import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator, FlatList, Alert } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import Focusable from '../components/Focusable';
import { useTvFocused } from '../useTvFocus';
import { colors, radius } from '../theme';

export default function FoldersScreen() {
  const insets = useSafeAreaInsets();
  const { isAdmin } = useAuth();
  const tvFocused = useTvFocused();
  const [folders, setFolders] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      const data = await apiFetch('/api/folders');
      setFolders(Array.isArray(data) ? data : []);
    } catch (e) { setError(e.message); }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch('/api/folders');
        if (active) setFolders(Array.isArray(data) ? data : []);
      } catch (e) {
        if (active) setError(e.message);
      }
    })();
    return () => { active = false; };
  }, []);

  const create = async () => {
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await apiFetch('/api/folders', { method: 'POST', body: { name: name.trim() } });
      setName('');
      await load();
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const remove = (folder) => {
    Alert.alert(
      'Delete folder?',
      `"${folder.name}" will be removed from the library and from Google Drive. Only empty folders can be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setError(null);
            try {
              await apiFetch(`/api/folders/${folder._id}`, { method: 'DELETE' });
              await load();
            } catch (e) { setError(e.message); }
          }
        }
      ]
    );
  };

  if (!isAdmin) return <View style={styles.center}><Text style={styles.muted}>Admin only.</Text></View>;

  return (
    <View style={[styles.container, { paddingTop: 12 }]}>
      <Text style={styles.sub}>Organize your media into folders.</Text>
      <View style={styles.row}>
        <View style={styles.inputBox}>
          <Ionicons name="folder-outline" size={18} color={colors.muted} />
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="New folder name" placeholderTextColor={colors.muted} />
        </View>
        <Focusable style={styles.btn} onPress={create} disabled={loading} activeOpacity={0.85} hasTVPreferredFocus={tvFocused}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create</Text>}
        </Focusable>
      </View>
      {error && <Text style={styles.err}>{error}</Text>}
      <FlatList
        data={folders}
        keyExtractor={(f) => String(f._id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={<Text style={styles.muted}>No folders yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View style={styles.itemIcon}>
              <MaterialCommunityIcons name="folder" size={20} color={colors.accent} />
            </View>
            <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.itemCount}>{item.itemCount || 0} items</Text>
            {!item.itemCount ? (
              <Focusable style={styles.delBtn} onPress={() => remove(item)} hitSlop={6}>
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
              </Focusable>
            ) : null}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  sub: { color: colors.muted, fontSize: 13, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  inputBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border
  },
  input: { flex: 1, color: colors.text, paddingVertical: 12, fontSize: 14 },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingHorizontal: 18, justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  err: { color: colors.danger, marginBottom: 10 },
  item: {
    flexDirection: 'row', alignItems: 'center', padding: 12,
    backgroundColor: colors.surface, borderRadius: radius.md, marginBottom: 10,
    borderWidth: 1, borderColor: colors.border
  },
  itemIcon: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center', marginRight: 12
  },
  itemName: { color: colors.text, fontWeight: '600', fontSize: 15, flex: 1 },
  itemCount: { color: colors.muted, fontSize: 12 },
  delBtn: { marginLeft: 10, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: colors.danger },
  muted: { color: colors.muted, textAlign: 'center', marginTop: 24 }
});
