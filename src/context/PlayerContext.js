import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useVideoPlayer, useVideoPlayerStatus } from 'expo-video';
import { STREAM_URL } from '../config';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const player = useVideoPlayer(null);
  const status = useVideoPlayerStatus(player);

  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [current, setCurrent] = useState(null);

  const S = useRef({});
  S.current = { queue, index, current };

  // Load track into player when current changes.
  useEffect(() => {
    if (!current) {
      try { player.pause(); } catch {}
      return;
    }
    try {
      player.replace(STREAM_URL(current._id));
      player.play();
    } catch (e) {
      console.warn('player load failed', e);
    }
  }, [current?._id]);

  const playItem = (item, list) => {
    const q = list && list.length ? [...list] : [item];
    let i = q.findIndex((x) => x._id === item._id);
    if (i === -1) { q.unshift(item); i = 0; }
    S.current.queue = q;
    setQueue(q);
    setIndex(i);
    setCurrent(q[i]);
  };

  const playAll = (items) => {
    const q = [...(items || [])];
    if (!q.length) return;
    S.current.queue = q;
    setQueue(q);
    setIndex(0);
    setCurrent(q[0]);
  };

  const next = () => {
    const { queue: q, index: i } = S.current;
    if (!q.length) return;
    const n = i + 1;
    if (n < q.length) {
      setIndex(n);
      setCurrent(q[n]);
    }
  };

  const prev = () => {
    const { queue: q, index: i } = S.current;
    if (!q.length) return;
    if ((player.currentTime || 0) > 3) {
      player.seekTo(0);
      return;
    }
    const n = Math.max(0, i - 1);
    setIndex(n);
    setCurrent(q[n]);
  };

  const togglePlay = () => {
    if (!current) return;
    if (player.playing) player.pause();
    else player.play();
  };

  const seekTo = (t) => {
    try { player.seekTo(t); } catch {}
  };

  const skip = (s) => seekTo((player.currentTime || 0) + s);

  const setVolume = (v) => {
    const vol = Math.max(0, Math.min(1, v));
    player.volume = vol;
    player.muted = vol === 0;
  };

  const stop = () => {
    try { player.pause(); } catch {}
    setQueue([]);
    setIndex(-1);
    setCurrent(null);
  };

  const value = useMemo(() => ({
    player,
    queue, index, current, status,
    playing: status?.playing ?? false,
    currentTime: status?.currentTime ?? 0,
    duration: status?.duration ?? 0,
    buffering: status?.isBuffering ?? false,
    playItem, playAll, next, prev, togglePlay, seekTo, skip, setVolume, stop
  }), [player, queue, index, current, status]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export const usePlayer = () => useContext(PlayerContext);
