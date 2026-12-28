import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, FlatList, StyleSheet } from 'react-native';

export default function Select({ value, onChange, options = [], placeholder = 'Select', style }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => String(o.value) === String(value));
  return (
    <View style={style}>
      <TouchableOpacity style={styles.trigger} onPress={() => setOpen(true)}>
        <Text style={styles.triggerText}>{selected ? selected.label : placeholder}</Text>
        <Text style={styles.chev}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <FlatList
              data={options}
              keyExtractor={(o, i) => String(o.value) + i}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.option, String(item.value) === String(value) && styles.optionActive]}
                  onPress={() => { onChange(item.value); setOpen(false); }}
                >
                  <Text style={[styles.optionText, String(item.value) === String(value) && styles.optionTextActive]}>{item.label}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1a1b20', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#2a2b31', minWidth: 120 },
  triggerText: { color: '#fff', fontSize: 13, flex: 1 },
  chev: { color: '#9ca3af', marginLeft: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#1a1b20', borderRadius: 12, maxHeight: '60%', padding: 8 },
  option: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8 },
  optionActive: { backgroundColor: '#7c3aed' },
  optionText: { color: '#fff', fontSize: 14 },
  optionTextActive: { fontWeight: '600' }
});
