import React, { useState } from 'react';
import { View, Text, Pressable, Modal, FlatList, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Focusable from './Focusable';
import { colors, radius } from '../theme';

export default function Select({ value, onChange, options = [], placeholder = 'Select', style }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => String(o.value) === String(value));
  const selectedIndex = options.findIndex((o) => String(o.value) === String(value));
  // Open with focus on the current value, or on the first option.
  const firstFocusIndex = selectedIndex >= 0 ? selectedIndex : 0;
  return (
    <View style={style}>
      <Focusable style={styles.trigger} onPress={() => setOpen(true)}>
        <Text style={styles.triggerText} numberOfLines={1}>{selected ? selected.label : placeholder}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.muted} />
      </Focusable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            focusable={false}
            accessible={false}
          />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{placeholder}</Text>
            <FlatList
              data={options}
              keyExtractor={(o, i) => String(o.value) + i}
              showsVerticalScrollIndicator={false}
              renderItem={({ item, index }) => {
                const active = String(item.value) === String(value);
                return (
                  <Focusable
                    style={[styles.option, active && styles.optionActive]}
                    hasTVPreferredFocus={index === firstFocusIndex}
                    onPress={() => { onChange(item.value); setOpen(false); }}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{item.label}</Text>
                    {active ? <Ionicons name="checkmark" size={18} color={colors.accent} /> : null}
                  </Focusable>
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
  trigger: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    backgroundColor: colors.surface2, borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 11,
    borderWidth: 1, borderColor: colors.border, minWidth: 160
  },
  triggerText: { color: colors.text, fontSize: 13, fontWeight: '600', flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: colors.surface, borderRadius: radius.lg, maxHeight: '65%', width: '100%', maxWidth: 520, alignSelf: 'center', padding: 10, borderWidth: 1, borderColor: colors.border },
  sheetTitle: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 10, paddingVertical: 8 },
  option: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 11, paddingHorizontal: 12, borderRadius: radius.sm, marginBottom: 2
  },
  optionActive: { backgroundColor: colors.accentSoft },
  optionText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  optionTextActive: { color: colors.text }
});
