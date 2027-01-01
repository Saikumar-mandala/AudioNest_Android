import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Focusable from './Focusable';
import { colors, radius } from '../theme';

// Action sheet for one media item. Works with touch and with a TV remote,
// so the same actions are available without a long press.
export default function MediaMenuSheet({
  visible, item, onClose, onPlayNext, onAddToQueue, onAddToPlaylist, extra = []
}) {
  const insets = useSafeAreaInsets();
  if (!visible || !item) return null;
  const actions = [
    { key: 'next', label: 'Play next', icon: 'playlist-plus', onPress: onPlayNext },
    { key: 'queue', label: 'Add to queue', icon: 'playlist-play', onPress: onAddToQueue },
    { key: 'playlist', label: 'Add to playlist', icon: 'plus-box-multiple-outline', onPress: onAddToPlaylist },
    ...extra
  ].filter((a) => a && a.onPress);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} focusable={false} accessible={false} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>{item.title || 'Item'}</Text>
            <Focusable onPress={onClose} hitSlop={10} hasTVPreferredFocus>
              <Ionicons name="close" size={22} color={colors.muted} />
            </Focusable>
          </View>
          {actions.map((a) => (
            <Focusable
              key={a.key}
              style={styles.row}
              onPress={() => { onClose?.(); a.onPress?.(); }}
            >
              <MaterialCommunityIcons name={a.icon} size={20} color={colors.accent} />
              <Text style={styles.rowLabel}>{a.label}</Text>
            </Focusable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10, width: '100%', maxWidth: 620, alignSelf: 'center'
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderLight, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { color: colors.text, fontSize: 15, fontWeight: '600' }
});
