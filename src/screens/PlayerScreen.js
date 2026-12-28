import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Slider } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { usePlayer } from '../context/PlayerContext';

export default function PlayerScreen() {
  const p = usePlayer();
  const current = p.current;

  if (!current) {
    return (
      <View style={styles.container}>
        <Text style={styles.muted}>Nothing playing.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.stage}>
        <VideoView
          player={p.player}
          style={styles.video}
          contentFit="contain"
          nativeControls={false}
        />
      </View>
      <View style={styles.meta}>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.sub}>{[current.singer, current.album].filter(Boolean).join(' • ')}</Text>
      </View>

      <View style={styles.progressRow}>
        <Text style={styles.time}>{formatTime(p.currentTime)}</Text>
        <View style={styles.barWrap}>
          {/* simple progress bar */}
          <View style={styles.barBg}>
            <View style={[styles.barFg, { width: `${p.duration ? (p.currentTime / p.duration) * 100 : 0}%` }]} />
          </View>
        </View>
        <Text style={styles.time}>{formatTime(p.duration)}</Text>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity onPress={p.prev} style={styles.btn}><Text style={styles.btnText}>⏮</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => p.skip(-10)} style={styles.btn}><Text style={styles.btnText}>⏪</Text></TouchableOpacity>
        <TouchableOpacity onPress={p.togglePlay} style={[styles.btn, styles.playBtn]}>
          <Text style={styles.playText}>{p.playing ? '⏸' : '▶'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => p.skip(10)} style={styles.btn}><Text style={styles.btnText}>⏩</Text></TouchableOpacity>
        <TouchableOpacity onPress={p.next} style={styles.btn}><Text style={styles.btnText}>⏭</Text></TouchableOpacity>
      </View>

      <View style={styles.secondary}>
        <TouchableOpacity onPress={() => p.setVolume(Math.max(0, (p.player?.volume ?? 1) - 0.1))} style={styles.secBtn}>
          <Text style={styles.secText}>Vol -</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => p.setVolume(Math.min(1, (p.player?.volume ?? 1) + 0.1))} style={styles.secBtn}>
          <Text style={styles.secText}>Vol +</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={p.stop} style={styles.secBtn}>
          <Text style={styles.secText}>Stop</Text>
        </TouchableOpacity>
      </View>

      {p.buffering && <Text style={styles.muted}>Buffering...</Text>}
    </View>
  );
}

// utils formatTime
const formatTime = (s = 0) => {
  if (!isFinite(s) || s <= 0) return '0:00';
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60).toString().padStart(2, '0');
  return h > 0 ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10', padding: 16 },
  stage: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: 12, overflow: 'hidden' },
  video: { width: '100%', height: '100%' },
  meta: { marginTop: 16 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  sub: { color: '#9ca3af', marginTop: 4 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 8 },
  time: { color: '#9ca3af', fontSize: 12, width: 40 },
  barWrap: { flex: 1 },
  barBg: { height: 4, backgroundColor: '#2a2b31', borderRadius: 2 },
  barFg: { height: 4, backgroundColor: '#7c3aed', borderRadius: 2 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 20 },
  btn: { padding: 10 },
  btnText: { color: '#fff', fontSize: 22 },
  playBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#7c3aed', alignItems: 'center', justifyContent: 'center' },
  playText: { color: '#fff', fontSize: 26 },
  secondary: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 16 },
  secBtn: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#1a1b20', borderRadius: 8, borderWidth: 1, borderColor: '#2a2b31' },
  secText: { color: '#fff', fontSize: 12 },
  muted: { color: '#9ca3af', textAlign: 'center', marginTop: 12 }
});
