import React from 'react';
import { View, Text, Image, StyleSheet, Platform } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import Focusable from './Focusable';
import { POSTER_URL } from '../config';
import { colors, radius } from '../theme';

export default function MediaCard({ item, onPress, onEdit, onMore, width, selectable = false, selected = false, hasPreferredFocus = false, isTV = false }) {
  const poster = POSTER_URL(item);
  const icon = item.kind === 'video' ? 'movie-open-outline' : item.kind === 'image' ? 'image-outline' : 'music-note';
  return (
    <Focusable
      style={[styles.card, isTV && styles.cardTV, width ? { width } : null, selected && styles.cardSelected]}
      focusStyle={[styles.cardFocus, isTV && styles.cardFocusTV]}
      onPress={onPress}
      onLongPress={onMore}
      hasTVPreferredFocus={hasPreferredFocus}
      accessibilityRole="button"
      accessibilityState={selectable ? { selected } : undefined}
      accessibilityLabel={selectable ? `${selected ? 'Unselect' : 'Select'} ${item.title || ''}` : undefined}
    >
      <View style={styles.posterWrap}>
        {poster ? (
          <Image source={{ uri: poster }} style={[styles.poster, isTV && styles.posterTV]} resizeMode="cover" />
        ) : (
          <View style={[styles.poster, isTV && styles.posterTV, styles.fallback]}>
            <MaterialCommunityIcons name={icon} size={isTV ? 34 : 42} color={colors.muted} />
          </View>
        )}
        <View style={[styles.badge, isTV && styles.badgeTV]}>
          <Ionicons name={item.kind === 'video' ? 'videocam' : item.kind === 'image' ? 'image' : 'musical-notes'} size={isTV ? 11 : 12} color="#fff" />
        </View>
        {selectable && (
          <View style={[styles.selectMark, isTV && styles.selectMarkTV, selected && styles.selectMarkOn]}>
            {selected ? <Ionicons name="checkmark" size={isTV ? 13 : 15} color="#fff" /> : null}
          </View>
        )}
        {/* On TV the small edit button is a nested focus target, so the remote
            skips it. Edit from the player screen instead. */}
        {onEdit && !selectable && !Platform.isTV && (
          <Focusable style={styles.editBtn} onPress={onEdit} hitSlop={8}>
            <MaterialCommunityIcons name="pencil-outline" size={13} color="#fff" />
          </Focusable>
        )}
      </View>
      <Text style={[styles.title, isTV && styles.titleTV]} numberOfLines={1}>{item.title}</Text>
      <Text style={[styles.sub, isTV && styles.subTV]} numberOfLines={1}>
        {[item.singer, item.album].filter(Boolean).join(' · ') || 'No metadata'}
      </Text>
    </Focusable>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%', marginBottom: 18, borderRadius: radius.md },
  cardTV: { marginBottom: 12, borderRadius: radius.sm },
  cardSelected: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  cardFocus: { borderColor: colors.accent, transform: [{ scale: 1.04 }], zIndex: 5 },
  cardFocusTV: { transform: [{ scale: 1.03 }] },
  selectMark: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(11,12,16,0.72)',
    alignItems: 'center', justifyContent: 'center'
  },
  selectMarkTV: { top: 6, right: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  selectMarkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  posterWrap: { position: 'relative' },
  poster: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surface2 },
  // On TV the cards are narrower, so a shorter thumbnail and tighter text keep
  // rows balanced and stop the poster from looking too tall.
  posterTV: { aspectRatio: 4 / 3, borderRadius: radius.sm },
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2 },
  badge: {
    position: 'absolute', left: 8, bottom: 8,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(11,12,16,0.72)',
    alignItems: 'center', justifyContent: 'center'
  },
  badgeTV: { left: 6, bottom: 6, width: 22, height: 22, borderRadius: 11 },
  title: { color: colors.text, fontWeight: '700', marginTop: 8, fontSize: 14 },
  titleTV: { marginTop: 5, fontSize: 13, lineHeight: 17 },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  subTV: { fontSize: 11, marginTop: 1 },
  editBtn: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(11,12,16,0.72)',
    alignItems: 'center', justifyContent: 'center'
  }
});
