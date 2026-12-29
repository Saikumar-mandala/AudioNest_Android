import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';

// Drop-in replacement for TouchableOpacity that shows a clear focus ring
// when the user moves with a TV remote or keyboard.
// Extra props: focusStyle (merged when focused) and hasTVPreferredFocus.
export default function Focusable({
  children,
  style,
  focusStyle,
  onPress,
  disabled,
  activeOpacity, // accepted for compatibility with TouchableOpacity, not used
  hasTVPreferredFocus,
  ...rest
}) {
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPress={onPress}
      focusable={!disabled}
      hasTVPreferredFocus={hasTVPreferredFocus}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && styles.pressed,
        state.focused && [styles.focus, focusStyle]
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  focus: {
    borderWidth: 2,
    borderColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10
  }
});
