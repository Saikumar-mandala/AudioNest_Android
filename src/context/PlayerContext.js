import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useVideoPlayer } from 'expo-video';
import { apiFetch } from '../api';
import { STREAM_URL, POSTER_URL } from '../config';
import { EQ_PRESETS, EQ_MIN_DB, EQ_MAX_DB, eqSetEnabled, eqSetBands, eqRescan, eqSetNormalize } from '../native/audioEq';
import { getDownloads, downloadMedia, removeDownload } from '../offline';
import { videoViewRef } from '../videoViewRef';

const PlayerContext = createContext(null);

const SETTINGS_KEY = 'an:player:settings';
const QUEUE_KEY = 'an:player:queue';
const DEFAULT_VISIBLE_CONTROLS = {
  shuffleRepeat: true,
  skip10: true,
  speed: true,
  bookmark: true,
  equalizer: true,
  download: true,
  fullscreen: true,
  pip: true,
  nextUp: true
};
const clampDb = (v) => Math.max(EQ_MIN_DB, Math.min(EQ_MAX_DB, Math.round(Number(v) || 0)));

export function PlayerProvider({ children }) {
  // Audio tracks use two expo-audio players, so the app can crossfade or start
  // the next track with no gap. Video tracks use the expo-video player.
  const a0 = useAudioPlayer(null, { updateInterval: 250 });
  const a1 = useAudioPlayer(null, { updateInterval: 250 });
  const videoPlayer = useVideoPlayer(null);

  const a0Ref = useRef(a0);
  const a1Ref = useRef(a1);
  a0Ref.current = a0;
  a1Ref.current = a1;
  const activeAudioRef = useRef(a0);

  const [status, setStatus] = useState({ playing: false, currentTime: 0, duration: 0, isBuffering: false });
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [current, setCurrent] = useState(null);

  const [volume, setVolumeState] = useState(1);
  const [muted, setMutedState] = useState(false);
  const [rate, setRateState] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [crossfade, setCrossfade] = useState(0);
  const [normalize, setNormalize] = useState(false);
  const [gapless, setGapless] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showEqualizer, setShowEqualizer] = useState(true);
  const [visibleControls, setVisibleControls] = useState(DEFAULT_VISIBLE_CONTROLS);
  const [errorMsg, setErrorMsg] = useState(null);
  const [buffered, setBuffered] = useState(0);
  const [eqOn, setEqOnState] = useState(false);
  const [eqBands, setEqBandsState] = useState([0, 0, 0, 0, 0]);
  const [eqPreset, setEqPresetState] = useState('Flat');
  const [sleepEnd, setSleepEnd] = useState(null);
  const [downloads, setDownloadsState] = useState({});
  const [downloading, setDownloading] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const S = useRef({});
  S.current = { queue, index, current, repeat, shuffle, volume, muted, rate, crossfade, normalize, gapless };
  const autoplayRef = useRef(true);
  const loadTokenRef = useRef(0);
  const fadeRef = useRef(null);
  const restoreTimerRef = useRef(null);
  const sleepTimerRef = useRef(null);
  const downloadsRef = useRef({});
  downloadsRef.current = downloads;
  const swappedIdRef = useRef(null);
  const preloadedRef = useRef(null);
  const loadingSourceRef = useRef(false);
  const lastStatusRef = useRef({ playing: false, currentTime: 0, duration: 0, isBuffering: false });
  const lastBufferedRef = useRef(0);
  const countedIdRef = useRef(null);
  const historyRef = useRef([]);
  const mediaKeyRef = useRef(null);

  const otherAudio = () => (activeAudioRef.current === a0Ref.current ? a1Ref.current : a0Ref.current);
  const srcFor = (item) => downloadsRef.current[item._id] || STREAM_URL(item._id);
  const metaFor = (item) => ({
    title: item.title || 'AudioNest',
    artist: [item.singer, item.album].filter(Boolean).join(' • ') || 'AudioNest',
    albumTitle: item.album || undefined,
    artworkUrl: POSTER_URL(item) || undefined
  });

  // Ask Android for audio focus and handle phone calls / other apps.
  // interruptionMode "doNotMix" pauses playback when another app takes focus,
  // and resumes it when focus returns.
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
      shouldRouteThroughEarpiece: false
    }).catch(() => {});
  }, []);

  // Load settings
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        const s = raw ? JSON.parse(raw) : {};
        if (typeof s.volume === 'number') setVolumeState(s.volume);
        if (typeof s.muted === 'boolean') setMutedState(s.muted);
        if (typeof s.rate === 'number') setRateState(s.rate);
        if (typeof s.shuffle === 'boolean') setShuffle(s.shuffle);
        if (['off', 'all', 'one'].includes(s.repeat)) setRepeat(s.repeat);
        if (typeof s.crossfade === 'number') setCrossfade(s.crossfade);
        if (typeof s.normalize === 'boolean') setNormalize(s.normalize);
        if (typeof s.gapless === 'boolean') setGapless(s.gapless);
        if (typeof s.showControls === 'boolean') setShowControls(s.showControls);
        if (typeof s.showEqualizer === 'boolean') setShowEqualizer(s.showEqualizer);
        if (s.visibleControls && typeof s.visibleControls === 'object') {
          setVisibleControls({ ...DEFAULT_VISIBLE_CONTROLS, ...s.visibleControls });
        }
        if (typeof s.eqOn === 'boolean') setEqOnState(s.eqOn);
        if (Array.isArray(s.eqBands) && s.eqBands.length === 5) setEqBandsState(s.eqBands.map((v) => clampDb(v)));
        if (typeof s.eqPreset === 'string') setEqPresetState(s.eqPreset);
      } catch {}
    })();
  }, []);

  // Persist settings
  useEffect(() => {
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume, muted, rate, shuffle, repeat, crossfade, normalize, gapless, showControls, showEqualizer, visibleControls, eqOn, eqBands, eqPreset })).catch(() => {});
  }, [volume, muted, rate, shuffle, repeat, crossfade, normalize, gapless, showControls, showEqualizer, visibleControls, eqOn, eqBands, eqPreset]);

  // Persist queue so it survives an app reload.
  useEffect(() => {
    AsyncStorage.setItem(QUEUE_KEY, JSON.stringify({ queue, index, current, shuffle, repeat })).catch(() => {});
  }, [queue, index, current, shuffle, repeat]);

  // Load the offline download map once on start.
  useEffect(() => {
    getDownloads().then((m) => { downloadsRef.current = m || {}; setDownloadsState(m || {}); }).catch(() => {});
  }, []);

  // Download queue: one track at a time in the background. Used by single
  // downloads and by "Download all" on a playlist or album.
  const downloadQueueRef = useRef([]);
  const downloadBusyRef = useRef(false);
  const runDownloadQueue = async () => {
    if (downloadBusyRef.current) return;
    downloadBusyRef.current = true;
    try {
      while (downloadQueueRef.current.length) {
        const item = downloadQueueRef.current.shift();
        if (!item?._id || item.kind === 'image') continue;
        if (downloadsRef.current[item._id]) continue;
        setDownloading(item._id);
        setDownloadProgress(0);
        try {
          const map = await downloadMedia(item, (p) => setDownloadProgress(p));
          downloadsRef.current = map;
          setDownloadsState(map);
        } catch (e) {
          setErrorMsg(e.message || 'Download failed.');
        }
      }
    } finally {
      downloadBusyRef.current = false;
      setDownloading(null);
      setDownloadProgress(0);
    }
  };
  const downloadTrack = (item) => {
    if (!item?._id) return;
    if (downloadBusyRef.current) {
      if (!downloadQueueRef.current.some((x) => x._id === item._id)) downloadQueueRef.current.push(item);
      return;
    }
    downloadQueueRef.current.push(item);
    runDownloadQueue();
  };
  // Add many tracks to the download queue (playlist / album "Download all").
  const downloadAll = (items) => {
    const list = (items || []).filter((m) => m?._id && m.kind !== 'image');
    if (!list.length) return;
    for (const m of list) {
      if (!downloadsRef.current[m._id] && !downloadQueueRef.current.some((x) => x._id === m._id)) {
        downloadQueueRef.current.push(m);
      }
    }
    runDownloadQueue();
  };
  const removeDownloaded = async (id) => {
    try {
      const map = await removeDownload(id);
      setDownloadsState(map);
    } catch {}
  };

  // Restore the saved queue once on start.
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(QUEUE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.queue) && saved.queue.length) {
          autoplayRef.current = false;
          S.current.queue = saved.queue;
          setQueue(saved.queue);
          const i = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < saved.queue.length ? saved.index : 0;
          setIndex(i);
          setCurrent(saved.queue[i] || saved.current || saved.queue[0]);
        }
      } catch {}
    })();
  }, []);

  // Equalizer + native volume normalization.
  useEffect(() => {
    if (!eqOn) { eqSetEnabled(false); return; }
    eqSetEnabled(true);
    eqSetBands(eqBands);
    eqRescan();
  }, [eqOn, eqBands, current?._id]);

  useEffect(() => {
    eqSetNormalize(normalize);
  }, [normalize, current?._id]);

  // Video background playback + lock screen notification.
  useEffect(() => {
    try {
      videoPlayer.staysActiveInBackground = true;
      videoPlayer.showNowPlayingNotification = true;
    } catch {}
  }, [videoPlayer]);

  // Apply volume / mute / rate to every player.
  useEffect(() => {
    try {
      a0.volume = volume; a1.volume = volume;
      a0.muted = muted; a1.muted = muted;
      a0.playbackRate = rate; a1.playbackRate = rate;
      videoPlayer.volume = volume; videoPlayer.muted = muted; videoPlayer.playbackRate = rate;
    } catch {}
  }, [volume, muted, rate, current?._id]);

  const getActive = () => {
    const c = S.current.current;
    if (!c) return null;
    if (c.kind === 'video') return videoPlayer;
    if (c.kind === 'audio') return activeAudioRef.current;
    return null;
  };

  // Status updates: read the active player at a low rate and write only on change.
  useEffect(() => {
    const write = () => {
      if (loadingSourceRef.current) return;
      const p = getActive();
      const l = lastStatusRef.current;
      if (!p) {
        if (l.playing || l.currentTime || l.duration) {
          lastStatusRef.current = { playing: false, currentTime: 0, duration: 0, isBuffering: false };
          setStatus({ playing: false, currentTime: 0, duration: 0, isBuffering: false });
        }
        return;
      }
      let playing = false, cur = 0, dur = 0, buf = false;
      try {
        playing = !!p.playing;
        cur = p.currentTime || 0;
        dur = p.duration || 0;
        buf = !!p.isBuffering;
      } catch {}
      let changed = false;
      const next = { ...l };
      if (Math.abs((l.currentTime || 0) - cur) > 0.2) { next.currentTime = cur; changed = true; }
      if (Math.abs((l.duration || 0) - dur) > 0.2) { next.duration = dur; changed = true; }
      if (l.playing !== playing) { next.playing = playing; changed = true; }
      if (l.isBuffering !== buf) { next.isBuffering = buf; changed = true; }
      if (changed) {
        lastStatusRef.current = next;
        setStatus({ playing: next.playing, currentTime: next.currentTime, duration: next.duration, isBuffering: next.isBuffering });
        if (next.playing) {
          const c = S.current.current;
          if (c?._id && countedIdRef.current !== c._id) {
            countedIdRef.current = c._id;
            apiFetch(`/api/media/${c._id}/play`, { method: 'POST' }).catch(() => {});
          }
        }
      }
      try {
        const b = p.bufferedPosition || 0;
        if (Math.abs(b - lastBufferedRef.current) > 0.5) {
          lastBufferedRef.current = b;
          setBuffered(b);
        }
      } catch {}
    };
    write();
    const id = setInterval(write, 300);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoPlayer]);

  const preview = (item) => (item ? POSTER_URL(item) || undefined : undefined);

  // Start a source that was just replaced. The source always starts at 0.
  // If the player is not ready yet, retry play a few times.
  const startPlayer = (p, token, shouldPlay) => {
    const kick = (attempt) => {
      if (token !== loadTokenRef.current) return;
      try {
        if (attempt === 0) {
          if (p === videoPlayer) p.currentTime = 0; else p.seekTo(0);
        }
        if (shouldPlay) p.play();
      } catch {}
      loadingSourceRef.current = false;
      if (!shouldPlay || attempt >= 3) return;
      restoreTimerRef.current = setTimeout(() => {
        if (token !== loadTokenRef.current) return;
        let playing = false;
        try { playing = !!p.playing; } catch {}
        if (!playing) kick(attempt + 1);
      }, 600);
    };
    kick(0);
  };

  // Load the current track.
  useEffect(() => {
    const token = ++loadTokenRef.current;
    if (restoreTimerRef.current) { clearTimeout(restoreTimerRef.current); restoreTimerRef.current = null; }
    // New track: clear the old position and duration until the new source is ready.
    loadingSourceRef.current = true;
    lastStatusRef.current = { playing: false, currentTime: 0, duration: 0, isBuffering: false };
    setStatus({ playing: false, currentTime: 0, duration: 0, isBuffering: false });
    if (!current) {
      loadingSourceRef.current = false;
      try { a0.pause(); a1.pause(); videoPlayer.pause(); } catch {}
      return;
    }
    if (current.kind === 'image') {
      loadingSourceRef.current = false;
      try { a0.pause(); a1.pause(); videoPlayer.pause(); } catch {}
      setErrorMsg(null);
      return;
    }
    // Skip reload when crossfade or gapless already started this track.
    if (swappedIdRef.current === current._id) {
      loadingSourceRef.current = false;
      return;
    }
    const shouldPlay = autoplayRef.current;
    autoplayRef.current = true;

    (async () => {
      try {
        setErrorMsg(null);
        if (token !== loadTokenRef.current) return;

        if (current.kind === 'video') {
          const other = otherAudio();
          try { a0.pause(); a1.pause(); other.clearLockScreenControls?.(); } catch {}
          try { activeAudioRef.current.clearLockScreenControls?.(); } catch {}
          videoPlayer.replace(srcFor(current));
          try {
            videoPlayer.metadata = { title: current.title, artist: metaFor(current).artist, artworkUrl: preview(current) };
          } catch {}
          startPlayer(videoPlayer, token, shouldPlay);
        } else {
          // Audio track on expo-audio.
          try { videoPlayer.pause(); } catch {}
          const active = activeAudioRef.current;
          const other = otherAudio();
          try {
            other.pause();
            other.clearLockScreenControls?.();
            other.replace(null);
            other.volume = S.current.volume ?? 1;
          } catch {}
          preloadedRef.current = null;
          active.replace(srcFor(current));
          try {
            active.volume = S.current.volume ?? 1;
            active.muted = S.current.muted;
            active.playbackRate = S.current.rate || 1;
            active.setActiveForLockScreen(true, metaFor(current), {
              showSeekForward: true, showSeekBackward: true, showNextTrack: true, showPreviousTrack: true
            });
          } catch {}
          startPlayer(active, token, shouldPlay);
        }
      } catch (e) {
        loadingSourceRef.current = false;
        console.warn('player load failed', e);
        setErrorMsg('Cannot play this media right now.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?._id]);

  const pickNextIndex = (auto = true) => {
    const { queue: q, index: i, repeat: r, shuffle: sh } = S.current;
    if (!q.length) return -1;
    if (auto && r === 'one') return i;
    if (sh && q.length > 1) {
      let n = i;
      while (n === i) n = Math.floor(Math.random() * q.length);
      return n;
    }
    const n = i + 1;
    if (n < q.length) return n;
    if (r === 'all') return 0;
    return -1;
  };

  const clearFade = () => {
    if (fadeRef.current) { clearInterval(fadeRef.current); fadeRef.current = null; }
  };

  // Preload the next audio track into the other player when gapless is on.
  const preloadNext = () => {
    preloadedRef.current = null;
    if (!S.current.gapless) return;
    const cur = S.current.current;
    if (!cur || cur.kind !== 'audio') return;
    const n = pickNextIndex(false);
    if (n === -1) return;
    const next = S.current.queue[n];
    if (!next || next.kind !== 'audio' || next._id === cur._id) return;
    const other = otherAudio();
    try {
      other.pause();
      other.replace(srcFor(next));
      other.volume = 0;
      other.muted = true;
      preloadedRef.current = next._id;
    } catch {}
  };

  useEffect(() => {
    preloadNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gapless, current?._id, queue.length, index, repeat, shuffle]);

  const playItem = (item, list, opts = {}) => {
    const q = list && list.length ? [...list] : [item];
    let i = q.findIndex((x) => x._id === item._id);
    if (i === -1) { q.unshift(item); i = 0; }
    if (opts.shuffle && q.length > 1) {
      const rest = q.filter((_, k) => k !== i).sort(() => Math.random() - 0.5);
      q.splice(0, q.length, item, ...rest);
      i = 0;
    }
    clearFade();
    historyRef.current = [];
    swappedIdRef.current = null;
    preloadedRef.current = null;
    autoplayRef.current = true;
    S.current.queue = q;
    setQueue(q);
    setIndex(i);
    setCurrent(q[i]);
  };

  const playAll = (items, opts = {}) => {
    const q = [...(items || [])];
    if (!q.length) return;
    if (opts.shuffle) q.sort(() => Math.random() - 0.5);
    clearFade();
    historyRef.current = [];
    swappedIdRef.current = null;
    preloadedRef.current = null;
    autoplayRef.current = true;
    S.current.queue = q;
    setQueue(q);
    setIndex(0);
    setCurrent(q[0]);
  };

  // Play one item and put every song of the same kind (audio or video) in the queue.
  const playKind = (item, fallbackList) => {
    if (!item) return;
    const base = fallbackList && fallbackList.length ? [...fallbackList] : [item];
    playItem(item, base);
    if (item.kind !== 'audio' && item.kind !== 'video') return;
    apiFetch('/api/media', { params: { kind: item.kind } })
      .then((all) => {
        if (!Array.isArray(all) || !all.length) return;
        if (S.current.current?._id !== item._id) return;
        const at = all.findIndex((x) => x._id === item._id);
        if (at === -1) return;
        S.current.queue = all;
        S.current.index = at;
        setQueue(all);
        setIndex(at);
      })
      .catch(() => {});
  };

  // Crossfade from the active audio player to the other one.
  const crossfadeTo = (n, nextItem, cf) => {
    clearFade();
    const from = activeAudioRef.current;
    const to = otherAudio();
    const startVol = S.current.volume ?? 1;
    try {
      to.pause();
      to.replace(srcFor(nextItem));
      to.muted = S.current.muted;
      to.volume = 0;
      to.playbackRate = S.current.rate || 1;
      to.play();
      to.setActiveForLockScreen(true, metaFor(nextItem), { showSeekForward: true, showSeekBackward: true });
    } catch {
      swappedIdRef.current = null;
      autoplayRef.current = true;
      setIndex(n);
      setCurrent(nextItem);
      return;
    }
    const steps = 20;
    const stepMs = Math.max(1, cf) * 1000 / steps;
    let i = 0;
    fadeRef.current = setInterval(() => {
      i++;
      const t = i / steps;
      try {
        to.volume = Math.max(0, Math.min(1, startVol * t));
        from.volume = Math.max(0, Math.min(1, startVol * (1 - t)));
      } catch {}
      if (i >= steps) {
        clearFade();
        try {
          from.pause();
          from.clearLockScreenControls?.();
          from.replace(null);
          from.volume = startVol;
        } catch {}
        activeAudioRef.current = to;
        preloadedRef.current = null;
        swappedIdRef.current = nextItem._id;
        S.current.index = n;
        S.current.current = nextItem;
        setIndex(n);
        setCurrent(nextItem);
      }
    }, stepMs);
  };

  const goTo = (n) => {
    if (n < 0 || n >= S.current.queue.length) return;
    const nextItem = S.current.queue[n];
    const cur = S.current.current;
    const cf = S.current.crossfade || 0;
    const bothAudio = cur?.kind === 'audio' && nextItem?.kind === 'audio' && cur._id !== nextItem._id;
    if (cf > 0 && bothAudio) {
      crossfadeTo(n, nextItem, cf);
      return;
    }
    clearFade();
    swappedIdRef.current = null;
    autoplayRef.current = true;
    setIndex(n);
    setCurrent(nextItem);
  };

  const next = () => {
    if (S.current.shuffle) historyRef.current.push(S.current.index);
    const n = pickNextIndex(false);
    if (n >= 0) goTo(n);
  };

  const prev = () => {
    clearFade();
    const p = getActive();
    try {
      if (p && (p.currentTime || 0) > 3) {
        if (p === videoPlayer) p.currentTime = 0; else p.seekTo(0);
        return;
      }
    } catch {}
    const { queue: q, index: i, repeat: r, shuffle: sh } = S.current;
    if (!q.length) return;
    if (sh && q.length > 1) {
      const prevIdx = historyRef.current.pop();
      if (prevIdx != null && prevIdx >= 0 && prevIdx < q.length) {
        goTo(prevIdx);
      } else {
        goTo(i);
      }
      return;
    }
    let n = i - 1;
    if (n < 0) {
      n = r === 'all' ? q.length - 1 : 0;
    }
    goTo(n);
  };

  const togglePlay = () => {
    const c = current;
    if (!c || c.kind === 'image') return;
    const p = getActive();
    if (!p) return;
    try {
      if (p.playing) p.pause(); else p.play();
    } catch {}
  };

  const pause = () => {
    try { getActive()?.pause(); } catch {}
  };

  const loadIndex = (n, autoplay = true) => {
    const q = S.current.queue;
    const m = q[n];
    if (!m) return;
    const p = getActive();
    if (autoplay && m._id === S.current.current?._id && p && p.playing) return;
    clearFade();
    swappedIdRef.current = null;
    preloadedRef.current = null;
    autoplayRef.current = autoplay;
    setIndex(n);
    setCurrent(m);
  };

  const toggleGapless = () => setGapless((g) => !g);

  const requestFullscreen = () => {
    try { videoViewRef.current?.enterFullscreen?.().catch(() => {}); } catch {}
  };

  const togglePip = () => {
    try { videoViewRef.current?.startPictureInPicture?.().catch(() => {}); } catch {}
  };

  const seekTo = (t) => {
    const p = getActive();
    if (!p) return;
    try {
      let d = 0;
      try { d = p.duration || 0; } catch {}
      const v = d > 0 ? Math.max(0, Math.min(d, t)) : Math.max(0, t);
      if (p === videoPlayer) p.currentTime = v; else p.seekTo(v);
      lastStatusRef.current.currentTime = v;
      setStatus((s) => ({ ...s, currentTime: v }));
    } catch {}
  };

  const skip = (s) => {
    const p = getActive();
    seekTo(((p && p.currentTime) || 0) + s);
  };

  // Hardware media keys from the TV remote (sent by the Android activity).
  mediaKeyRef.current = (key) => {
    if (key === 'playPause') togglePlay();
    else if (key === 'play') { try { getActive()?.play(); } catch {} }
    else if (key === 'pause') pause();
    else if (key === 'stop') stop();
    else if (key === 'next') next();
    else if (key === 'previous') prev();
    else if (key === 'forward') skip(10);
    else if (key === 'rewind') skip(-10);
  };

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('androidMediaKey', (key) => {
      mediaKeyRef.current?.(key);
    });
    return () => { try { sub.remove(); } catch {} };
  }, []);

  const retry = () => {
    const c = S.current.current;
    if (!c || c.kind === 'image') return;
    setErrorMsg(null);
    try {
      const p = getActive();
      if (!p) return;
      p.replace(srcFor(c));
      p.play();
    } catch {}
  };

  const changeVolume = (v) => {
    const vol = Math.max(0, Math.min(1, v));
    clearFade();
    try {
      a0.volume = vol; a1.volume = vol; a0.muted = vol === 0; a1.muted = vol === 0;
      videoPlayer.volume = vol; videoPlayer.muted = vol === 0;
    } catch {}
    setVolumeState(vol);
    setMutedState(vol === 0);
  };

  const toggleMute = () => {
    const nextMuted = !S.current.muted;
    try {
      a0.muted = nextMuted; a1.muted = nextMuted; videoPlayer.muted = nextMuted;
    } catch {}
    setMutedState(nextMuted);
  };

  const setRate = (r) => {
    try {
      a0.playbackRate = r; a1.playbackRate = r; videoPlayer.playbackRate = r;
    } catch {}
    setRateState(r);
  };

  const cycleRepeat = () => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  };

  const toggleShuffle = () => setShuffle((s) => !s);

  const setEqOn = (on) => setEqOnState(!!on);
  const setEqBand = (i, db) => {
    if (i < 0 || i >= 5) return;
    const v = clampDb(db);
    setEqBandsState((prev) => {
      if (prev[i] === v) return prev;
      const n = [...prev];
      n[i] = v;
      return n;
    });
    setEqPresetState('Custom');
  };
  const setEqPreset = (name) => {
    if (!EQ_PRESETS[name]) return;
    setEqPresetState(name);
    setEqBandsState([...EQ_PRESETS[name]]);
    setEqOnState(true);
  };

  const playNext = (item) => {
    const q = [...S.current.queue];
    if (!q.length || !S.current.current) {
      playItem(item, [item]);
      return;
    }
    const at = S.current.index + 1;
    q.splice(at, 0, item);
    S.current.queue = q;
    setQueue(q);
  };

  const addToQueue = (item) => {
    const q = [...S.current.queue];
    if (!q.length || !S.current.current) {
      playItem(item, [item]);
      return;
    }
    q.push(item);
    S.current.queue = q;
    setQueue(q);
  };

  const removeFromQueue = (i) => {
    const q = [...S.current.queue];
    if (i < 0 || i >= q.length) return;
    const curIndex = S.current.index;
    const wasCurrent = i === curIndex;
    q.splice(i, 1);
    S.current.queue = q;
    setQueue(q);
    if (!q.length) {
      stop();
      return;
    }
    if (i < curIndex) {
      const ni = curIndex - 1;
      S.current.index = ni;
      setIndex(ni);
    } else if (wasCurrent) {
      const ni = Math.min(i, q.length - 1);
      setIndex(ni);
      autoplayRef.current = true;
      swappedIdRef.current = null;
      setCurrent(q[ni]);
    }
  };

  const stop = () => {
    clearFade();
    try {
      a0.pause(); a1.pause(); videoPlayer.pause();
      a0.clearLockScreenControls?.(); a1.clearLockScreenControls?.();
      a0.replace(null); a1.replace(null);
    } catch {}
    swappedIdRef.current = null;
    preloadedRef.current = null;
    historyRef.current = [];
    setQueue([]);
    setIndex(-1);
    setCurrent(null);
  };

  // Finish handling: true gapless swap for audio, or normal next track.
  const handleFinishRef = useRef(null);
  handleFinishRef.current = (p) => {
    const cur = S.current.current;
    if (!cur) return;
    if (S.current.repeat === 'one') {
      try {
        if (p === videoPlayer) p.currentTime = 0; else p.seekTo(0);
        p.play();
      } catch {}
      return;
    }
    const n = pickNextIndex(false);
    if (n === -1) return;
    const nextItem = S.current.queue[n];
    // True gapless: the next audio track is already loaded in the other player.
    if (nextItem && nextItem.kind === 'audio' && S.current.gapless && preloadedRef.current === nextItem._id) {
      const from = activeAudioRef.current;
      const to = otherAudio();
      try {
        from.pause();
        from.clearLockScreenControls?.();
        from.replace(null);
        to.muted = S.current.muted;
        to.volume = S.current.volume ?? 1;
        to.playbackRate = S.current.rate || 1;
        to.seekTo(0);
        to.play();
        to.setActiveForLockScreen(true, metaFor(nextItem), { showSeekForward: true, showSeekBackward: true });
      } catch {}
      activeAudioRef.current = to;
      preloadedRef.current = null;
      swappedIdRef.current = nextItem._id;
      if (S.current.shuffle) historyRef.current.push(S.current.index);
      S.current.index = n;
      S.current.current = nextItem;
      setIndex(n);
      setCurrent(nextItem);
      return;
    }
    if (S.current.shuffle) historyRef.current.push(S.current.index);
    goTo(n);
  };

  useEffect(() => {
    const subs = [];
    [a0, a1].forEach((pl) => {
      try {
        const s = pl.addListener('playbackStatusUpdate', (st) => {
          if (!st) return;
          const state = String(st.playbackState || '').toLowerCase();
          if (state.includes('error')) setErrorMsg('Cannot play this media right now.');
          if (st.didJustFinish && pl === activeAudioRef.current) handleFinishRef.current?.(pl);
        });
        if (s) subs.push(s);
      } catch {}
    });
    return () => subs.forEach((s) => { try { s.remove(); } catch {} });
  }, [a0, a1]);

  useEffect(() => {
    let sub;
    try {
      sub = videoPlayer.addListener('playToEnd', () => { handleFinishRef.current?.(videoPlayer); });
    } catch {}
    const subErr = (() => {
      try {
        return videoPlayer.addListener('statusChange', (e) => {
          if (e?.error) setErrorMsg('Cannot play this media right now.');
        });
      } catch { return null; }
    })();
    return () => { try { sub?.remove(); } catch {}; try { subErr?.remove(); } catch {} };
  }, [videoPlayer]);

  // Apply edited media details (title, poster, etc.) to the current track and queue.
  const updateMediaItem = (updated) => {
    if (!updated?._id) return;
    const patch = (m) => (m && String(m._id) === String(updated._id) ? { ...m, ...updated } : m);
    setQueue((q) => q.map(patch));
    setCurrent((c) => patch(c));
  };

  const setSleepTimer = (minutes) => {
    if (sleepTimerRef.current) { clearTimeout(sleepTimerRef.current); sleepTimerRef.current = null; }
    const m = Number(minutes) || 0;
    if (m <= 0) { setSleepEnd(null); return; }
    setSleepEnd(Date.now() + m * 60000);
    sleepTimerRef.current = setTimeout(() => {
      try { a0.pause(); a1.pause(); videoPlayer.pause(); } catch {}
      setSleepEnd(null);
      sleepTimerRef.current = null;
    }, m * 60000);
  };

  useEffect(() => () => {
    clearFade();
    if (restoreTimerRef.current) clearTimeout(restoreTimerRef.current);
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
  }, []);

  const toggleControl = (key) => {
    setVisibleControls((prev) => ({ ...prev, [key]: !(prev?.[key] !== false) }));
  };

  const value = useMemo(() => ({
    player: videoPlayer,
    queue, index, current, status,
    playing: status?.playing ?? false,
    currentTime: status?.currentTime ?? 0,
    duration: status?.duration ?? 0,
    buffering: status?.isBuffering ?? false,
    volume, muted, rate, shuffle, repeat, crossfade, normalize, gapless,
    showControls, showEqualizer, visibleControls, setShowControls, setShowEqualizer, toggleControl,
    eqOn, eqBands, eqPreset,
    buffered, errorMsg, sleepEnd,
    setSleepTimer, downloads, downloading, downloadProgress, downloadTrack, downloadAll, removeDownloaded,
    playItem, playAll, playKind, playNext, addToQueue, removeFromQueue,
    loadIndex, pause, preloadNext, requestFullscreen, togglePip, toggleGapless,
    next, prev, togglePlay, seekTo, skip, retry,
    changeVolume, toggleMute, setRate, cycleRepeat, toggleShuffle,
    setCrossfade, setNormalize, setEqOn, setEqBand, setEqPreset, updateMediaItem, stop
  }), [videoPlayer, queue, index, current, status, volume, muted, rate, shuffle, repeat, crossfade, normalize, gapless, showControls, showEqualizer, visibleControls, eqOn, eqBands, eqPreset, buffered, errorMsg, sleepEnd, downloads, downloading, downloadProgress]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export const usePlayer = () => useContext(PlayerContext);

export const formatTime = (s = 0) => {
  if (!isFinite(s) || s <= 0) return '0:00';
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60).toString().padStart(2, '0');
  return h > 0 ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
};
