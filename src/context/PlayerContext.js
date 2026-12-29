import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { useVideoPlayer } from 'expo-video';
import { apiFetch } from '../api';
import { STREAM_URL, POSTER_URL } from '../config';
import { EQ_PRESETS, EQ_MIN_DB, EQ_MAX_DB, eqSetEnabled, eqSetBands, eqRescan } from '../native/audioEq';

const PlayerContext = createContext(null);

const SETTINGS_KEY = 'an:player:settings';
const posKey = (id) => `an:pos:${id}`;
const clampDb = (v) => Math.max(EQ_MIN_DB, Math.min(EQ_MAX_DB, Math.round(Number(v) || 0)));

function loadSettings() {
  // sync-ish: read cached; actual load in effect
  return {};
}

export function PlayerProvider({ children }) {
  const player = useVideoPlayer(null);
  const [status, setStatus] = useState({ playing: false, currentTime: 0, duration: 0, isBuffering: false, didJustFinish: false });
  const finishedRef = useRef(false);
  useEffect(() => {
    const id = setInterval(() => {
      try {
        const cur = player.currentTime || 0;
        const dur = player.duration || 0;
        const playing = !!player.playing;
        let buf = 0;
        try { buf = player.bufferedPosition || 0; } catch {};
        const buffering = !!player.isBuffering;
        let finished = false;
        if (dur > 0 && cur >= dur - 0.25 && !playing && finishedRef.current === false) {
          finished = true;
          finishedRef.current = true;
        }
        if (cur < dur - 0.5) finishedRef.current = false;
        setStatus({ playing, currentTime: cur, duration: dur, isBuffering: buffering, didJustFinish: finished });
        setBuffered(buf);
      } catch {}
    }, 250);
    return () => clearInterval(id);
  }, [player]);

  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [current, setCurrent] = useState(null);

  const [volume, setVolumeState] = useState(1);
  const [muted, setMutedState] = useState(false);
  const [rate, setRateState] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [captionsOn, setCaptionsOn] = useState(false);
  const [crossfade, setCrossfade] = useState(0);
  const [normalize, setNormalize] = useState(false);
  const [gapless, setGapless] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [buffered, setBuffered] = useState(0);
  // Real-time equalizer: five bands (60, 230, 910, 3600, 14000 Hz) in dB.
  const [eqOn, setEqOnState] = useState(false);
  const [eqBands, setEqBandsState] = useState([0, 0, 0, 0, 0]);
  const [eqPreset, setEqPresetState] = useState('Flat');

  const S = useRef({});
  S.current = { queue, index, current, repeat, shuffle, volume, muted, rate, crossfade, normalize, gapless };
  const autoplayRef = useRef(true);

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
        if (typeof s.captionsOn === 'boolean') setCaptionsOn(s.captionsOn);
        if (typeof s.crossfade === 'number') setCrossfade(s.crossfade);
        if (typeof s.normalize === 'boolean') setNormalize(s.normalize);
        if (typeof s.gapless === 'boolean') setGapless(s.gapless);
        if (typeof s.eqOn === 'boolean') setEqOnState(s.eqOn);
        if (Array.isArray(s.eqBands) && s.eqBands.length === 5) setEqBandsState(s.eqBands.map((v) => clampDb(v)));
        if (typeof s.eqPreset === 'string') setEqPresetState(s.eqPreset);
      } catch {}
    })();
  }, []);

  // Persist settings
  useEffect(() => {
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume, muted, rate, shuffle, repeat, captionsOn, crossfade, normalize, gapless, eqOn, eqBands, eqPreset })).catch(() => {});
  }, [volume, muted, rate, shuffle, repeat, captionsOn, crossfade, normalize, gapless, eqOn, eqBands, eqPreset]);

  // Apply the equalizer to the player. The native Android module changes the
  // sound while it plays, so the audio updates as soon as a band or preset moves.
  useEffect(() => {
    if (!eqOn) { eqSetEnabled(false); return; }
    eqSetEnabled(true);
    eqSetBands(eqBands);
    eqRescan();
  }, [eqOn, eqBands, current?._id]);

  // Enable background playback + lock screen notification
  useEffect(() => {
    try {
      player.staysActiveInBackground = true;
      player.showNowPlayingNotification = true;
    } catch {}
  }, [player]);

  // Apply volume/rate to player
  useEffect(() => {
    try {
      player.volume = volume;
      player.muted = muted;
      player.playbackRate = rate;
    } catch {}
  }, [volume, muted, rate, current?._id]);

  const savePosNow = async () => {
    const c = S.current.current;
    if (!player || !c) return;
    const t = player.currentTime || 0;
    const d = player.duration || 0;
    if (t > 5 && d && t < d - 3) {
      try { await AsyncStorage.setItem(posKey(c._id), String(t)); } catch {}
    }
  };

  // Save the play position when the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') savePosNow();
    });
    return () => { try { sub.remove(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  // Load track
  useEffect(() => {
    if (!current) {
      try { player.pause(); } catch {}
      return;
    }
    (async () => {
      try {
        setErrorMsg(null);
        player.replace(STREAM_URL(current._id));
        try {
          player.metadata = {
            title: current.title,
            artist: [current.singer, current.album].filter(Boolean).join(' • '),
            artworkUrl: POSTER_URL(current) || undefined
          };
        } catch {}
        // restore position
        const saved = Number(await AsyncStorage.getItem(posKey(current._id)) || 0);
        // wait a tick for metadata
        setTimeout(() => {
          try {
            if (saved > 5) player.currentTime = saved;
            if (autoplayRef.current) player.play();
            autoplayRef.current = true;
          } catch {}
        }, 300);
      } catch (e) {
        console.warn('player load failed', e);
        setErrorMsg('Cannot play this media right now.');
      }
    })();
    // count play
    if (current?._id) {
      apiFetch(`/api/media/${current._id}/play`, { method: 'POST' }).catch(() => {});
    }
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

  const playItem = (item, list, opts = {}) => {
    const q = list && list.length ? [...list] : [item];
    let i = q.findIndex((x) => x._id === item._id);
    if (i === -1) { q.unshift(item); i = 0; }
    if (opts.shuffle && q.length > 1) {
      const rest = q.filter((_, k) => k !== i).sort(() => Math.random() - 0.5);
      q.splice(0, q.length, item, ...rest);
      i = 0;
    }
    S.current.queue = q;
    setQueue(q);
    setIndex(i);
    setCurrent(q[i]);
  };

  const playAll = (items, opts = {}) => {
    const q = [...(items || [])];
    if (!q.length) return;
    if (opts.shuffle) q.sort(() => Math.random() - 0.5);
    S.current.queue = q;
    setQueue(q);
    setIndex(0);
    setCurrent(q[0]);
  };

  const fadeTo = (target, ms, done) => {
    if (ms <= 0) { try { player.volume = target; } catch {} ; done && done(); return; }
    const steps = 10;
    const stepMs = ms / steps;
    const start = player.volume || 0;
    let i = 0;
    const id = setInterval(() => {
      i++;
      const v = start + (target - start) * (i / steps);
      try { player.volume = Math.max(0, Math.min(1, v)); } catch {}
      if (i >= steps) { clearInterval(id); done && done(); }
    }, stepMs);
  };

  const goTo = (n, opts = {}) => {
    if (n < 0 || n >= S.current.queue.length) return;
    savePosNow();
    const cf = S.current.crossfade || crossfade;
    const doSwitch = () => {
      setIndex(n);
      setCurrent(S.current.queue[n]);
      // fade in
      if (cf > 0) {
        try { player.volume = 0; } catch {}
        fadeTo(volume || 1, cf * 500);
      }
    };
    if (cf > 0 && S.current.current) {
      fadeTo(0, cf * 500, doSwitch);
    } else {
      doSwitch();
    }
  };

  const next = () => {
    const n = pickNextIndex(false);
    if (n >= 0) goTo(n);
  };

  const prev = () => {
    if ((player.currentTime || 0) > 3) {
      try { player.currentTime = 0; } catch {}
      return;
    }
    const { queue: q, index: i, repeat: r, shuffle: sh } = S.current;
    if (!q.length) return;
    let n = i - 1;
    if (sh && q.length > 1) {
      n = i;
      while (n === i) n = Math.floor(Math.random() * q.length);
    } else if (n < 0) {
      n = r === 'all' ? q.length - 1 : 0;
    }
    goTo(n);
  };

  const togglePlay = () => {
    if (!current) return;
    if (player.playing) player.pause();
    else player.play();
  };

  const pause = () => { try { player.pause(); } catch {} };

  const loadIndex = (n, autoplay = true) => {
    const q = S.current.queue;
    const m = q[n];
    if (!m) return;
    autoplayRef.current = autoplay;
    setIndex(n);
    setCurrent(m);
    if (autoplay) {
      // playback triggered by the current?._id effect
    }
  };

  const toggleGapless = () => setGapless((g) => !g);

  const preloadNext = () => {
    // Android (expo-video) has no separate preload player wired up here; keep for API parity.
    return;
  };

  const requestFullscreen = () => {
    // Fullscreen is handled by the VideoView in PlayerScreen; kept for API parity.
    return;
  };

  const togglePip = () => {
    // Picture-in-picture needs native config; kept for API parity.
    return;
  };

  const seekTo = (t) => {
    try { player.currentTime = t; } catch {}
  };

  const skip = (s) => seekTo((player.currentTime || 0) + s);

  const changeVolume = (v) => {
    const vol = Math.max(0, Math.min(1, v));
    try { player.volume = vol; player.muted = vol === 0; } catch {}
    setVolumeState(vol);
    setMutedState(vol === 0);
  };

  const toggleMute = () => {
    const nextMuted = !S.current.muted;
    try { player.muted = nextMuted; } catch {}
    setMutedState(nextMuted);
  };

  const setRate = (r) => {
    try { player.playbackRate = r; } catch {}
    setRateState(r);
  };

  const cycleRepeat = () => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  };

  const toggleShuffle = () => setShuffle((s) => !s);

  // Equalizer controls
  const setEqOn = (on) => setEqOnState(!!on);
  const setEqBand = (i, db) => {
    if (i < 0 || i >= 5) return;
    const v = clampDb(db);
    setEqBandsState((prev) => {
      if (prev[i] === v) return prev;
      const next = [...prev];
      next[i] = v;
      return next;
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
      setCurrent(q[ni]);
    }
  };

  const stop = async () => {
    await savePosNow();
    try { player.pause(); } catch {}
    setQueue([]);
    setIndex(-1);
    setCurrent(null);
  };

  // Auto-next on finish: poll status
  useEffect(() => {
    if (status?.didJustFinish) {
      if (S.current.repeat === 'one') {
        try { player.replay(); } catch { player.play(); }
        return;
      }
      const n = pickNextIndex(false);
      if (n === -1) return;
      goTo(n);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status?.didJustFinish]);

  const value = useMemo(() => ({
    player,
    queue, index, current, status,
    playing: status?.playing ?? false,
    currentTime: status?.currentTime ?? 0,
    duration: status?.duration ?? 0,
    buffering: status?.isBuffering ?? false,
    volume, muted, rate, shuffle, repeat, captionsOn, crossfade, normalize, gapless,
    eqOn, eqBands, eqPreset,
    buffered, errorMsg,
    playItem, playAll, playNext, addToQueue, removeFromQueue,
    loadIndex, pause, preloadNext, requestFullscreen, togglePip, toggleGapless,
    next, prev, togglePlay, seekTo, skip,
    changeVolume, toggleMute, setRate, cycleRepeat, toggleShuffle,
    setCaptionsOn, setCrossfade, setNormalize, setEqOn, setEqBand, setEqPreset, stop, savePosNow
  }), [player, queue, index, current, status, volume, muted, rate, shuffle, repeat, captionsOn, crossfade, normalize, gapless, eqOn, eqBands, eqPreset, buffered, errorMsg]);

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
