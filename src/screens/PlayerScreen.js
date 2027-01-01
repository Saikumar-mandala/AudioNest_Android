import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, StyleSheet, ScrollView, FlatList, Image,
  BackHandler, Modal, Pressable, ActivityIndicator
} from 'react-native';
import { VideoView } from 'expo-video';
import { MaterialCommunityIcons as Icon, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePlayer, formatTime } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import Focusable from '../components/Focusable';
import AddToPlaylistSheet from '../components/AddToPlaylistSheet';
import { setSeekFocused } from '../native/audioEq';
import { loadBookmarks, setBookmark } from '../userLibrary';
import { POSTER_URL } from '../config';
import { videoViewRef } from '../videoViewRef';
import { useLayout } from '../useLayout';
import { useTvFocused } from '../useTvFocus';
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

// TV remote: D-pad left/right seeks +/-10s while the bar has focus.
function TvSeekBar({ active, children }) {
  useEffect(() => () => setSeekFocused(false), []);
  if (!active) return children;
  return (
    <Focusable
      onFocus={() => setSeekFocused(true)}
      onBlur={() => setSeekFocused(false)}
      focusStyle={styles.tvSeekFocus}
      style={styles.tvSeekWrap}
      accessible={false}
    >
      {children}
    </Focusable>
  );
}

