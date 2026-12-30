import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import Focusable from './Focusable';
import { POSTER_URL } from '../config';
import { colors, radius } from '../theme';

export default function MediaCard({ item, onPress, onEdit, onMore, width, selectable = false, selected = false, hasPreferredFocus = false }) {
  const poster = POSTER_URL(item);
  const icon = item.kind === 'video' ? 'movie-open-outline' : item.kind === 'image' ? 'image-outline' : 'music-note';
  return (
    <Focusable
      style={[styles.card, width ? { width } : null, selected && styles.cardSelected]}
      focusStyle={styles.cardFocus}
      onPress={onPress}
      onLongPress={onMore}
      hasTVPreferredFocus={hasPreferredFocus}
      accessibilityRole="button"
      accessibilityState={selectable ? { selected } : undefined}
      accessibilityLabel={selectable ? `${selected ? 'Unselect' : 'Select'} ${item.title || ''}` : undefined}
    >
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
        {selectable && (
          <View style={[styles.selectMark, selected && styles.selectMarkOn]}>
            {selected ? <Ionicons name="checkmark" size={15} color="#fff" /> : null}
          </View>
        )}
        {onEdit && !selectable && (
          <Focusable style={styles.editBtn} onPress={onEdit} hitSlop={8}>
            <MaterialCommunityIcons name="pencil-outline" size={13} color="#fff" />
          </Focusable>
        )}
      </View>
      <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.sub} numberOfLines={1}>
        {[item.singer, item.album].filter(Boolean).join(' · ') || 'No metadata'}
      </Text>
    </Focusable>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%', marginBottom: 18, borderRadius: radius.md },
  cardSelected: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  cardFocus: { borderColor: colors.accent, transform: [{ scale: 1.04 }], zIndex: 5 },
  selectMark: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(11,12,16,0.72)',
    alignItems: 'center', justifyContent: 'center'
  },
  selectMarkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  posterWrap: { position: 'relative' },
  poster: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surface2 },
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2 },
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
