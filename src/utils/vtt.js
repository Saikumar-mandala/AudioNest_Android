// WebVTT helpers for external subtitle files (.vtt).
// expo-video can only show subtitle tracks that are inside the video file,
// so the app fetches the .vtt from the backend and draws the active line
// over the video itself.

function parseTimestamp(raw) {
  // Accepts "hh:mm:ss.mmm", "mm:ss.mmm" and "," as the decimal mark.
  const m = String(raw || '').trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = m[4] ? Number(m[4].padEnd(3, '0')) : 0;
  return h * 3600 + min * 60 + sec + ms / 1000;
}

function cleanText(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, '') // <v Speaker>, <b>, <c.class>, timestamps...
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

/**
 * Parses WebVTT text into sorted cues: [{ start, end, text }].
 * Bad blocks are skipped, so one broken cue does not hide the others.
 */
export function parseVtt(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = text.split(/\n{2,}/);
  const cues = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    if (!lines.length) continue;
    if (/^WEBVTT/i.test(lines[0]) || /^(NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;
    const arrowAt = lines.findIndex((l) => l.includes('-->'));
    if (arrowAt === -1) continue;
    const [startRaw, endRaw] = lines[arrowAt].split('-->');
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(String(endRaw || '').trim().split(/\s+/)[0]);
    if (start == null || end == null || end <= start) continue;
    const body = cleanText(lines.slice(arrowAt + 1).join('\n'));
    if (!body) continue;
    cues.push({ start, end, text: body });
  }
  cues.sort((a, b) => a.start - b.start);
  return cues;
}

/** Returns the cue that is active at the given time (seconds), or null. */
export function cueAt(cues, time) {
  if (!cues || !cues.length) return null;
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cues[mid];
    if (time < c.start) hi = mid - 1;
    else if (time >= c.end) lo = mid + 1;
    else return c;
  }
  return null;
}