export default function PlayerScreen({ navigation }) {
  const p = usePlayer();
  const { isAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height, isWide, isTV } = useLayout();
  const tvFocused = useTvFocused();
  const current = p.current;
  const [showQueue, setShowQueue] = useState(false);
  const [queueQuery, setQueueQuery] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [videoOverlay, setVideoOverlay] = useState(true);
  const [videoResize, setVideoResize] = useState('contain');
  const [seekFlash, setSeekFlash] = useState(null);
  const overlayTimerRef = useRef(null);
  const tapTimerRef = useRef(null);
  const lastTapRef = useRef({ time: 0, side: null });
  const videoBoxWidthRef = useRef(0);

  const resetOverlayTimer = () => {
    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    if (p.playing) {
      overlayTimerRef.current = setTimeout(() => setVideoOverlay(false), 3500);
    }
  };

  useEffect(() => {
    if (current?.kind !== 'video') return undefined;
    if (videoOverlay && p.playing) resetOverlayTimer();
    else if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    return () => {
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoOverlay, p.playing, current?._id]);

  useEffect(() => () => {
    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
  }, []);

  // Hardware back: go back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigation?.canGoBack?.()) { navigation.goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [navigation]);

  useEffect(() => {
    let cancelled = false;
    setBookmarked(false);
    (async () => {
      try {
        const saved = await loadBookmarks();
        if (!cancelled && Array.isArray(saved) && current?._id && saved.includes(current._id)) setBookmarked(true);
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [current?._id]);

  if (!current) {
    return (
      <View style={[styles.emptyWrap, { paddingTop: insets.top }]}>
        <Focusable style={styles.topBtn} onPress={() => navigation.goBack()} hasTVPreferredFocus={tvFocused}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Focusable>
        <View style={styles.emptyBody}>
          <Icon name="music-note-off-outline" size={48} color={colors.muted} />
          <Text style={styles.emptyText}>Nothing playing.</Text>
        </View>
      </View>
    );
  }

  const queueTerm = queueQuery.trim().toLowerCase();
  const queueRows = p.queue
    .map((m, index) => ({ m, index }))
    .filter(({ m }) =>
      !queueTerm ||
      [m.title, m.singer, m.album, m.hero, m.heroine, m.musicDirector]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(queueTerm))
    );

  const isVideo = current.kind === 'video';
  const poster = POSTER_URL(current);
  const imageUri = poster || p.player?.source;
  const nextTrack = (() => {
    const q = p.queue;
    const i = p.index;
    if (!Array.isArray(q) || q.length === 0) return null;
    // In shuffle mode the next track is random, so do not show a wrong title.
    if (p.shuffle && q.length > 1) return null;
    if (i + 1 < q.length) return q[i + 1];
    if (p.repeat === 'all') return q[0];
    return null;
  })();
  const toggleBookmark = async () => {
    try {
      const want = !bookmarked;
      setBookmarked(want);
      const result = await setBookmark(current._id, want);
      setBookmarked(!!result);
    } catch {}
  };
  // Video always uses the full screen width, like a YouTube-style player.
  // Screen size and wide layout logic only apply to audio.
  const useWide = isWide && !isVideo;
  const handleVideoTap = (e) => {
    const x = e.nativeEvent?.locationX ?? 0;
    const w = videoBoxWidthRef.current || width || 360;
    const side = x < w / 2 ? 'left' : 'right';
    const now = Date.now();
    if (now - lastTapRef.current.time < 280 && lastTapRef.current.side === side) {
      if (tapTimerRef.current) { clearTimeout(tapTimerRef.current); tapTimerRef.current = null; }
      lastTapRef.current = { time: 0, side: null };
      const delta = side === 'left' ? -10 : 10;
      p.skip(delta);
      setSeekFlash({ dir: side === 'left' ? 'back' : 'fwd', key: now });
      setTimeout(() => setSeekFlash((cur) => (cur?.key === now ? null : cur)), 650);
      if (videoOverlay) resetOverlayTimer();
      return;
    }
    lastTapRef.current = { time: now, side };
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      tapTimerRef.current = null;
      setVideoOverlay((v) => !v);
    }, 260);
  };

  const videoBox = (
    <View
      style={styles.videoBox}
      onLayout={(e) => { videoBoxWidthRef.current = e.nativeEvent.layout.width; }}
    >
      <VideoView
        ref={(r) => { videoViewRef.current = r; }}
        player={p.player}
        style={styles.video}
        contentFit={videoResize}
        nativeControls={false}
      />

      {/* Tap / double-tap gesture layer */}
      <Pressable style={StyleSheet.absoluteFill} onPress={handleVideoTap} />

      {/* TV remote: when controls are hidden, OK brings the overlay back. */}
      {isTV && !videoOverlay ? (
        <Focusable
          style={StyleSheet.absoluteFill}
          onPress={() => { setVideoOverlay(true); resetOverlayTimer(); }}
          hasTVPreferredFocus={tvFocused}
          focusStyle={styles.videoCatcherFocus}
          accessible={false}
        >
          <View />
        </Focusable>
      ) : null}

      {/* Double-tap seek feedback */}
      {seekFlash ? (
        <View
          pointerEvents="none"
          style={[styles.seekFlash, seekFlash.dir === 'left' ? styles.seekFlashLeft : styles.seekFlashRight]}
        >
          <Icon name={seekFlash.dir === 'left' ? 'rewind-10' : 'fast-forward-10'} size={28} color="#fff" />
          <Text style={styles.seekFlashText}>{seekFlash.dir === 'left' ? '-10s' : '+10s'}</Text>
        </View>
      ) : null}

      {/* Buffering indicator when overlay is hidden */}
      {p.buffering && !videoOverlay ? (
        <View pointerEvents="none" style={styles.videoCenterSpinner}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : null}

      {/* YouTube-style controls overlay */}
      {videoOverlay ? (
        <View pointerEvents="box-none" style={styles.videoOverlay}>
          {/* Top overlay */}
          <View style={styles.ytTopRow}>
            <Text style={styles.ytTitle} numberOfLines={1}>{current.title}</Text>
            <Focusable
              style={styles.ytIconBtn}
              onPress={() => {
                setVideoResize((m) => (m === 'contain' ? 'cover' : 'contain'));
                resetOverlayTimer();
              }}
              accessibilityLabel="Toggle video fit"
            >
              <Icon name={videoResize === 'contain' ? 'overscan' : 'fit-to-screen-outline'} size={20} color="#fff" />
            </Focusable>
            <Focusable
              style={styles.ytIconBtn}
              onPress={() => { setShowOptions(true); resetOverlayTimer(); }}
              accessibilityLabel="Playback options"
            >
              <Icon name="cog-outline" size={20} color="#fff" />
            </Focusable>
          </View>

          {/* Center playback row */}
          <View style={styles.ytCenterRow}>
            <Focusable
              style={styles.ytSkipBtn}
              onPress={() => { p.prev(); resetOverlayTimer(); }}
              accessibilityLabel="Previous"
            >
              <Icon name="skip-previous" size={30} color="#fff" />
            </Focusable>
            <Focusable
              style={styles.ytPlayBtn}
              onPress={() => { p.togglePlay(); resetOverlayTimer(); }}
              hasTVPreferredFocus={tvFocused}
              accessibilityLabel={p.playing ? 'Pause' : 'Play'}
            >
              {p.buffering ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Icon name={p.playing ? 'pause' : 'play'} size={34} color="#fff" style={{ marginLeft: p.playing ? 0 : 3 }} />
              )}
            </Focusable>
            <Focusable
              style={styles.ytSkipBtn}
              onPress={() => { p.next(); resetOverlayTimer(); }}
              accessibilityLabel="Next"
            >
              <Icon name="skip-next" size={30} color="#fff" />
            </Focusable>
          </View>

          {/* Bottom seek + fullscreen row */}
          <View style={styles.ytBottom}>
            <View style={styles.ytTimeRow}>
              <Text style={styles.ytTime}>{formatTime(p.currentTime)} / {formatTime(p.duration)}</Text>
              <View style={styles.ytBottomBtns}>
                {p.visibleControls?.speed !== false ? (
                  <Focusable
                    style={styles.ytSmallPill}
                    onPress={() => { setShowOptions(true); resetOverlayTimer(); }}
                  >
                    <Text style={styles.ytSmallPillText}>{p.rate}x</Text>
                  </Focusable>
                ) : null}
                {p.visibleControls?.pip !== false ? (
                  <Focusable
                    style={styles.ytIconBtn}
                    onPress={() => { p.togglePip(); resetOverlayTimer(); }}
                    accessibilityLabel="Picture in picture"
                  >
                    <Icon name="picture-in-picture-bottom-right-outline" size={19} color="#fff" />
                  </Focusable>
                ) : null}
                {p.visibleControls?.fullscreen !== false ? (
                  <Focusable
                    style={styles.ytIconBtn}
                    onPress={() => { p.requestFullscreen(); resetOverlayTimer(); }}
                    accessibilityLabel="Fullscreen"
                  >
                    <Icon name="fullscreen" size={22} color="#fff" />
                  </Focusable>
                ) : null}
              </View>
            </View>
            <TvSeekBar active={isTV}>
              <SeekBar
                value={p.currentTime}
                max={p.duration}
                onChange={(v) => { p.seekTo(v); resetOverlayTimer(); }}
                activeColor="#FF0033"
                style={styles.ytSeek}
                seekOnRelease
              />
            </TvSeekBar>
          </View>
        </View>
      ) : null}
    </View>
  );
  // On wide screens (TV, tablet landscape) the cover sits next to the controls.
  const artSize = useWide
    ? Math.max(200, Math.min(width * 0.34, height - 180, 430))
    : Math.min(width - 72, 340);

  const info = (
    <View style={useWide ? styles.wideInfo : null}>
      {/* Track info */}
      <View style={[styles.metaRow, useWide && styles.metaRowWide]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, useWide && styles.titleWide]} numberOfLines={2}>{current.title}</Text>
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
          {p.visibleControls?.nextUp !== false ? (
            nextTrack ? (
              <Text style={styles.nextUp} numberOfLines={1}>Up next: {nextTrack.title}</Text>
            ) : p.shuffle && p.queue.length > 1 ? (
              <Text style={styles.nextUp} numberOfLines={1}>Shuffle is on</Text>
            ) : null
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
        <TvSeekBar active={isTV}>
          <SeekBar value={p.currentTime} max={p.duration} onChange={p.seekTo} seekOnRelease />
        </TvSeekBar>
        <View style={styles.timeRow}>
          <Text style={styles.time}>{formatTime(p.currentTime)}</Text>
          <Text style={styles.time}>{formatTime(p.duration)}</Text>
        </View>
      </View>

      {/* Primary controls and quick actions can be hidden from Settings. */}
      {p.showControls ? (
        <>
      <View style={[styles.controls, useWide && styles.controlsWide]}>
        {p.visibleControls?.shuffleRepeat !== false ? (
          <Focusable onPress={p.toggleShuffle} style={[styles.sideBtn, p.shuffle && styles.sideBtnActive]}>
            <Icon name="shuffle" size={22} color={p.shuffle ? colors.accent : colors.textDim} />
          </Focusable>
        ) : null}
        <Focusable onPress={p.prev} style={styles.skipBtn}>
          <Icon name="skip-previous" size={36} color={colors.text} />
        </Focusable>
        <Focusable onPress={p.togglePlay} style={styles.playBtn} hasTVPreferredFocus={tvFocused}>
          <Icon name={p.playing ? 'pause' : 'play'} size={38} color="#fff" style={{ marginLeft: p.playing ? 0 : 3 }} />
        </Focusable>
        <Focusable onPress={p.next} style={styles.skipBtn}>
          <Icon name="skip-next" size={36} color={colors.text} />
        </Focusable>
        {p.visibleControls?.shuffleRepeat !== false ? (
          <Focusable onPress={p.cycleRepeat} style={[styles.sideBtn, p.repeat !== 'off' && styles.sideBtnActive]}>
            <Icon name={p.repeat === 'one' ? 'repeat-once' : 'repeat'} size={22} color={p.repeat !== 'off' ? colors.accent : colors.textDim} />
          </Focusable>
        ) : null}
      </View>

      {/* Quick actions */}
      <View style={styles.pillRow}>
        {p.visibleControls?.skip10 !== false ? (
          <Focusable style={styles.pill} onPress={() => p.skip(-10)}>
            <Icon name="rewind-10" size={20} color={colors.text} />
            <Text style={styles.pillText}>10s</Text>
          </Focusable>
        ) : null}
        {p.visibleControls?.speed !== false ? (
          <Focusable style={styles.pill} onPress={() => setShowOptions(true)}>
            <Icon name="speedometer" size={18} color={colors.text} />
            <Text style={styles.pillText}>{p.rate}x</Text>
          </Focusable>
        ) : null}
        {p.visibleControls?.skip10 !== false ? (
          <Focusable style={styles.pill} onPress={() => p.skip(10)}>
            <Icon name="fast-forward-10" size={20} color={colors.text} />
            <Text style={styles.pillText}>10s</Text>
          </Focusable>
        ) : null}
        {p.visibleControls?.bookmark !== false ? (
          <Focusable style={[styles.pill, bookmarked && styles.pillActive]} onPress={toggleBookmark}>
            <Ionicons name={bookmarked ? 'bookmark' : 'bookmark-outline'} size={20} color={bookmarked ? colors.accent : colors.text} />
            <Text style={[styles.pillText, bookmarked && styles.pillTextActive]}>Bookmark</Text>
          </Focusable>
        ) : null}
        {p.showEqualizer && p.visibleControls?.equalizer !== false ? (
          <Focusable
            style={[styles.pill, p.eqOn && styles.pillActive]}
            onPress={() => navigation.navigate('Settings')}
          >
            <Icon name="tune-vertical" size={20} color={p.eqOn ? colors.accent : colors.text} />
            <Text style={[styles.pillText, p.eqOn && styles.pillTextActive]}>Equalizer</Text>
          </Focusable>
        ) : null}
        {isVideo ? (
          <>
            {p.visibleControls?.fullscreen !== false ? (
              <Focusable style={styles.pill} onPress={p.requestFullscreen}>
                <Icon name="fullscreen" size={20} color={colors.text} />
                <Text style={styles.pillText}>Fullscreen</Text>
              </Focusable>
            ) : null}
            {p.visibleControls?.pip !== false ? (
              <Focusable style={styles.pill} onPress={p.togglePip}>
                <Icon name="picture-in-picture-bottom-right-outline" size={20} color={colors.text} />
                <Text style={styles.pillText}>PiP</Text>
              </Focusable>
            ) : null}
          </>
        ) : null}
        {current.kind !== 'image' && p.visibleControls?.download !== false ? (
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
        </>
      ) : null}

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
        <View style={styles.topLeft}>
          <Focusable style={styles.topBtn} onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="chevron-down" size={26} color={colors.text} />
          </Focusable>
          <Focusable
            style={styles.topBtn}
            onPress={() => { setQueueQuery(''); setShowQueue(true); }}
            hitSlop={10}
            accessibilityLabel={`All songs (${p.queue.length})`}
          >
            <Icon name="playlist-music" size={26} color={colors.text} />
            {p.queue.length > 0 ? (
              <View style={styles.topBadge}>
                <Text style={styles.topBadgeText}>{p.queue.length}</Text>
              </View>
            ) : null}
          </Focusable>
        </View>
        <Text style={styles.topTitle}>NOW PLAYING</Text>
        <Focusable style={styles.topBtn} onPress={() => setShowOptions(true)} hitSlop={10}>
          <Ionicons name="ellipsis-horizontal" size={24} color={colors.text} />
        </Focusable>
      </View>

      <ScrollView
        contentContainerStyle={[
          isVideo ? styles.videoContent : styles.content,
          useWide && styles.contentWide,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isVideo ? (
          <>
            {videoBox}
            <View style={styles.videoInfo}>{info}</View>
          </>
        ) : useWide ? (
          <View style={styles.wideRow}>
            {/* Artwork */}
            <View style={styles.wideArt}>
              <View style={[styles.cover, { width: artSize, height: artSize }]}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.coverImg} resizeMode="cover" />
                ) : (
                  <Icon name="music-note" size={80} color={colors.muted} />
                )}
              </View>
            </View>
            {info}
          </View>
        ) : (
          <>
            {/* Artwork */}
            <View style={styles.artWrap}>
              <View style={[styles.cover, { width: artSize, height: artSize }]}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.coverImg} resizeMode="cover" />
                ) : (
                  <Icon name="music-note" size={80} color={colors.muted} />
                )}
              </View>
            </View>
            {info}
          </>
        )}
      </ScrollView>

      {/* Options sheet */}
      <Modal visible={showOptions} transparent animationType="slide" onRequestClose={() => setShowOptions(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowOptions(false)} focusable={false} accessible={false} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Playback options</Text>
              <Focusable onPress={() => setShowOptions(false)} hitSlop={10} hasTVPreferredFocus>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Focusable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.optLabel}>Queue</Text>
              <View style={styles.optActions}>
                <Focusable style={styles.optActionBtn} onPress={() => { setShowOptions(false); p.playNext(p.current); }}>
                  <Icon name="playlist-plus" size={18} color={colors.accent} />
                  <Text style={styles.optActionText}>Play next</Text>
                </Focusable>
                <Focusable style={styles.optActionBtn} onPress={() => { setShowOptions(false); p.addToQueue(p.current); }}>
                  <Icon name="playlist-play" size={18} color={colors.accent} />
                  <Text style={styles.optActionText}>Add to queue</Text>
                </Focusable>
                <Focusable style={styles.optActionBtn} onPress={() => { setShowOptions(false); setShowPlaylist(true); }}>
                  <Icon name="plus-box-multiple-outline" size={18} color={colors.accent} />
                  <Text style={styles.optActionText}>Add to playlist</Text>
                </Focusable>
              </View>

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

      <AddToPlaylistSheet visible={showPlaylist} item={current} onClose={() => setShowPlaylist(false)} />

      {/* Queue sheet */}
      <Modal visible={showQueue} transparent animationType="slide" onRequestClose={() => { setShowQueue(false); setQueueQuery(''); }}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { setShowQueue(false); setQueueQuery(''); }} focusable={false} accessible={false} />
          <View style={[styles.sheet, styles.queueSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Up next</Text>
              <Text style={styles.sheetCount}>{p.queue.length} tracks</Text>
              <Focusable onPress={() => { setShowQueue(false); setQueueQuery(''); }} hitSlop={10} hasTVPreferredFocus={!queueRows.some((row) => row.index === p.index)}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Focusable>
            </View>
            <View style={styles.queueSearchRow}>
              <Icon name="magnify" size={18} color={colors.muted} />
              <TextInput
                style={styles.queueSearchInput}
                value={queueQuery}
                onChangeText={setQueueQuery}
                placeholder="Search songs in queue"
                placeholderTextColor={colors.muted}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel="Search songs in queue"
              />
              {queueQuery ? (
                <Focusable onPress={() => setQueueQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </Focusable>
              ) : null}
            </View>
            <FlatList
              data={queueRows}
              keyExtractor={(row) => String(row.m._id) + row.index}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.queueEmpty}>
                  {p.queue.length === 0 ? 'Queue is empty.' : 'No songs match your search.'}
                </Text>
              }
              renderItem={({ item: row }) => {
                const item = row.m;
                const index = row.index;
                const active = index === p.index;
                const thumb = POSTER_URL(item);
                return (
                  <View style={[styles.qItem, active && styles.qItemActive]}>
                    <Focusable
                      style={styles.qMain}
                      hasTVPreferredFocus={index === p.index}
                      onPress={() => { p.loadIndex(index, true); setShowQueue(false); setQueueQuery(''); }}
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
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6 },
  topLeft: { flexDirection: 'row', alignItems: 'center' },
  topBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  topBadge: { position: 'absolute', top: 4, right: 3, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  topBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  topTitle: { flex: 1, textAlign: 'center', color: colors.textDim, fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  content: { paddingHorizontal: 24, paddingTop: 10 },
  contentWide: { paddingHorizontal: 36, paddingTop: 18, maxWidth: 1440, width: '100%', alignSelf: 'center' },
  // Video: edge-to-edge width on every screen size and orientation.
  videoContent: { paddingHorizontal: 0, paddingTop: 10 },
  videoInfo: { paddingHorizontal: 24, width: '100%', maxWidth: 1440, alignSelf: 'center' },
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
  videoBox: { width: '100%', alignSelf: 'center', aspectRatio: 16 / 9, borderRadius: 0, overflow: 'hidden', backgroundColor: '#000', position: 'relative' },
  video: { width: '100%', height: '100%' },
  videoCenterSpinner: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  seekFlash: {
    position: 'absolute', top: '34%', backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 36, paddingHorizontal: 16, paddingVertical: 10,
    alignItems: 'center', justifyContent: 'center'
  },
  seekFlashLeft: { left: 24 },
  seekFlashRight: { right: 24 },
  seekFlashText: { color: '#fff', fontSize: 12, fontWeight: '700', marginTop: 2 },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.46)',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  ytTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ytTitle: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  ytIconBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  ytCenterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 },
  ytSkipBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  ytPlayBtn: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.65)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  ytBottom: { gap: 2 },
  ytTimeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ytTime: { color: '#fff', fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  ytBottomBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ytSmallPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
  ytSmallPillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  ytSeek: { height: 22 },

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
  optActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optActionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border
  },
  optActionText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  tvSeekWrap: { paddingVertical: 4 },
  tvSeekFocus: { borderColor: colors.accent, outlineColor: colors.accent },
  videoCatcherFocus: { outlineWidth: 0, shadowOpacity: 0, elevation: 0 },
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
  queueSearchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: 12, marginTop: 8, marginBottom: 6
  },
  queueSearchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 9 },
  queueEmpty: { color: colors.muted, textAlign: 'center', paddingVertical: 24 }
});
