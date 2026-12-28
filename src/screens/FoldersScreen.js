import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, FlatList } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';

export default function FoldersScreen() {
  const { isAdmin } = useAuth();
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

  useEffect(() => { load(); }, []);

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

  if (!isAdmin) return <View style={styles.center}><Text style={styles.muted}>Admin only.</Text></View>;

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>Folders</Text>
      <View style={styles.row}>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="New folder name" placeholderTextColor="#8a8f98" />
        <TouchableOpacity style={styles.btn} onPress={create} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create</Text>}
        </TouchableOpacity>
      </View>
      {error && <Text style={styles.err}>{error}</Text>}
      <FlatList
        data={folders}
        keyExtractor={(f) => String(f._id)}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemCount}>{item.itemCount || 0} items</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10', padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  input: { flex: 1, backgroundColor: '#1a1b20', color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: '#2a2b31' },
  btn: { backgroundColor: '#7c3aed', borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  err: { color: '#f87171', marginBottom: 10 },
  item: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, backgroundColor: '#1a1b20', borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: '#2a2b31' },
  itemName: { color: '#fff', fontWeight: '600' },
  itemCount: { color: '#9ca3af', fontSize: 12 },
  muted: { color: '#9ca3af' }
});
