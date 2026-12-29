import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

export default function MediaCard({ item, onPress, onEdit }) {
  const poster = item.posterSrc || item.posterUrl;
  const icon = item.kind === 'video' ? 'movie-open-outline' : item.kind === 'image' ? 'image-outline' : 'music-note';
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.posterWrap}>
        {poster ? (
          <Image source={{ uri: poster }} style={styles.poster} />
        ) : (
          <View style={[styles.poster, styles.fallback]}>
            <MaterialCommunityIcons name={icon} size={42} color={colors.muted} />
          </View>
        )}
        <View style={styles.badge}>
          <Ionicons name={item.kind === 'video' ? 'videocam' : item.kind === 'image' ? 'image' : 'musical-notes'} size={12} color="#fff" />
        </View>
        {onEdit && (
          <TouchableOpacity style={styles.editBtn} onPress={onEdit} hitSlop={8}>
            <MaterialCommunityIcons name="pencil-outline" size={13} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.sub} numberOfLines={1}>
        {[item.singer, item.album].filter(Boolean).join(' · ') || 'No metadata'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%', marginBottom: 18 },
  posterWrap: { position: 'relative' },
  poster: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surface2 },
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  badge: {
    position: 'absolute', left: 8, bottom: 8,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(11,12,16,0.72)',
    alignItems: 'center', justifyContent: 'center'
  },
  title: { color: colors.text, fontWeight: '700', marginTop: 8, fontSize: 14 },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  editBtn: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(11,12,16,0.72)',
    alignItems: 'center', justifyContent: 'center'
  }
});
