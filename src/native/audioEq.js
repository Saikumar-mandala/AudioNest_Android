// Bridge to the local Android equalizer module in modules/audio-eq.
// In Expo Go, on iOS and on the web the native module does not exist, so every
// call here is a safe no-op. The full equalizer needs the installed Android app.
let nativeModule = null;
try {
  // eslint-disable-next-line global-require
  const mod = require('../../modules/audio-eq');
  nativeModule = mod?.default || mod || null;
} catch {
  nativeModule = null;
}

// Frequencies (Hz) of the five bands, same as the web player.
export const EQ_BANDS = [60, 230, 910, 3600, 14000];
export const EQ_BAND_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'];
// Preset gains in dB, same as EQ_PRESETS in the web app.
export const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0],
  Bass: [6, 4, 1, 0, 0],
  Vocal: [-2, -1, 2, 4, 2],
  Rock: [4, 2, -1, 2, 4],
  Pop: [-1, 2, 3, 2, -1],
  Treble: [0, 0, 0, 3, 5]
};
export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;

export const audioEqAvailable = !!nativeModule;

export function eqGetInfo() {
  try {
    return nativeModule?.getInfo?.() || { supported: false };
  } catch {
    return { supported: false };
  }
}

export function eqSetEnabled(on) {
  try {
    nativeModule?.setEnabled?.(!!on);
  } catch {}
}

export function eqSetBands(db) {
  if (!Array.isArray(db)) return;
  try {
    nativeModule?.setBands?.(db.map((v) => Number(v) || 0));
  } catch {}
}

export function eqRescan() {
  try {
    nativeModule?.rescan?.();
  } catch {}
}

export function eqSetNormalize(on) {
  try {
    nativeModule?.setNormalize?.(!!on);
  } catch {}
}

// Tell Android that a TV seek bar has focus, so D-pad left/right seeks.
export function setSeekFocused(on) {
  try {
    nativeModule?.setSeekFocused?.(!!on);
  } catch {}
}

// Make a poster image from a local audio or video file. Returns a file path or null.
export function createMediaPoster(uri) {
  if (!uri) return null;
  try {
    const path = nativeModule?.createPoster?.(String(uri));
    if (path && typeof path === 'string') {
      return path.startsWith('file://') ? path : `file://${path}`;
    }
  } catch {}
  return null;
}
