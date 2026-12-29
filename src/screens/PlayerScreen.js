import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, FlatList, Image,
  BackHandler, Modal, Pressable, ActivityIndicator, useWindowDimensions
} from 'react-native';
import { VideoView } from 'expo-video';
import { MaterialCommunityIcons as Icon, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlayer, formatTime } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { colors, radius, cardShadow } from '../theme';

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

function SeekBar({ value, max, onChange, activeColor = colors.accent, style }) {
  const [width, setWidth] = useState(0);
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const seekAt = (x) => {
    if (width > 0 && max > 0) onChange((Math.max(0, Math.min(width, x)) / width) * max);
  };
  const thumbLeft = Math.max(0, Math.min(width - 14, width * ratio - 7));
  return (
    <View
      style={[styles.sliderHit, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => seekAt(e.nativeEvent.locationX)}
      onResponderMove={(e) => seekAt(e.nativeEvent.locationX)}
    >
      <View style={styles.sliderTrack}>
        <View style={[styles.sliderFill, { width: `${ratio * 100}%`, backgroundColor: activeColor }]} />
      </View>
      {width > 0 ? (
        <View pointerEvents="none" style={[styles.sliderThumb, { left: thumbLeft, backgroundColor: activeColor }]} />
      ) : null}
    </View>
  );
}

export default function PlayerScreen({ navigation }) {
  const p = usePlayer();
  const { isAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const current = p.current;
  const [showQueue, setShowQueue] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [activeSub, setActiveSub] = useState(null);

  // Hardware back: go back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigation?.canGoBack?.()) { navigation.goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [navigation]);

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
      <View style={[styles.emptyWrap, { paddingTop: insets.top }]}>
        <TouchableOpacity style={styles.topBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.emptyBody}>
          <Icon name="music-note-off-outline" size={56} color={colors.muted} />
          <Text style={styles.emptyText}>Nothing playing.</Text>
        </View>
      </View>
    );
  }

  const isVideo = current.kind === 'video';
  const poster = current.posterSrc || current.posterUrl;
  const imageUri = poster || p.player?.source;
  const artSize = Math.min(width - 72, 340);

  return (
    <View style={styles.container}>
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.topBtn} onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>NOW PLAYING</Text>
        <TouchableOpacity style={styles.topBtn} onPress={() => setShowOptions(true)} hitSlop={10}>
          <Ionicons name="ellipsis-horizontal" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Artwork / video */}
        <View style={styles.artWrap}>
          {isVideo ? (
            <View style={styles.videoBox}>
              <VideoView player={p.player} style={styles.video} contentFit="contain" nativeControls={false} />
            </View>
          ) : (
            <View style={[styles.cover, { width: artSize, height: artSize }]}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.coverImg} resizeMode="cover" />
              ) : (
                <Icon name="music-note" size={80} color={colors.muted} />
              )}
            </View>
          )}
        </View>

        {/* Track info */}
        <View style={styles.metaRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>{current.title}</Text>
            <Text style={styles.artist} numberOfLines={1}>
              {current.singer || current.album || 'Unknown artist'}
            </Text>
            {(current.album || current.year || current.languageCategory) ? (
              <Text style={styles.sub} numberOfLines={1}>
                {[current.album, current.year, current.languageCategory].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
            {current.rating ? (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={13} color={colors.warning} />
                <Text style={styles.ratingText}>{current.rating}/5</Text>
              </View>
            ) : null}
          </View>
          {isAdmin ? (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('EditMedia', { id: current._id, item: current })}
              hitSlop={8}
            >
              <Icon name="pencil-outline" size={18} color={colors.accent} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Progress */}
        <View style={styles.progressWrap}>
          <SeekBar value={p.currentTime} max={p.duration} onChange={p.seekTo} />
          <View style={styles.timeRow}>
            <Text style={styles.time}>{formatTime(p.currentTime)}</Text>
            <Text style={styles.time}>{formatTime(p.duration)}</Text>
          </View>
        </View>

        {/* Primary controls */}
        <View style={styles.controls}>
          <TouchableOpacity onPress={p.toggleShuffle} style={[styles.sideBtn, p.shuffle && styles.sideBtnActive]}>
            <Icon name="shuffle" size={22} color={p.shuffle ? colors.accent : colors.textDim} />
          </TouchableOpacity>
          <TouchableOpacity onPress={p.prev} style={styles.skipBtn}>
            <Icon name="skip-previous" size={36} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={p.togglePlay} style={styles.playBtn}>
            <Icon name={p.playing ? 'pause' : 'play'} size={38} color="#fff" style={{ marginLeft: p.playing ? 0 : 3 }} />
          </TouchableOpacity>
          <TouchableOpacity onPress={p.next} style={styles.skipBtn}>
            <Icon name="skip-next" size={36} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={p.cycleRepeat} style={[styles.sideBtn, p.repeat !== 'off' && styles.sideBtnActive]}>
            <Icon name={p.repeat === 'one' ? 'repeat-once' : 'repeat'} size={22} color={p.repeat !== 'off' ? colors.accent : colors.textDim} />
          </TouchableOpacity>
        </View>

        {/* Quick actions */}
        <View style={styles.pillRow}>
          <TouchableOpacity style={styles.pill} onPress={() => p.skip(-10)}>
            <Icon name="rewind-10" size={20} color={colors.text} />
            <Text style={styles.pillText}>10s</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pill} onPress={() => setShowOptions(true)}>
            <Icon name="speedometer" size={18} color={colors.text} />
            <Text style={styles.pillText}>{p.rate}x</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pill} onPress={() => p.skip(10)}>
            <Icon name="fast-forward-10" size={20} color={colors.text} />
            <Text style={styles.pillText}>10s</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pill} onPress={() => setShowQueue(true)}>
            <Icon name="playlist-music" size={20} color={colors.text} />
            <Text style={styles.pillText}>Queue</Text>
            <View style={styles.pillBadge}><Text style={styles.pillBadgeText}>{p.queue.length}</Text></View>
          </TouchableOpacity>
        </View>

        {p.buffering ? (
          <View style={styles.bufferingRow}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.bufferingText}>Buffering...</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Options sheet */}
      <Modal visible={showOptions} transparent animationType="slide" onRequestClose={() => setShowOptions(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowOptions(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Playback options</Text>
              <TouchableOpacity onPress={() => setShowOptions(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.optLabel}>Speed</Text>
              <View style={styles.chips}>
                {RATES.map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => p.setRate(r)}
                    style={[styles.optChip, p.rate === r && styles.optChipActive]}
                  >
                    <Text style={[styles.optChipText, p.rate === r && styles.optChipTextActive]}>{r}x</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.optLabel}>Volume · {Math.round(p.volume * 100)}%</Text>
              <View style={styles.volumeRow}>
                <TouchableOpacity style={styles.volBtn} onPress={() => p.changeVolume(Math.max(0, p.volume - 0.1))}>
                  <Icon name="volume-minus" size={20} color={colors.text} />
                </TouchableOpacity>
                <SeekBar
                  style={{ flex: 1 }}
                  value={p.muted ? 0 : p.volume}
                  max={1}
                  onChange={p.changeVolume}
                />
                <TouchableOpacity style={styles.volBtn} onPress={() => p.changeVolume(Math.min(1, p.volume + 0.1))}>
                  <Icon name="volume-plus" size={20} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.volBtn, p.muted && styles.optChipActive]} onPress={p.toggleMute}>
                  <Icon name={p.muted ? 'volume-off' : 'volume-high'} size={20} color={p.muted ? colors.accent : colors.text} />
                </TouchableOpacity>
              </View>

              <Text style={styles.optLabel}>Captions</Text>
              <View style={styles.chips}>
                <TouchableOpacity
                  onPress={() => { try { p.player.subtitleTrack = null; } catch {} setActiveSub(null); }}
                  style={[styles.optChip, activeSub === null && styles.optChipActive]}
                >
                  <Text style={[styles.optChipText, activeSub === null && styles.optChipTextActive]}>Off</Text>
                </TouchableOpacity>
                {tracks.map((t, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => { try { p.player.subtitleTrack = t; } catch {} setActiveSub(i); }}
                    style={[styles.optChip, activeSub === i && styles.optChipActive]}
                  >
                    <Text style={[styles.optChipText, activeSub === i && styles.optChipTextActive]}>
                      {t.language || t.label || t.name || `Track ${i + 1}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.stopBtn}
                onPress={() => { setShowOptions(false); p.stop(); navigation.goBack(); }}
              >
                <Icon name="stop-circle-outline" size={20} color={colors.danger} />
                <Text style={styles.stopText}>Stop playback</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Queue sheet */}
      <Modal visible={showQueue} transparent animationType="slide" onRequestClose={() => setShowQueue(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowQueue(false)} />
          <View style={[styles.sheet, styles.queueSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Up next</Text>
              <Text style={styles.sheetCount}>{p.queue.length} tracks</Text>
              <TouchableOpacity onPress={() => setShowQueue(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={p.queue}
              keyExtractor={(m, i) => String(m._id) + i}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={<Text style={styles.queueEmpty}>Queue is empty.</Text>}
              renderItem={({ item, index }) => {
                const active = index === p.index;
                const thumb = item.posterSrc || item.posterUrl;
                return (
                  <TouchableOpacity
                    style={[styles.qItem, active && styles.qItemActive]}
                    onPress={() => { p.playItem(item, p.queue); setShowQueue(false); }}
                    activeOpacity={0.8}
                  >
                    {thumb ? (
                      <Image source={{ uri: thumb }} style={styles.qThumb} />
                    ) : (
                      <View style={[styles.qThumb, styles.qThumbFallback]}>
                        <Icon name={item.kind === 'video' ? 'movie-open-outline' : 'music-note'} size={18} color={colors.muted} />
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.qText, active && styles.qTextActive]} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.qSub} numberOfLines={1}>{[item.singer, item.album].filter(Boolean).join(' · ') || 'Unknown artist'}</Text>
                    </View>
                    {active ? <Icon name="volume-high" size={18} color={colors.accent} /> : null}
                    <TouchableOpacity onPress={() => p.removeFromQueue(index)} style={styles.qRemove} hitSlop={8}>
                      <Ionicons name="close" size={18} color={colors.muted} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 6 },
  topBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: colors.textDim, fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  content: { paddingHorizontal: 24, paddingTop: 10 },

  artWrap: { alignItems: 'center' },
  cover: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...cardShadow
  },
  coverImg: { width: '100%', height: '100%' },
  videoBox: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  video: { width: '100%', height: '100%' },

  metaRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 28 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  artist: { color: colors.textDim, fontSize: 15, fontWeight: '600', marginTop: 6 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 3 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  ratingText: { color: colors.warning, fontSize: 12, fontWeight: '600' },
  editBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginLeft: 12, marginTop: 2 },

  progressWrap: { marginTop: 24 },
  sliderHit: { height: 28, justifyContent: 'center' },
  sliderTrack: { height: 5, borderRadius: 3, backgroundColor: colors.surface3, overflow: 'hidden' },
  sliderFill: { height: '100%', borderRadius: 3 },
  sliderThumb: { position: 'absolute', width: 14, height: 14, borderRadius: 7, top: 7 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  time: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },

  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, paddingHorizontal: 4 },
  sideBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sideBtnActive: { backgroundColor: colors.accentSoft },
  skipBtn: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  playBtn: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.accent, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10
  },

  pillRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10, marginTop: 26 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9
  },
  pillText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  pillBadge: { backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  pillBadgeText: { color: colors.accent, fontSize: 11, fontWeight: '700' },

  bufferingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 },
  bufferingText: { color: colors.muted, fontSize: 13 },

  emptyWrap: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 12 },
  emptyBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { color: colors.muted, fontSize: 15 },

  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10, maxHeight: '82%'
  },
  queueSheet: { maxHeight: '72%' },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderLight, marginBottom: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  sheetTitle: { color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 },
  sheetCount: { color: colors.muted, fontSize: 12, marginRight: 12 },
  optLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 18, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  optChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  optChipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  optChipTextActive: { color: '#fff' },
  volumeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  volBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stopBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 24, paddingVertical: 13, borderRadius: radius.md,
    backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: 'rgba(248,113,113,0.3)'
  },
  stopText: { color: colors.danger, fontSize: 14, fontWeight: '700' },

  qItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 8, borderRadius: radius.sm, marginTop: 4 },
  qItemActive: { backgroundColor: colors.accentSoft },
  qThumb: { width: 42, height: 42, borderRadius: 8, backgroundColor: colors.surface2 },
  qThumbFallback: { alignItems: 'center', justifyContent: 'center' },
  qText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  qTextActive: { color: colors.accent },
  qSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  qRemove: { paddingLeft: 10 },
  queueEmpty: { color: colors.muted, textAlign: 'center', paddingVertical: 24 }
});
