import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, FlatList, Image, BackHandler, Platform } from 'react-native';
import { VideoView } from 'expo-video';
import { usePlayer } from '../context/PlayerContext';
import { TVEventHandler } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { formatTime } from '../context/PlayerContext';

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function PlayerScreen({ navigation }) {
  const p = usePlayer();
  const { isAdmin } = useAuth();
  const current = p.current;
  const [showQueue, setShowQueue] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [trackOpen, setTrackOpen] = useState(false);

  // Hardware back: stop and go back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigation?.canGoBack?.()) { navigation.goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [navigation]);

  // TV remote control handling
  useEffect(() => {
    let handler;
    try {
      handler = new TVEventHandler();
      handler.enable(null, (cmp, evt) => {
        if (!evt) return;
        switch (evt.eventType) {
          case 'playPause':
          case 'select':
            p.togglePlay(); break;
          case 'left':
            p.skip(-10); break;
          case 'right':
            p.skip(10); break;
          case 'up':
            p.changeVolume(Math.min(1, p.volume + 0.1)); break;
          case 'down':
            p.changeVolume(Math.max(0, p.volume - 0.1)); break;
          case 'menu':
            navigation?.goBack?.(); break;
          default: break;
        }
      });
    } catch {}
    return () => { try { handler?.disable(); } catch {} };
  }, [p, navigation]);

  useEffect(() => {
    const update = () => {
      try { setTracks(p.player?.availableSubtitleTracks || []); } catch { setTracks([]); }
    };
    update();
    const sub = p.player?.addListener?.('availableSubtitleTracksChange', update);
    return () => { try { sub?.remove(); } catch {} };
  }, [p.player, current?._id]);

  if (!current) {
    return (
      <View style={styles.container}>
        <Text style={styles.muted}>Nothing playing.</Text>
      </View>
    );
  }

  const poster = current.posterSrc || current.posterUrl;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 20 }}>
      <View style={styles.stage}>
        {current.kind === 'image' ? (
          <Image source={{ uri: current.posterSrc || current.posterUrl || p.player?.source }} style={styles.video} resizeMode="contain" />
        ) : (
          <VideoView player={p.player} style={styles.video} contentFit="contain" nativeControls={false} />
        )}
      </View>

      <View style={styles.meta}>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.sub}>{[current.singer, current.album, current.languageCategory].filter(Boolean).join(' • ')}</Text>
        {current.rating ? <Text style={styles.sub}>Rating: {current.rating}/5</Text> : null}
        {isAdmin && (
          <TouchableOpacity onPress={() => navigation.navigate('EditMedia', { id: current._id, item: current })} style={styles.editLink}>
            <Text style={styles.editLinkText}>Edit this item</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.progressRow}>
        <Text style={styles.time}>{formatTime(p.currentTime)}</Text>
        <View style={styles.barWrap}>
          <View style={styles.barBg}>
            <TouchableOpacity
              style={[styles.barFg, { width: `${p.duration ? (p.currentTime / p.duration) * 100 : 0}%` }]}
            />
          </View>
        </View>
        <Text style={styles.time}>{formatTime(p.duration)}</Text>
      </View>

      {/* seek slider via tappable bar */}
      <View style={styles.seekRow}>
        <TouchableOpacity style={styles.seekBtn} onPress={() => p.skip(-10)}><Text style={styles.seekText}>-10s</Text></TouchableOpacity>
        <TouchableOpacity style={styles.seekBtn} onPress={() => p.skip(10)}><Text style={styles.seekText}>+10s</Text></TouchableOpacity>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity onPress={p.toggleShuffle} style={[styles.btn, p.shuffle && styles.btnActive]}><Text style={styles.btnText}>🔀</Text></TouchableOpacity>
        <TouchableOpacity onPress={p.prev} style={styles.btn}><Text style={styles.btnText}>⏮</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => p.skip(-5)} style={styles.btn}><Text style={styles.btnText}>⏪</Text></TouchableOpacity>
        <TouchableOpacity onPress={p.togglePlay} style={[styles.btn, styles.playBtn]} hasTVPreferredFocus focusable>
          <Text style={styles.playText}>{p.playing ? '⏸' : '▶'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => p.skip(5)} style={styles.btn}><Text style={styles.btnText}>⏩</Text></TouchableOpacity>
        <TouchableOpacity onPress={p.next} style={styles.btn}><Text style={styles.btnText}>⏭</Text></TouchableOpacity>
        <TouchableOpacity onPress={p.cycleRepeat} style={[styles.btn, p.repeat !== 'off' && styles.btnActive]}>
          <Text style={styles.btnText}>{p.repeat === 'one' ? '🔂' : '🔁'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.secondary}>
        <TouchableOpacity onPress={p.toggleMute} style={styles.secBtn}>
          <Text style={styles.secText}>{p.muted ? 'Unmute' : 'Mute'}</Text>
        </TouchableOpacity>
        {RATES.map((r) => (
          <TouchableOpacity key={r} onPress={() => p.setRate(r)} style={[styles.secBtn, p.rate === r && styles.secBtnActive]}>
            <Text style={[styles.secText, p.rate === r && styles.secTextActive]}>{r}x</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.secondary}>
        <TouchableOpacity onPress={() => p.changeVolume(Math.max(0, p.volume - 0.1))} style={styles.secBtn}>
          <Text style={styles.secText}>Vol -</Text>
        </TouchableOpacity>
        <Text style={styles.volText}>{Math.round(p.volume * 100)}%</Text>
        <TouchableOpacity onPress={() => p.changeVolume(Math.min(1, p.volume + 0.1))} style={styles.secBtn}>
          <Text style={styles.secText}>Vol +</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={p.stop} style={styles.secBtn}>
          <Text style={styles.secText}>Stop</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setShowQueue((v) => !v)} style={styles.secBtn}>
          <Text style={styles.secText}>Queue ({p.queue.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.secondary}>
        <TouchableOpacity onPress={() => { try { p.player.subtitleTrack = null; } catch {} }} style={styles.secBtn}>
          <Text style={styles.secText}>CC Off</Text>
        </TouchableOpacity>
        {tracks.map((t, i) => (
          <TouchableOpacity key={i} onPress={() => { try { p.player.subtitleTrack = t; } catch {} }} style={styles.secBtn}>
            <Text style={styles.secText}>{t.language || t.label || t.name || `Track ${i + 1}`}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {p.buffering && <Text style={styles.muted}>Buffering...</Text>}

      {showQueue && (
        <View style={styles.queueBox}>
          <Text style={styles.queueTitle}>Queue</Text>
          <FlatList
            data={p.queue}
            keyExtractor={(m, i) => String(m._id) + i}
            renderItem={({ item, index }) => (
              <View style={[styles.qItem, index === p.index && styles.qItemActive]}>
                <Text style={styles.qText} numberOfLines={1}>{item.title}</Text>
                <TouchableOpacity onPress={() => p.removeFromQueue(index)} style={styles.qRemove}>
                  <Text style={styles.qRemoveText}>✕</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0c0d10' },
  stage: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  video: { width: '100%', height: '100%' },
  meta: { padding: 16 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  sub: { color: '#9ca3af', marginTop: 4 },
  progressRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 },
  time: { color: '#9ca3af', fontSize: 12, width: 40 },
  barWrap: { flex: 1 },
  barBg: { height: 6, backgroundColor: '#2a2b31', borderRadius: 3 },
  barFg: { height: 6, backgroundColor: '#7c3aed', borderRadius: 3 },
  seekRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 8 },
  seekBtn: { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: '#1a1b20', borderRadius: 8, borderWidth: 1, borderColor: '#2a2b31' },
  seekText: { color: '#fff', fontSize: 12 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 16, flexWrap: 'wrap' },
  btn: { padding: 8 },
  btnActive: { backgroundColor: '#7c3aed33', borderRadius: 8 },
  btnText: { color: '#fff', fontSize: 20 },
  playBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#7c3aed', alignItems: 'center', justifyContent: 'center' },
  playText: { color: '#fff', fontSize: 24 },
  secondary: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap', paddingHorizontal: 12 },
  secBtn: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#1a1b20', borderRadius: 8, borderWidth: 1, borderColor: '#2a2b31' },
  secBtnActive: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  secText: { color: '#fff', fontSize: 12 },
  secTextActive: { fontWeight: '600' },
  volText: { color: '#9ca3af', fontSize: 12 },
  muted: { color: '#9ca3af', textAlign: 'center', marginTop: 12 },
  editLink: { marginTop: 8 },
  editLinkText: { color: '#7c3aed', fontSize: 13 },
  queueBox: { margin: 16, backgroundColor: '#1a1b20', borderRadius: 12, padding: 12, maxHeight: 300 },
  queueTitle: { color: '#fff', fontWeight: '700', marginBottom: 8 },
  qItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#2a2b31' },
  qItemActive: { backgroundColor: '#7c3aed22' },
  qText: { color: '#fff', flex: 1, fontSize: 13 },
  qRemove: { padding: 4 },
  qRemoveText: { color: '#9ca3af' }
});
