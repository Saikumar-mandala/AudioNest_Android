import { Platform, useWindowDimensions } from 'react-native';

// Shared layout values for phones, tablets, landscape screens and Android TV.
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isTV = Platform.isTV === true;
  const isLandscape = width > height;
  const isWide = width >= 760;
  const columns = width >= 1400 ? 6 : width >= 1100 ? 5 : width >= 820 ? 4 : width >= 640 ? 3 : 2;
  const gutter = isWide ? 18 : 12;
  // Limit content width on very wide TV screens so items stay readable.
  const contentWidth = Math.min(width, 1440);
  return { width, height, isTV, isLandscape, isWide, columns, gutter, contentWidth };
}
