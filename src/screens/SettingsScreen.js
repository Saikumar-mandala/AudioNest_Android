import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { usePlayer } from '../context/PlayerContext';

export default function SettingsScreen() {
  const p = usePlayer();
  const Option = ({ label, value, onPress }) => (
    <TouchableOpacity style={styles.row} onPress={onPress}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.h1}>Playback settings</Text>

      <Text style={styles.section}>Crossfade</Text>
      <View style={styles.chips}>
        {[0, 2, 4, 6, 8].map((v) => (
          <TouchableOpacity key={v} style={[styles.chip, p.crossfade === v && styles.chipActive]} onPress={() => p.setCrossfade(v)}>
            <Text style={[styles.chipText, p.crossfade === v && styles.chipTextActive]}>{v === 0 ? 'Off' : `${v}s`}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.section}>Normalization</Text>
      <Option label="Volume normalization" value={p.normalize ? 'On' : 'Off'} onPress={() => p.setNormalize(!p.normalize)} />

      <Text style={styles.section}>Equalizer (stored preference)</Text>
      <Text style={styles.note}>EQ bands are saved but audio processing is not applied in this build (requires native audio engine).</Text>
      <Text style={styles.label}>Bass: {p.bass}</Text>
      <View style={styles.chips}>
        {[-2, -1, 0, 1, 2].map((v) => (
          <TouchableOpacity key={v} style={[styles.chip, p.bass === v && styles.chipActive]} onPress={() => p.setBass(v)}>
            <Text style={[styles.chipText, p.bass === v && styles.chipTextActive]}>{v}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.label}>Treble: {p.treble}</Text>
      <View style={styles.chips}>
        {[-2, -1, 0, 1, 2].map((v) => (
          <TouchableOpacity key={v} style={[styles.chip, p.treble === v && styles.chipActive]} onPress={() => p.setTreble(v)}>
            <Text style={[styles.chipText, p.treble === v && styles.chipTextActive]}>{v}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.section}>Repeat / Shuffle</Text>
      <Option label="Repeat" value={p.repeat} onPress={p.cycleRepeat} />
      <Option label="Shuffle" value={p.shuffle ? 'On' : 'Off'} onPress={p.toggleShuffle} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10' },
  h1: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 16 },
  section: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  label: { color: '#9ca3af', marginBottom: 6, marginTop: 8 },
  rowLabel: { color: '#fff' },
  note: { color: '#f59e0b', fontSize: 12, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#1a1b20', padding: 14, borderRadius: 10, borderWidth: 1, borderColor: '#2a2b31', marginBottom: 8 },
  value: { color: '#9ca3af' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#1a1b20', borderWidth: 1, borderColor: '#2a2b31' },
  chipActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  chipText: { color: '#9ca3af', fontSize: 12 },
  chipTextActive: { color: '#fff', fontWeight: '600' }
});
