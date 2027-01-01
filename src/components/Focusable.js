import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Platform } from 'react-native';
import { colors } from '../theme';

// Drop-in replacement for TouchableOpacity that shows a clear focus ring
// when the user moves with a TV remote or keyboard.
// Pressable on native does not report "focused" in its style state, so we
// track focus here with onFocus/onBlur.
// Extra props: focusStyle (merged when focused) and hasTVPreferredFocus.
export default function Focusable({
  children,
  style,
  focusStyle,
  onPress,
  onFocus,
  onBlur,
  disabled,
  activeOpacity, // accepted for compatibility with TouchableOpacity, not used
  hasTVPreferredFocus,
  accessible,
  ...rest
}) {
  const [focused, setFocused] = useState(false);

  const handleFocus = useCallback((e) => {
    setFocused(true);
    if (onFocus) onFocus(e);
  }, [onFocus]);

  const handleBlur = useCallback((e) => {
    setFocused(false);
    if (onBlur) onBlur(e);
  }, [onBlur]);

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      // Pressable sets accessible=true by default, and on Android that also
      // makes disabled controls focusable with a TV remote. Turn it off while
      // disabled so the remote skips the control.
      accessible={disabled ? false : accessible}
      focusable={!disabled}
      hasTVPreferredFocus={Platform.isTV && hasTVPreferredFocus ? true : undefined}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && styles.pressed,
        focused && [styles.focus, focusStyle]
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  // A white ring plus accent glow is visible on every background,
  // including the accent-colored play button.
  focus: {
    outlineWidth: 3,
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: 2,
    transform: [{ scale: 1.03 }],
    shadowColor: colors.accent,
    shadowOpacity: 0.95,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12
  }
});
