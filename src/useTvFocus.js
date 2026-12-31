import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

// True on Android TV while this screen is the active route.
// Use it with hasTVPreferredFocus so the remote gets focus again every time
// the user comes back to the screen (for example after the player closes).
export function useTvFocused() {
  const isTV = Platform.isTV === true;
  const [focused, setFocused] = useState(isTV);
  useFocusEffect(
    useCallback(() => {
      if (!isTV) return undefined;
      setFocused(true);
      return () => setFocused(false);
    }, [isTV])
  );
  return isTV && focused;
}
