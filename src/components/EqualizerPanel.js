import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import Focusable from './Focusable';
import { colors, radius } from '../theme';
import {
  EQ_BAND_LABELS, EQ_PRESETS, EQ_MIN_DB, EQ_MAX_DB,
  audioEqAvailable, eqGetInfo
} from '../native/audioEq';

// Horizontal slider for one EQ band. Drag on the phone; the - and + buttons
// next to it also work with a TV remote.
function BandSlider({ value, onChange, active, disabled }) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const ratio = (value - EQ_MIN_DB) / (EQ_MAX_DB - EQ_MIN_DB);
  const valueX = width * ratio;
  const centerX = width / 2;
  const fillLeft = Math.min(centerX, valueX);
  const fillWidth = Math.abs(valueX - centerX);

  const setAt = (x) => {
    if (disabled) return;
    const w = widthRef.current;
    if (w <= 0) return;
    const r = Math.max(0, Math.min(1, x / w));
    const db = Math.round(EQ_MIN_DB + r * (EQ_MAX_DB - EQ_MIN_DB));
    onChange(db);
  };

  return (
    <View
      style={styles.sliderHit}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        widthRef.current = w;
        setWidth(w);
      }}
      onStartShouldSetResponder={() => !disabled}
      onMoveShouldSetResponder={() => !disabled}
      onResponderGrant={(e) => setAt(e.nativeEvent.locationX)}
      onResponderMove={(e) => setAt(e.nativeEvent.locationX)}
    >
      <View style={styles.track}>
        {width > 0 ? (
          <View
            style={[
              styles.fill,
              { left: fillLeft, width: fillWidth, backgroundColor: active ? colors.accent : colors.muted }
            ]}
          />
        ) : null}
        <View pointerEvents="none" style={styles.centerMark} />
      </View>
      {width > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            { left: Math.max(0, Math.min(width - 16, valueX - 8)), backgroundColor: active ? colors.accent : colors.borderLight }
          ]}
        />
      ) : null}
    </View>
  );
}

export default function EqualizerPanel() {
  const p = usePlayer();
  const [info] = useState(() => eqGetInfo());
  const available = audioEqAvailable && info?.supported !== false;
  const presets = Object.keys(EQ_PRESETS);

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Real-time equalizer</Text>
          <Text style={styles.sub}>
            {p.eqOn ? `On · ${p.eqPreset === 'Custom' ? 'Custom' : p.eqPreset}` : 'Off'}
          </Text>
        </View>
        <Focusable
          style={[styles.toggle, p.eqOn && styles.toggleOn]}
          onPress={() => p.setEqOn(!p.eqOn)}
          disabled={!available}
        >
          <Icon name="power" size={16} color={p.eqOn ? '#fff' : colors.textDim} />
          <Text style={[styles.toggleText, p.eqOn && styles.toggleTextOn]}>{p.eqOn ? 'On' : 'Off'}</Text>
        </Focusable>
      </View>

      {!available ? (
        <View style={styles.noteRow}>
          <Icon name="information-outline" size={15} color={colors.warning} />
          <Text style={styles.note}>
            The equalizer runs in the installed Android app. It is not available in Expo Go or on the web.
          </Text>
        </View>
      ) : null}

      <Text style={styles.label}>Preset</Text>
      <View style={styles.chips}>
        {presets.map((name) => (
          <Focusable
            key={name}
            style={[styles.chip, p.eqPreset === name && styles.chipActive, !available && styles.disabled]}
            onPress={() => p.setEqPreset(name)}
            disabled={!available}
          >
            <Text style={[styles.chipText, p.eqPreset === name && styles.chipTextActive]}>{name}</Text>
          </Focusable>
        ))}
        {p.eqPreset === 'Custom' ? (
          <View style={[styles.chip, styles.chipActive]}>
            <Text style={styles.chipTextActive}>Custom</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.label}>Bands (dB)</Text>
      {EQ_BAND_LABELS.map((label, i) => {
        const v = p.eqBands[i] ?? 0;
        return (
          <View key={label} style={styles.bandRow}>
            <Text style={styles.bandLabel}>{label}</Text>
            <Focusable
              style={[styles.stepBtn, (!available || v <= EQ_MIN_DB) && styles.disabled]}
              onPress={() => p.setEqBand(i, Math.max(EQ_MIN_DB, v - 1))}
              disabled={!available}
              focusStyle={styles.stepFocus}
              hitSlop={6}
            >
              <Icon name="minus" size={18} color={colors.text} />
            </Focusable>
            <BandSlider value={v} onChange={(db) => p.setEqBand(i, db)} active={p.eqOn} disabled={!available} />
            <Focusable
              style={[styles.stepBtn, (!available || v >= EQ_MAX_DB) && styles.disabled]}
              onPress={() => p.setEqBand(i, Math.min(EQ_MAX_DB, v + 1))}
              disabled={!available}
              focusStyle={styles.stepFocus}
              hitSlop={6}
            >
              <Icon name="plus" size={18} color={colors.text} />
            </Focusable>
            <Text style={styles.bandValue}>{v > 0 ? `+${v}` : String(v)}</Text>
          </View>
        );
      })}
      <Text style={styles.hint}>
        Changes apply while the music plays. The equalizer works on every track the player plays.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14,
    borderWidth: 1, borderColor: colors.border
  },
  headRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  toggle: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border
  },
  toggleOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  toggleText: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  toggleTextOn: { color: '#fff' },
  noteRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginBottom: 10 },
  note: { color: colors.warning, fontSize: 12, flex: 1, lineHeight: 17 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  bandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  bandLabel: { color: colors.muted, fontSize: 12, width: 58 },
  bandValue: { color: colors.text, fontSize: 12, fontWeight: '700', width: 32, textAlign: 'right', fontVariant: ['tabular-nums'] },
  stepBtn: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border
  },
  stepFocus: { borderWidth: 2, borderColor: colors.accent },
  sliderHit: { flex: 1, height: 32, justifyContent: 'center' },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.surface3, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3 },
  centerMark: { position: 'absolute', left: '50%', top: -2, bottom: -2, width: 1, backgroundColor: colors.borderLight },
  thumb: { position: 'absolute', width: 16, height: 16, borderRadius: 8, top: 8 },
  hint: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 12 },
  disabled: { opacity: 0.45 }
});
