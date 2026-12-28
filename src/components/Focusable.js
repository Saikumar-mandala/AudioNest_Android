import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

// A Pressable that shows a visible focus ring on TV (and hover on web).
export default function Focusable({ children, style, focusStyle, onPress, disabled, ...rest }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        (state.focused || focused) && (focusStyle || styles.focus)
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  focus: { borderWidth: 2, borderColor: '#7c3aed' }
});
