import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, FlatList, Image,
  BackHandler, Modal, Pressable, ActivityIndicator
} from 'react-native';
import { VideoView } from 'expo-video';
import { MaterialCommunityIcons as Icon, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePlayer, formatTime } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import Focusable from '../components/Focusable';
import { POSTER_URL, CAPTIONS_URL } from '../config';
import { getToken } from '../authStorage';
import { videoViewRef } from '../videoViewRef';
import { parseVtt, cueAt } from '../utils/vtt';
import { useLayout } from '../useLayout';
import { colors, radius, cardShadow } from '../theme';

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const BOOKMARKS_KEY = 'an:bookmarks';

function SeekBar({ value, max, onChange, activeColor = colors.accent, style, seekOnRelease = false }) {
  const [width, setWidth] = useState(0);
  const [dragValue, setDragValue] = useState(null);
  const dragRef = useRef(null);
  const shown = dragValue != null ? dragValue : value;
  const ratio = max > 0 ? Math.min(1, Math.max(0, shown / max)) : 0;
  const valueAt = (x) => (width > 0 && max > 0 ? (Math.max(0, Math.min(width, x)) / width) * max : null);
  const onDrag = (x) => {
    const v = valueAt(x);
    if (v == null) return;
    if (seekOnRelease) { dragRef.current = v; setDragValue(v); }
    else onChange(v);
  };
  const onRelease = () => {
    if (!seekOnRelease) return;
    const v = dragRef.current;
    dragRef.current = null;
    setDragValue(null);
    if (v != null) onChange(v);
  };
  const thumbLeft = Math.max(0, Math.min(width - 14, width * ratio - 7));
  return (
    <View
      style={[styles.sliderHit, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => onDrag(e.nativeEvent.locationX)}
      onResponderMove={(e) => onDrag(e.nativeEvent.locationX)}
      onResponderRelease={onRelease}
      onResponderTerminate={onRelease}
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
  const { width, height, isWide } = useLayout();
  const current = p.current;
  const [showQueue, setShowQueue] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [activeSub, setActiveSub] = useState(null);
  const [cues, setCues] = useState([]);
  // External .vtt subtitles from the backend. expo-video cannot add an outside
  // subtitle file, so the app draws the active caption over the video.
  const captionsUrl = CAPTIONS_URL(current);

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
    return () => { try { sub?.remove(); } catch {} }
  }, [p.player, current?._id]);

  // Load and parse the external .vtt file for the current video.
  useEffect(() => {
    let cancelled = false;
    setBookmarked(false);
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
        const saved = raw ? JSON.parse(raw) : [];
        if (!cancelled && Array.isArray(saved) && current?._id && saved.includes(current._id)) setBookmarked(true);
      } catch {}
    })();
    setCues([]);
    if (!captionsUrl) return;
    (async () => {
      try {
        let token = null;
        try { token = await getToken(); } catch {}
        const res = await fetch(captionsUrl, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        if (!res.ok) return;
        const text = await res.text();
        if (!cancelled) setCues(parseVtt(text));
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [captionsUrl, current?._id]);

  if (!current) {
    return (
      <View style={[styles.emptyWrap, { paddingTop: insets.top }]}>
        <Focusable style={styles.topBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Focusable>
        <View style={styles.emptyBody}>
          <Icon name="music-note-off-outline" size={48} color={colors.muted} />
          <Text style={styles.emptyText}>Nothing playing.</Text>
        </View>
      </View>
    );
  }

  const isVideo = current.kind === 'video';
  const poster = POSTER_URL(current);
  const imageUri = poster || p.player?.source;
  const activeCue = p.captionsOn ? cueAt(cues, p.currentTime) : null;
  const nextTrack = (() => {
    const q = p.queue;
    const i = p.index;
    if (!Array.isArray(q) || q.length === 0) return null;
    if (i + 1 < q.length) return q[i + 1];
    if (p.repeat === 'all') return q[0];
    return null;
  })();
  const toggleBookmark = async () => {
    try {
      const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
      const saved = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(saved) ? saved : [];
      const next = bookmarked ? arr.filter((id) => id !== current._id) : [...arr, current._id];
      await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      setBookmarked(!bookmarked);
    } catch {}
  };
  // Video box, with the external caption line on top of it when captions are on.
  const videoBox = (
    <View style={styles.videoBox}>
      <VideoView ref={(r) => { videoViewRef.current = r; }} player={p.player} style={styles.video} contentFit="contain" nativeControls={false} />
      {activeCue ? (
        <View pointerEvents="none" style={styles.captionBox}>
          <Text style={styles.captionText}>{activeCue.text}</Text>
        </View>
      ) : null}
    </View>
  );
  // On wide screens (TV, tablet landscape) the cover sits next to the controls.
  const artSize = isWide
    ? Math.max(200, Math.min(width * 0.34, height - 180, 430))
    : Math.min(width - 72, 340);

  const info = (
    <View style={isWide ? styles.wideInfo : null}>
      {/* Track info */}
      <View style={[styles.metaRow, isWide && styles.metaRowWide]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isWide && styles.titleWide]} numberOfLines={2}>{current.title}</Text>
          <Text style={styles.artist} numberOfLines={1}>
            {current.singer || current.album || 'Unknown artist'}
          </Text>
          {(current.hero || current.heroine || current.musicDirector || current.album || current.year || current.languageCategory) ? (
            <Text style={styles.sub} numberOfLines={1}>
              {[current.hero && `Hero: ${current.hero}`, current.heroine && `Heroine: ${current.heroine}`, current.musicDirector, current.album, current.year, current.languageCategory].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          {current.rating ? (
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={13} color={colors.warning} />
              <Text style={styles.ratingText}>{current.rating}/5</Text>
            </View>
          ) : null}
          {nextTrack ? (
            <Text style={styles.nextUp} numberOfLines={1}>Up next: {nextTrack.title}</Text>
          ) : null}
        </View>
        {isAdmin ? (
          <Focusable
            style={styles.editBtn}
            onPress={() => navigation.navigate('EditMedia', { id: current._id, item: current })}
            hitSlop={8}
          >
            <Icon name="pencil-outline" size={18} color={colors.accent} />
          </Focusable>
        ) : null}
      </View>

      {/* Progress */}
      <View style={styles.progressWrap}>
        <SeekBar value={p.currentTime} max={p.duration} onChange={p.seekTo} seekOnRelease />
        <View style={styles.timeRow}>
          <Text style={styles.time}>{formatTime(p.currentTime)}</Text>
          <Text style={styles.time}>{formatTime(p.duration)}</Text>
        </View>
      </View>

      {/* Primary controls */}
      <View style={[styles.controls, isWide && styles.controlsWide]}>
        <Focusable onPress={p.toggleShuffle} style={[styles.sideBtn, p.shuffle && styles.sideBtnActive]}>
          <Icon name="shuffle" size={22} color={p.shuffle ? colors.accent : colors.textDim} />
        </Focusable>
        <Focusable onPress={p.prev} style={styles.skipBtn}>
          <Icon name="skip-previous" size={36} color={colors.text} />
        </Focusable>
        <Focusable onPress={p.togglePlay} style={styles.playBtn} hasTVPreferredFocus>
          <Icon name={p.playing ? 'pause' : 'play'} size={38} color="#fff" style={{ marginLeft: p.playing ? 0 : 3 }} />
        </Focusable>
        <Focusable onPress={p.next} style={styles.skipBtn}>
          <Icon name="skip-next" size={36} color={colors.text} />
        </Focusable>
        <Focusable onPress={p.cycleRepeat} style={[styles.sideBtn, p.repeat !== 'off' && styles.sideBtnActive]}>
          <Icon name={p.repeat === 'one' ? 'repeat-once' : 'repeat'} size={22} color={p.repeat !== 'off' ? colors.accent : colors.textDim} />
        </Focusable>
      </View>

      {/* Quick actions */}
      <View style={styles.pillRow}>
        <Focusable style={styles.pill} onPress={() => p.skip(-10)}>
          <Icon name="rewind-10" size={20} color={colors.text} />
          <Text style={styles.pillText}>10s</Text>
        </Focusable>
        <Focusable style={styles.pill} onPress={() => setShowOptions(true)}>
          <Icon name="speedometer" size={18} color={colors.text} />
          <Text style={styles.pillText}>{p.rate}x</Text>
        </Focusable>
        <Focusable style={styles.pill} onPress={() => p.skip(10)}>
          <Icon name="fast-forward-10" size={20} color={colors.text} />
          <Text style={styles.pillText}>10s</Text>
        </Focusable>
        <Focusable style={styles.pill} onPress={() => setShowQueue(true)}>
          <Icon name="playlist-music" size={20} color={colors.text} />
          <Text style={styles.pillText}>Queue</Text>
          <View style={styles.pillBadge}><Text style={styles.pillBadgeText}>{p.queue.length}</Text></View>
        </Focusable>
        {captionsUrl ? (
          <Focusable
            style={[styles.pill, p.captionsOn && styles.pillActive]}
            onPress={() => p.setCaptionsOn(!p.captionsOn)}
          >
            <Icon name="closed-caption" size={20} color={p.captionsOn ? colors.accent : colors.text} />
            <Text style={[styles.pillText, p.captionsOn && styles.pillTextActive]}>Captions</Text>
          </Focusable>
        ) : null}
        <Focusable style={[styles.pill, bookmarked && styles.pillActive]} onPress={toggleBookmark}>
          <Ionicons name={bookmarked ? 'bookmark' : 'bookmark-outline'} size={20} color={bookmarked ? colors.accent : colors.text} />
          <Text style={[styles.pillText, bookmarked && styles.pillTextActive]}>Bookmark</Text>
        </Focusable>
        <Focusable
          style={[styles.pill, p.eqOn && styles.pillActive]}
          onPress={() => navigation.navigate('Settings')}
        >
          <Icon name="tune-vertical" size={20} color={p.eqOn ? colors.accent : colors.text} />
          <Text style={[styles.pillText, p.eqOn && styles.pillTextActive]}>Equalizer</Text>
        </Focusable>
        {isVideo ? (
          <>
            <Focusable style={styles.pill} onPress={p.requestFullscreen}>
              <Icon name="fullscreen" size={20} color={colors.text} />
              <Text style={styles.pillText}>Fullscreen</Text>
            </Focusable>
            <Focusable style={styles.pill} onPress={p.togglePip}>
              <Icon name="picture-in-picture-bottom-right-outline" size={20} color={colors.text} />
              <Text style={styles.pillText}>PiP</Text>
            </Focusable>
          </>
        ) : null}
        {current.kind !== 'image' ? (
          <Focusable
            style={[styles.pill, p.downloads?.[current._id] && styles.pillActive]}
            onPress={() => (p.downloads?.[current._id] ? p.removeDownloaded(current._id) : p.downloadTrack(current))}
            disabled={p.downloading === current._id}
          >
            <Icon name={p.downloads?.[current._id] ? 'check-circle-outline' : 'download-outline'} size={20} color={p.downloads?.[current._id] ? colors.accent : colors.text} />
            <Text style={[styles.pillText, p.downloads?.[current._id] && styles.pillTextActive]}>
              {p.downloading === current._id ? `${Math.round((p.downloadProgress || 0) * 100)}%` : p.downloads?.[current._id] ? 'Offline' : 'Download'}
            </Text>
          </Focusable>
        ) : null}
      </View>

      {p.errorMsg ? (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{p.errorMsg}</Text>
          <Focusable style={styles.retryBtn} onPress={p.retry}>
            <Text style={styles.retryText}>Retry</Text>
          </Focusable>
        </View>
      ) : null}

      {p.buffering ? (
        <View style={styles.bufferingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.bufferingText}>Buffering...</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Focusable style={styles.topBtn} onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Focusable>
        <Text style={styles.topTitle}>NOW PLAYING</Text>
        <Focusable style={styles.topBtn} onPress={() => setShowOptions(true)} hitSlop={10}>
          <Ionicons name="ellipsis-horizontal" size={24} color={colors.text} />
        </Focusable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          isWide && styles.contentWide,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isWide ? (
          <View style={styles.wideRow}>
            {/* Artwork / video */}
            <View style={styles.wideArt}>
              {isVideo ? videoBox : (
                <View style={[styles.cover, { width: artSize, height: artSize }]}>
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.coverImg} resizeMode="cover" />
                  ) : (
                    <Icon name="music-note" size={80} color={colors.muted} />
                  )}
                </View>
              )}
            </View>
            {info}
          </View>
        ) : (
          <>
            {/* Artwork / video */}
            <View style={styles.artWrap}>
              {isVideo ? videoBox : (
                <View style={[styles.cover, { width: artSize, height: artSize }]}>
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.coverImg} resizeMode="cover" />
                  ) : (
                    <Icon name="music-note" size={80} color={colors.muted} />
                  )}
                </View>
              )}
            </View>
            {info}
          </>
        )}
      </ScrollView>

      {/* Options sheet */}
      <Modal visible={showOptions} transparent animationType="slide" onRequestClose={() => setShowOptions(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowOptions(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Playback options</Text>
              <Focusable onPress={() => setShowOptions(false)} hitSlop={10} hasTVPreferredFocus>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Focusable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.optLabel}>Speed</Text>
              <View style={styles.chips}>
                {RATES.map((r) => (
                  <Focusable
                    key={r}
                    onPress={() => p.setRate(r)}
                    style={[styles.optChip, p.rate === r && styles.optChipActive]}
                  >
                    <Text style={[styles.optChipText, p.rate === r && styles.optChipTextActive]}>{r}x</Text>
                  </Focusable>
                ))}
              </View>

              <Text style={styles.optLabel}>Volume · {Math.round(p.volume * 100)}%</Text>
              <View style={styles.volumeRow}>
                <Focusable style={styles.volBtn} onPress={() => p.changeVolume(Math.max(0, p.volume - 0.1))}>
                  <Icon name="volume-minus" size={20} color={colors.text} />
                </Focusable>
                <SeekBar
                  style={{ flex: 1 }}
                  value={p.muted ? 0 : p.volume}
                  max={1}
                  onChange={p.changeVolume}
                />
                <Focusable style={styles.volBtn} onPress={() => p.changeVolume(Math.min(1, p.volume + 0.1))}>
                  <Icon name="volume-plus" size={20} color={colors.text} />
                </Focusable>
                <Focusable style={[styles.volBtn, p.muted && styles.optChipActive]} onPress={p.toggleMute}>
                  <Icon name={p.muted ? 'volume-off' : 'volume-high'} size={20} color={p.muted ? colors.accent : colors.text} />
                </Focusable>
              </View>

              <Text style={styles.optLabel}>Captions</Text>
              <View style={styles.chips}>
                <Focusable
                  onPress={() => { try { p.player.subtitleTrack = null; } catch {} setActiveSub(null); p.setCaptionsOn(false); }}
                  style={[styles.optChip, activeSub === null && !p.captionsOn && styles.optChipActive]}
                >
                  <Text style={[styles.optChipText, activeSub === null && !p.captionsOn && styles.optChipTextActive]}>Off</Text>
                </Focusable>
                {captionsUrl ? (
                  <Focusable
                    onPress={() => {
                      const on = !p.captionsOn;
                      p.setCaptionsOn(on);
                      if (on) { try { p.player.subtitleTrack = null; } catch {} setActiveSub(null); }
                    }}
                    style={[styles.optChip, p.captionsOn && styles.optChipActive]}
                  >
                    <Text style={[styles.optChipText, p.captionsOn && styles.optChipTextActive]}>
                      Subtitles (.vtt)
                    </Text>
                  </Focusable>
                ) : null}
                {tracks.map((t, i) => (
                  <Focusable
                    key={i}
                    onPress={() => { p.setCaptionsOn(false); try { p.player.subtitleTrack = t; } catch {} setActiveSub(i); }}
                    style={[styles.optChip, activeSub === i && styles.optChipActive]}
                  >
                    <Text style={[styles.optChipText, activeSub === i && styles.optChipTextActive]}>
                      {t.language || t.label || t.name || `Track ${i + 1}`}
                    </Text>
                  </Focusable>
                ))}
              </View>

              <Focusable
                style={styles.stopBtn}
                onPress={() => { setShowOptions(false); p.stop(); navigation.goBack(); }}
              >
                <Icon name="stop-circle-outline" size={20} color={colors.danger} />
                <Text style={styles.stopText}>Stop playback</Text>
              </Focusable>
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
              <Focusable onPress={() => setShowQueue(false)} hitSlop={10} hasTVPreferredFocus>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Focusable>
            </View>
            <FlatList
              data={p.queue}
              keyExtractor={(m, i) => String(m._id) + i}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={<Text style={styles.queueEmpty}>Queue is empty.</Text>}
              renderItem={({ item, index }) => {
                const active = index === p.index;
                const thumb = POSTER_URL(item);
                return (
                  <View style={[styles.qItem, active && styles.qItemActive]}>
                    <Focusable
                      style={styles.qMain}
                      onPress={() => { p.loadIndex(index, true); setShowQueue(false); }}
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
                    </Focusable>
                    <Focusable onPress={() => p.removeFromQueue(index)} style={styles.qRemove} hitSlop={8}>
                      <Ionicons name="close" size={18} color={colors.muted} />
                    </Focusable>
                  </View>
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
  contentWide: { paddingHorizontal: 36, paddingTop: 18, maxWidth: 1440, width: '100%', alignSelf: 'center' },
  wideRow: { flexDirection: 'row', alignItems: 'center', gap: 40 },
  wideArt: { flex: 1.05, alignItems: 'center', justifyContent: 'center' },
  wideInfo: { flex: 1 },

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
  videoBox: { width: '100%', alignSelf: 'center', aspectRatio: 16 / 9, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  video: { width: '100%', height: '100%' },
  captionBox: { position: 'absolute', left: 12, right: 12, bottom: 12, alignItems: 'center' },
  captionText: {
    color: '#fff', fontSize: 16, lineHeight: 22, fontWeight: '600', textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, overflow: 'hidden'
  },

  metaRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 28 },
  metaRowWide: { marginTop: 0 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  titleWide: { fontSize: 26, lineHeight: 33 },
  artist: { color: colors.textDim, fontSize: 15, fontWeight: '600', marginTop: 6 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 3 },
  nextUp: { color: colors.accent, fontSize: 12, marginTop: 6, fontWeight: '600' },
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

  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginTop: 22, paddingHorizontal: 4 },
  controlsWide: { justifyContent: 'center', gap: 26, paddingHorizontal: 0 },
  sideBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sideBtnActive: { backgroundColor: colors.accentSoft },
  skipBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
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
  pillTextActive: { color: colors.accent },
  pillActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  pillBadge: { backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  pillBadgeText: { color: colors.accent, fontSize: 11, fontWeight: '700' },

  bufferingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 },
  bufferingText: { color: colors.muted, fontSize: 13 },
  errorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  errorText: { color: colors.danger, fontSize: 13, textAlign: 'center' },
  retryBtn: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8 },
  retryText: { color: colors.accent, fontSize: 13, fontWeight: '700' },

  emptyWrap: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 12 },
  emptyBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { color: colors.muted, fontSize: 15 },

  modalRoot: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10, maxHeight: '82%', width: '100%', maxWidth: 620, alignSelf: 'center'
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

  qItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 6, borderRadius: radius.sm, marginTop: 4 },
  qItemActive: { backgroundColor: colors.accentSoft },
  qMain: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 4, borderRadius: radius.sm },
  qThumb: { width: 42, height: 42, borderRadius: 8, backgroundColor: colors.surface2 },
  qThumbFallback: { alignItems: 'center', justifyContent: 'center' },
  qText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  qTextActive: { color: colors.accent },
  qSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  qRemove: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  queueEmpty: { color: colors.muted, textAlign: 'center', paddingVertical: 24 }
});
