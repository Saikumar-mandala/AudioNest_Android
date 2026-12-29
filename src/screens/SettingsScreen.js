import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { colors, radius } from '../theme';

export default function SettingsScreen() {
  const p = usePlayer();

  const Option = ({ label, value, onPress }) => (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.8}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.valueWrap}>
        <Text style={styles.value}>{value}</Text>
        <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted} />
      </View>
    </TouchableOpacity>
  );

  const Chip = ({ label, active, onPress }) => (
    <TouchableOpacity style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>Playback settings</Text>
      <Text style={styles.sub}>Tune how your music plays on this device.</Text>

      <Text style={styles.section}>Crossfade</Text>
      <View style={styles.card}>
        <View style={styles.chips}>
          {[0, 2, 4, 6, 8].map((v) => (
            <Chip key={v} label={v === 0 ? 'Off' : `${v}s`} active={p.crossfade === v} onPress={() => p.setCrossfade(v)} />
          ))}
        </View>
      </View>

      <Text style={styles.section}>Playback</Text>
      <View style={styles.card}>
        <Option label="Volume normalization" value={p.normalize ? 'On' : 'Off'} onPress={() => p.setNormalize(!p.normalize)} />
        <View style={styles.divider} />
        <Option label="Repeat" value={p.repeat} onPress={p.cycleRepeat} />
        <View style={styles.divider} />
        <Option label="Shuffle" value={p.shuffle ? 'On' : 'Off'} onPress={p.toggleShuffle} />
      </View>

      <Text style={styles.section}>Equalizer</Text>
      <View style={styles.card}>
        <View style={styles.noteRow}>
          <MaterialCommunityIcons name="information-outline" size={15} color={colors.warning} />
          <Text style={styles.note}>EQ bands are saved, but audio processing is not applied in this build.</Text>
        </View>
        <Text style={styles.label}>Bass · {p.bass}</Text>
        <View style={styles.chips}>
          {[-2, -1, 0, 1, 2].map((v) => (
            <Chip key={v} label={String(v)} active={p.bass === v} onPress={() => p.setBass(v)} />
          ))}
        </View>
        <Text style={[styles.label, { marginTop: 12 }]}>Treble · {p.treble}</Text>
        <View style={styles.chips}>
          {[-2, -1, 0, 1, 2].map((v) => (
            <Chip key={v} label={String(v)} active={p.treble === v} onPress={() => p.setTreble(v)} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
  h1: { color: colors.text, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: 8 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 22, marginBottom: 10 },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14,
    borderWidth: 1, borderColor: colors.border
  },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  rowLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  value: { color: colors.muted, fontSize: 14, textTransform: 'capitalize' },
  divider: { height: 1, backgroundColor: colors.border },
  noteRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginBottom: 12 },
  note: { color: colors.warning, fontSize: 12, flex: 1, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' }
});
