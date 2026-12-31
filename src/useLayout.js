import { Platform, useWindowDimensions } from 'react-native';

// Shared layout values for phones, tablets, landscape screens and Android TV.
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isTV = Platform.isTV === true;
  const isLandscape = width > height;
  const isWide = width >= 760;
  const gutter = isWide ? 18 : 12;
  // Limit content width on very wide TV screens so items stay readable.
  const contentWidth = Math.min(width, 1440);
  const gap = 14;
  // Use a compact card target so more items fit on wide screens and TVs.
  const targetCard = width >= 640 ? 140 : 160;
  const columns = Math.max(2, Math.floor((contentWidth - 32 + gap) / (targetCard + gap)));
  return { width, height, isTV, isLandscape, isWide, columns, gutter, gap, contentWidth };
}
