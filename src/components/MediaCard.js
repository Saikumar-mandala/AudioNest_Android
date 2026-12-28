import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';

export default function MediaCard({ item, onPress, onEdit }) {
  const poster = item.posterSrc || item.posterUrl;
  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      {poster ? (
        <Image source={{ uri: poster }} style={styles.poster} />
      ) : (
        <View style={[styles.poster, styles.fallback]}>
          <Text style={styles.fallbackIcon}>{item.kind === 'video' ? '🎬' : item.kind === 'audio' ? '🎵' : '🖼️'}</Text>
        </View>
      )}
      <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.sub} numberOfLines={1}>{[item.singer, item.album].filter(Boolean).join(' • ') || 'No metadata'}</Text>
      {onEdit && (
        <TouchableOpacity style={styles.editBtn} onPress={onEdit}>
          <Text style={styles.editText}>Edit</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, margin: 6 },
  poster: { width: '100%', aspectRatio: 1, borderRadius: 16, backgroundColor: '#1a1b20' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  fallbackIcon: { fontSize: 40 },
  title: { color: '#fff', fontWeight: '600', marginTop: 6, fontSize: 13 },
  sub: { color: '#9ca3af', fontSize: 11, marginTop: 2 },
  editBtn: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  editText: { color: '#fff', fontSize: 10 }
});
