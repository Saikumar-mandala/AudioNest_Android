import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import Focusable from '../components/Focusable';
import EqualizerPanel from '../components/EqualizerPanel';
import { useTvFocused } from '../useTvFocus';
import { colors, radius } from '../theme';

export default function SettingsScreen({ navigation }) {
  const p = usePlayer();
  const insets = useSafeAreaInsets();
  const { user, isAdmin, logout } = useAuth();
  const tvFocused = useTvFocused();

  const Option = ({ label, value, onPress }) => (
    <Focusable style={styles.row} onPress={onPress} activeOpacity={0.8}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.valueWrap}>
        <Text style={styles.value}>{value}</Text>
        <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted} />
      </View>
    </Focusable>
  );

  const Chip = ({ label, active, onPress, preferredFocus }) => (
    <Focusable style={[styles.chip, active && styles.chipActive]} onPress={onPress} hasTVPreferredFocus={preferredFocus}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Focusable>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: 12 }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>Playback settings</Text>
      <Text style={styles.sub}>Tune how your music plays on this device.</Text>

      <Text style={styles.section}>Crossfade</Text>
      <View style={styles.card}>
        <View style={styles.chips}>
          {[0, 2, 4, 6, 8].map((v, idx) => (
            <Chip key={v} label={v === 0 ? 'Off' : `${v}s`} active={p.crossfade === v} onPress={() => p.setCrossfade(v)} preferredFocus={tvFocused && idx === 0} />
          ))}
        </View>
      </View>

      <Text style={styles.section}>Sleep timer</Text>
      <View style={styles.card}>
        <View style={styles.chips}>
          {[0, 15, 30, 60, 90].map((m) => (
            <Chip key={m} label={m === 0 ? 'Off' : `${m} min`} active={m === 0 ? !p.sleepEnd : false} onPress={() => p.setSleepTimer(m)} />
          ))}
        </View>
        <Text style={styles.note}>
          {p.sleepEnd ? `Playback will pause at ${new Date(p.sleepEnd).toLocaleTimeString()}.` : 'Pause playback automatically after a set time.'}
        </Text>
      </View>

      <Text style={styles.section}>Playback</Text>
      <View style={styles.card}>
        <Option label="Volume normalization" value={p.normalize ? 'On' : 'Off'} onPress={() => p.setNormalize(!p.normalize)} />
        <View style={styles.divider} />
        <Option label="Repeat" value={p.repeat} onPress={p.cycleRepeat} />
        <View style={styles.divider} />
        <Option label="Shuffle" value={p.shuffle ? 'On' : 'Off'} onPress={p.toggleShuffle} />
      </View>

      <Text style={styles.section}>Player screen controls</Text>
      <View style={styles.card}>
        <Option label="Show player controls" value={p.showControls ? 'On' : 'Off'} onPress={() => p.setShowControls(!p.showControls)} />
        <View style={styles.divider} />
        <Option label="Show equalizer panel" value={p.showEqualizer ? 'On' : 'Off'} onPress={() => p.setShowEqualizer(!p.showEqualizer)} />
        <View style={styles.divider} />
        <Option label="Bookmark button" value={p.visibleControls?.bookmark !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('bookmark')} />
        <View style={styles.divider} />
        <Option label="Shuffle & Repeat" value={p.visibleControls?.shuffleRepeat !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('shuffleRepeat')} />
        <View style={styles.divider} />
        <Option label="Skip ±10s buttons" value={p.visibleControls?.skip10 !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('skip10')} />
        <View style={styles.divider} />
        <Option label="Playback speed (1x)" value={p.visibleControls?.speed !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('speed')} />
        <View style={styles.divider} />
        <Option label="Equalizer shortcut" value={p.visibleControls?.equalizer !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('equalizer')} />
        <View style={styles.divider} />
        <Option label="Offline download" value={p.visibleControls?.download !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('download')} />
        <View style={styles.divider} />
        <Option label="Video fullscreen" value={p.visibleControls?.fullscreen !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('fullscreen')} />
        <View style={styles.divider} />
        <Option label="Video Picture-in-Picture" value={p.visibleControls?.pip !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('pip')} />
        <View style={styles.divider} />
        <Option label="Up next preview" value={p.visibleControls?.nextUp !== false ? 'On' : 'Off'} onPress={() => p.toggleControl('nextUp')} />
      </View>

      {p.showEqualizer ? (
        <>
          <Text style={styles.section}>Equalizer</Text>
          <EqualizerPanel />
        </>
      ) : null}

      <Text style={styles.section}>Account</Text>
      <View style={styles.card}>
        {user ? (
          <>
            <View style={styles.accountRow}>
              <MaterialCommunityIcons name="account-circle-outline" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.accountEmail} numberOfLines={1}>{user.email}</Text>
                <Text style={styles.accountRole}>{isAdmin ? 'Admin' : 'User'}</Text>
              </View>
            </View>
            <View style={styles.divider} />
            <Option label="Sign out" value="" onPress={logout} />
          </>
        ) : (
          <>
            <Text style={styles.accountGuest}>You are browsing as a guest. Sign in to upload or edit media.</Text>
            <View style={styles.accountBtns}>
              <Chip label="Sign in" active onPress={() => navigation.navigate('Login')} />
              <Chip label="Create account" active={false} onPress={() => navigation.navigate('Register')} />
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
  h1: { color: colors.text, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: 8 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 22, marginBottom: 10 },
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
  chipTextActive: { color: '#fff' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 10 },
  accountEmail: { color: colors.text, fontSize: 15, fontWeight: '600' },
  accountRole: { color: colors.muted, fontSize: 12, marginTop: 2 },
  accountGuest: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  accountBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }
});
