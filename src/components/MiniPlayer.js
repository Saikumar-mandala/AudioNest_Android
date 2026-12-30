import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import Focusable from './Focusable';
import { usePlayer } from '../context/PlayerContext';
import { navigationRef } from '../navigationRef';
import { POSTER_URL } from '../config';
import { colors, radius } from '../theme';

export default function MiniPlayer() {
  const p = usePlayer();
  const insets = useSafeAreaInsets();
  const [routeName, setRouteName] = useState(() => navigationRef.current?.getCurrentRoute()?.name || null);
  useEffect(() => {
    const unsub = navigationRef.current?.addListener('state', () => {
      setRouteName(navigationRef.current?.getCurrentRoute()?.name || null);
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, []);
  if (!p.current || routeName === 'Player') return null;
  const c = p.current;
  // The bottom tab bar shows on main sections and handles the bottom inset.
  const hasTabBar = ['Home', 'Library', 'Settings'].includes(routeName);
  const poster = POSTER_URL(c);
  const ratio = p.duration > 0 ? Math.min(1, Math.max(0, p.currentTime / p.duration)) : 0;
  return (
    <View style={[styles.wrap, { marginBottom: hasTabBar ? 6 : Math.max(insets.bottom, 8) }]}>
      <View style={styles.bar}>
        <View style={[styles.progress, { width: `${ratio * 100}%` }]} />
        <Focusable style={styles.main} onPress={() => navigationRef.current?.navigate('Player')}>
          {poster ? (
            <Image source={{ uri: poster }} style={styles.img} />
          ) : (
            <View style={[styles.img, styles.imgFallback]}>
              <Icon name="music-note" size={20} color={colors.muted} />
            </View>
          )}
          <View style={styles.meta}>
            <Text style={styles.title} numberOfLines={1}>{c.title}</Text>
            <Text style={[styles.sub, p.errorMsg && styles.err]} numberOfLines={1}>{p.errorMsg || [c.singer, c.album].filter(Boolean).join(' · ') || 'Now playing'}</Text>
          </View>
        </Focusable>
        <Focusable onPress={p.prev} style={styles.ctrl} hitSlop={6}>
          <Icon name="skip-previous" size={24} color={colors.textDim} />
        </Focusable>
        <Focusable onPress={p.togglePlay} style={styles.playBtn} hitSlop={6}>
          <Icon name={p.playing ? 'pause' : 'play'} size={20} color="#fff" style={{ marginLeft: p.playing ? 0 : 2 }} />
        </Focusable>
        <Focusable onPress={p.next} style={[styles.ctrl, { marginRight: 4 }]} hitSlop={6}>
          <Icon name="skip-next" size={24} color={colors.textDim} />
        </Focusable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 10, paddingTop: 2, backgroundColor: colors.bg, alignItems: 'center' },
  bar: {
    flexDirection: 'row', alignItems: 'center',
    width: '100%', maxWidth: 960,
    backgroundColor: colors.surface2,
    borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border,
    paddingLeft: 8, paddingRight: 6, paddingVertical: 7,
    overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8
  },
  progress: { position: 'absolute', left: 0, top: 0, height: 3, backgroundColor: colors.accent, borderRadius: 2 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  img: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.surface3 },
  imgFallback: { alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, marginLeft: 10, marginRight: 6 },
  title: { color: colors.text, fontSize: 14, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  err: { color: colors.danger },
  ctrl: { padding: 6 },
  playBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginHorizontal: 2 }
});
