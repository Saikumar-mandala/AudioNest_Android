import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { usePlayer } from '../context/PlayerContext';
import { useNavRef } from '../context/NavigationContext';
import { formatTime } from '../context/PlayerContext';

export default function MiniPlayer() {
  const p = usePlayer();
  const navigationRef = useNavRef();
  if (!p.current) return null;
  const c = p.current;
  const poster = c.posterSrc || c.posterUrl;
  return (
    <TouchableOpacity style={styles.bar} onPress={() => navigationRef?.current?.navigate('Player')}>
      {poster ? <Image source={{ uri: poster }} style={styles.img} /> : <View style={styles.img} />}
      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>{c.title}</Text>
        <Text style={styles.sub} numberOfLines={1}>{[c.singer, c.album].filter(Boolean).join(' • ')}</Text>
      </View>
      <TouchableOpacity onPress={p.togglePlay} style={styles.playBtn}>
        <Text style={styles.playText}>{p.playing ? '⏸' : '▶'}</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1b20', padding: 8, borderTopWidth: 1, borderTopColor: '#2a2b31' },
  img: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#2a2b31' },
  meta: { flex: 1, marginLeft: 10 },
  title: { color: '#fff', fontSize: 13, fontWeight: '600' },
  sub: { color: '#9ca3af', fontSize: 11 },
  playBtn: { padding: 8 },
  playText: { color: '#fff', fontSize: 20 }
});
