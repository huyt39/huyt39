import crypto from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_400_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = path.join(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ─────────────────────────────────────────────────────────────
// 5x7 Pixel Font (supports A-Z, 0-9, space, and common symbols)
// ─────────────────────────────────────────────────────────────
const PIXEL_FONT_5X7 = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function seededRand(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(a, b, t) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/**
 * Generates 7 portrait shades from the mode palette, flipped between light & dark
 * so a face always reads naturally (ink-on-paper in light mode, highlights-on-dark in dark mode).
 */
function buildPortraitShades(palette, mode) {
  const [, s1, s2, s3, s4] = palette.squares;
  // Base light-mode scale: index 0 = brightest pixel (skin highlight), index 6 = darkest pixel (hair/eyes)
  if (mode === 'light') {
    const lightest = mixHex(palette.card, s1, 0.55);
    const darkest = mixHex(s4, '#1E0B0C', 0.28);
    return [
      lightest,
      s1,
      mixHex(s1, s2, 0.58),
      s2,
      s3,
      s4,
      darkest,
    ];
  }
  // Dark mode: flipped so bright skin reads bright coral-red and dark hair/eyes stay deep burgundy
  const darkest = mixHex(palette.card, s1, 0.65);
  const lightest = mixHex(s4, palette.text, 0.45);
  return [
    lightest, // brightest skin highlight
    s4,       // warm bright highlight
    s3,       // mid-bright accent
    s2,       // midtone
    mixHex(s1, s2, 0.45),
    s1,       // dark red
    darkest,  // deepest hair / pupils / glasses
  ];
}

function buildLanguagePalette(palette, mode) {
  const [, s1, s2, s3, s4] = palette.squares;
  if (mode === 'light') {
    return [
      s4,
      s3,
      s2,
      mixHex(s2, s1, 0.55),
      s1,
      mixHex(palette.border, palette.secondary, 0.35),
    ];
  }
  return [
    s4,
    s3,
    s2,
    mixHex(s2, s1, 0.48),
    s1,
    mixHex(palette.border, palette.secondary, 0.45),
  ];
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function formatDateRange(start, end) {
  if (!start || !end) return '—';
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  if (s.getUTCFullYear() !== e.getUTCFullYear()) {
    return `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()}, ${s.getUTCFullYear()} – ${MONTHS[e.getUTCMonth()]} ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
  }
  return `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()} – ${MONTHS[e.getUTCMonth()]} ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
}

function wrapText(text, maxChars, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (line.length + 1 + word.length <= maxChars) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  const usedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(usedWords).join(' ');
  if (remaining) {
    if (remaining.length <= maxChars) {
      lines.push(remaining);
    } else {
      lines.push(`${remaining.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`);
    }
  }
  return lines.slice(0, maxLines);
}

// Deterministic rounding so waffle chart ALWAYS sums to exactly 100 squares
function allocateSquares(items, total = 100) {
  const raw = items.map((item, idx) => ({
    ...item,
    idx,
    exact: (item.percent / 100) * total,
    floor: Math.floor((item.percent / 100) * total),
  }));
  // Re-normalize in case percentages don't sum strictly to 100
  const sumPct = items.reduce((s, i) => s + i.percent, 0);
  if (sumPct > 0) {
    for (const r of raw) {
      r.exact = (r.percent / sumPct) * total;
      r.floor = Math.floor(r.exact);
    }
  }
  let used = raw.reduce((s, r) => s + r.floor, 0);
  const byRem = [...raw].sort((a, b) => (b.exact - b.floor) - (a.exact - a.floor));
  let k = 0;
  while (used < total && byRem.length > 0) {
    byRem[k % byRem.length].floor += 1;
    used += 1;
    k += 1;
  }
  return raw.map((r) => ({ ...r, squares: r.floor }));
}

// ─────────────────────────────────────────────────────────────
// Sample Data (only used when profile/data/github.json is absent)
// ─────────────────────────────────────────────────────────────
function buildSampleData(username) {
  const rand = seededRand(`sample-calendar-${username}`);
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  // Start on the Sunday 52 weeks ago
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (52 * 7 + start.getUTCDay()));

  const weeks = [];
  const allDays = [];
  const cur = new Date(start);
  let week = [];
  let idx = 0;

  while (cur <= end) {
    const iso = cur.toISOString().slice(0, 10);
    // Create a clean realistic longest streak window around weeks 30..33
    const inLongest = idx >= 210 && idx <= 233;
    const inCurrent = (end - cur) / 86400000 <= 5;
    let count = 0;
    if (inLongest) {
      count = 2 + Math.floor(rand() * 9);
    } else if (inCurrent) {
      count = 1 + Math.floor(rand() * 5);
    } else {
      const r = rand();
      if (r > 0.62) count = 1 + Math.floor(rand() * 2);
      if (r > 0.8) count = 3 + Math.floor(rand() * 4);
      if (r > 0.93) count = 7 + Math.floor(rand() * 6);
    }
    const level =
      count === 0 ? 'NONE' :
      count <= 2 ? 'FIRST_QUARTILE' :
      count <= 4 ? 'SECOND_QUARTILE' :
      count <= 7 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';

    const day = { date: iso, contributionCount: count, contributionLevel: level };
    week.push(day);
    allDays.push(day);
    if (week.length === 7) {
      weeks.push({ contributionDays: week });
      week = [];
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
    idx += 1;
  }
  if (week.length) weeks.push({ contributionDays: week });

  // Compute streaks honestly from the sample calendar
  let total = 0;
  let longest = { count: 0, start: null, end: null };
  let runCount = 0;
  let runStart = null;
  for (const d of allDays) {
    total += d.contributionCount;
    if (d.contributionCount > 0) {
      if (runCount === 0) runStart = d.date;
      runCount += 1;
      if (runCount >= longest.count) longest = { count: runCount, start: runStart, end: d.date };
    } else {
      runCount = 0;
      runStart = null;
    }
  }
  let current = { count: 0, start: null, end: null };
  let ci = allDays.length - 1;
  if (ci >= 0 && allDays[ci].contributionCount > 0) {
    const cEnd = allDays[ci].date;
    let cStart = cEnd;
    let cCount = 0;
    while (ci >= 0 && allDays[ci].contributionCount > 0) {
      cStart = allDays[ci].date;
      cCount += 1;
      ci -= 1;
    }
    current = { count: cCount, start: cStart, end: cEnd };
  }

  return {
    source: 'sample',
    username,
    fetchedAt: null,
    stats: {
      commits: 642,
      pullRequests: 28,
      issues: 14,
      stars: 19,
      repos: 24,
      followers: 15,
    },
    languages: [
      { name: 'Python', percent: 44, size: 4400 },
      { name: 'TypeScript', percent: 24, size: 2400 },
      { name: 'JavaScript', percent: 17, size: 1700 },
      { name: 'HTML / CSS', percent: 9, size: 900 },
      { name: 'Java', percent: 6, size: 600 },
    ],
    streaks: { total, current, longest },
    calendar: { totalContributions: total, weeks },
  };
}

async function loadData(username) {
  if (existsSync(DATA_PATH)) {
    const parsed = JSON.parse(await readFile(DATA_PATH, 'utf8'));
    if (parsed && parsed.stats && parsed.calendar) {
      return { ...parsed, source: 'github' };
    }
  }
  return buildSampleData(username);
}

// ─────────────────────────────────────────────────────────────
// Font Subsetting (JetBrains Mono woff2 base64 per card)
// ─────────────────────────────────────────────────────────────
const fontCache = new Map();
const fontBuffers = {
  400: await readFile(FONT_400_PATH),
  700: await readFile(FONT_700_PATH),
};

async function buildFontCss(textFor400, textFor700 = '') {
  const uniq = (s) => [...new Set(String(s || '') + ' ')].sort().join('');
  const c400 = uniq(textFor400);
  const c700 = textFor700 ? uniq(textFor700) : '';

  const getDataUri = async (weight, chars) => {
    const key = `${weight}:${chars}`;
    if (!fontCache.has(key)) {
      const sub = await subsetFont(fontBuffers[weight], chars, { targetFormat: 'woff2' });
      fontCache.set(key, sub.toString('base64'));
    }
    return fontCache.get(key);
  };

  let css = '';
  const b400 = await getDataUri(400, c400);
  css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,${b400}) format('woff2');}`;
  if (c700) {
    const b700 = await getDataUri(700, c700);
    css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;font-display:block;src:url(data:font/woff2;base64,${b700}) format('woff2');}`;
  }
  return css;
}

// ─────────────────────────────────────────────────────────────
// Icons (simple-icons with crisp custom line-icon fallbacks)
// ─────────────────────────────────────────────────────────────
const CUSTOM_LINE_ICONS = {
  linkedin: {
    viewBox: '0 0 24 24',
    body: `<rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="7.6" cy="7.9" r="1.4" fill="currentColor"/><path d="M7.6 11v6.2M12 17.2v-6.2M12 13.6c0-1.7 1.1-2.8 2.6-2.8s2.4 1.1 2.4 2.8v3.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  mail: {
    viewBox: '0 0 24 24',
    body: `<rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 6.5l8.5 6.3 8.5-6.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  globe: {
    viewBox: '0 0 24 24',
    body: `<circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="12" cy="12" rx="4.2" ry="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  },
  code: {
    viewBox: '0 0 24 24',
    body: `<path d="M8.5 7.5L3.5 12l5 4.5M15.5 7.5l5 4.5-5 4.5M13.5 5.5l-3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
};

function resolveIcon(slug) {
  if (!slug) return CUSTOM_LINE_ICONS.code;
  const clean = String(slug).toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = `si${clean.charAt(0).toUpperCase()}${clean.slice(1)}`;
  const si = simpleIcons[key];
  if (si?.path) {
    return { viewBox: '0 0 24 24', body: `<path d="${si.path}" fill="currentColor"/>` };
  }
  if (clean === 'email') return CUSTOM_LINE_ICONS.mail;
  if (clean === 'website' || clean === 'web') return CUSTOM_LINE_ICONS.globe;
  if (CUSTOM_LINE_ICONS[clean]) return CUSTOM_LINE_ICONS[clean];
  return CUSTOM_LINE_ICONS.code;
}

function renderIconSvg(slug, x, y, size, color) {
  const icon = resolveIcon(slug);
  const body = icon.body.replaceAll('currentColor', color);
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${icon.viewBox}">${body}</svg>`;
}

// ─────────────────────────────────────────────────────────────
// Photo -> 40x40 Portrait Matrix (auto face-centered crop)
// ─────────────────────────────────────────────────────────────
async function loadPortraitGrid(photoRelPath) {
  const candidates = [
    path.resolve(ROOT, photoRelPath),
    path.resolve(__dirname, photoRelPath),
  ];
  const photoPath = candidates.find((p) => existsSync(p));
  if (!photoPath) {
    return null;
  }

  const raw = await sharp(photoPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = raw;
  const { width: w, height: h } = info;

  // Detect whether image has meaningful transparency
  let transparentCount = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 40) transparentCount += 1;
  }
  const hasAlphaBg = transparentCount / (w * h) > 0.08;

  // Corner color estimate for opaque plain backgrounds
  const sampleCorner = (cx, cy) => {
    const idx = (cy * w + cx) * 4;
    return [data[idx], data[idx + 1], data[idx + 2]];
  };
  const corners = [
    sampleCorner(2, 2),
    sampleCorner(w - 3, 2),
    sampleCorner(2, h - 3),
    sampleCorner(w - 3, h - 3),
  ];
  const bgRgb = [0, 1, 2].map((c) => Math.round(corners.reduce((s, p) => s + p[c], 0) / 4));

  const isBackground = (r, g, b, a) => {
    if (hasAlphaBg) return a < 50;
    const dist = Math.hypot(r - bgRgb[0], g - bgRgb[1], b - bgRgb[2]);
    return dist < 24;
  };

  // Find bounding box of subject to crop tightly onto face & head
  let minY = h;
  let maxY = 0;
  for (let y = 0; y < h; y += 2) {
    let rowHasFg = false;
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * 4;
      if (!isBackground(data[idx], data[idx + 1], data[idx + 2], data[idx + 3])) {
        rowHasFg = true;
        break;
      }
    }
    if (rowHasFg) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  let extractOpts;
  if (minY < maxY && maxY - minY > 80) {
    // Focus on the upper 62% of the subject (head/face/neck) for portraits
    const subjectH = maxY - minY;
    const headEndY = Math.min(h, Math.round(minY + subjectH * 0.65));
    let headMinX = w;
    let headMaxX = 0;
    for (let y = minY; y < headEndY; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const idx = (y * w + x) * 4;
        if (!isBackground(data[idx], data[idx + 1], data[idx + 2], data[idx + 3])) {
          if (x < headMinX) headMinX = x;
          if (x > headMaxX) headMaxX = x;
        }
      }
    }
    const centerX = Math.round((headMinX + headMaxX) / 2);
    const cropSize = Math.min(w, h, Math.round((headEndY - minY) * 1.0));
    const top = Math.max(0, Math.min(h - cropSize, minY - Math.round(cropSize * 0.08)));
    const left = Math.max(0, Math.min(w - cropSize, centerX - Math.round(cropSize / 2)));
    extractOpts = { left, top, width: cropSize, height: cropSize };
  } else {
    const size = Math.min(w, h);
    extractOpts = {
      left: Math.round((w - size) / 2),
      top: Math.round((h - size) / 2),
      width: size,
      height: size,
    };
  }

  const N = 40;
  const gridRaw = await sharp(photoPath)
    .extract(extractOpts)
    .resize(N, N, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer();

  // Compute luminance values for foreground cells
  const cells = [];
  const fgLums = [];
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      const i = (r * N + c) * 4;
      const rr = gridRaw[i];
      const gg = gridRaw[i + 1];
      const bb = gridRaw[i + 2];
      const aa = gridRaw[i + 3];
      const bg = hasAlphaBg ? aa < 72 : isBackground(rr, gg, bb, aa);
      if (bg) {
        cells.push({ r, c, bg: true, lum: 0 });
      } else {
        const lum = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
        cells.push({ r, c, bg: false, lum });
        fgLums.push(lum);
      }
    }
  }

  fgLums.sort((a, b) => a - b);
  const pLow = fgLums[Math.floor(fgLums.length * 0.03)] ?? 0;
  const pHigh = fgLums[Math.floor(fgLums.length * 0.97)] ?? 255;
  const span = Math.max(1, pHigh - pLow);

  // Quantize into 7 shades: 0 = brightest (skin highlight), 6 = darkest (hair/eyes/glasses)
  return cells.map((cell) => {
    if (cell.bg) return { ...cell, shade: -1 };
    const norm = Math.max(0, Math.min(1, (cell.lum - pLow) / span));
    // Slight contrast curve to sharpen eyes/glasses/hair separation
    const curved = Math.pow(norm, 0.92);
    const shade = Math.min(6, Math.max(0, Math.floor((1 - curved) * 7)));
    return { ...cell, shade };
  });
}

// ─────────────────────────────────────────────────────────────
// Common SVG Shell
// ─────────────────────────────────────────────────────────────
function svgShell({ width, height, palette, title, fontCss, styles, body, extraDefs = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <defs>${extraDefs}</defs>
  <style>
    ${fontCss}
    svg, text { font-family: 'JetBrains Mono', monospace; }
    * { box-sizing: border-box; }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
    ${styles}
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="18" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function sampleBadge(x, y, palette, mode) {
  const bg = mode === 'light' ? '#F7E7DF' : '#261315';
  const stroke = palette.border;
  const fg = palette.secondary;
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="96" height="22" rx="6" fill="${bg}" stroke="${stroke}" stroke-width="1"/>
    <rect x="8" y="8" width="6" height="6" rx="1.5" fill="${palette.squares[3]}"/>
    <text x="19" y="14.5" font-size="10.5" fill="${fg}" font-weight="400">Sample data</text>
  </g>`;
}

// ─────────────────────────────────────────────────────────────
// Card 1: Header (1280 x 420)
// ─────────────────────────────────────────────────────────────
function buildNameGrid(rawName, cols = 48, rows = 11) {
  const upper = String(rawName || 'USER').toUpperCase().slice(0, 10);
  const glyphs = [...upper].map((ch) => PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' ']);
  const glyphWidth = glyphs.reduce((sum, g, i) => sum + g[0].length + (i < glyphs.length - 1 ? 1 : 0), 0);
  const targetCols = Math.max(cols, glyphWidth + 4);
  const startCol = Math.floor((targetCols - glyphWidth) / 2);
  const startRow = Math.floor((rows - 7) / 2);

  const litSet = new Set();
  let cx = startCol;
  for (const glyph of glyphs) {
    for (let r = 0; r < glyph.length; r += 1) {
      for (let c = 0; c < glyph[r].length; c += 1) {
        if (glyph[r][c] === '#') {
          litSet.add(`${startRow + r},${cx + c}`);
        }
      }
    }
    cx += glyph[0].length + 1;
  }

  return { cols: targetCols, rows, litSet, upper };
}

async function renderHeader(config, palette, mode, portraitGrid) {
  const W = 1280;
  const H = 420;
  const shades = buildPortraitShades(palette, mode);
  const emptySq = palette.squares[0];
  const eyebrow = `@${config.username}`;
  const role = config.role;
  const location = config.location;
  const footerMeta = `${config.username}.github.io`;

  const fontCss = await buildFontCss(
    `${eyebrow} ${role} ${location} github.com/${config.username} 0123456789`,
    `${role}`
  );

  // Left: 40x40 portrait grid
  const pX = 36;
  const pY = 30;
  const pPitch = 9;
  const pSize = 7.6;
  let portraitSvg = '';
  if (portraitGrid) {
    const rects = portraitGrid.map((cell) => {
      const x = (pX + cell.c * pPitch).toFixed(1);
      const y = (pY + cell.r * pPitch).toFixed(1);
      const delay = ((cell.r + cell.c) * 0.011).toFixed(3);
      if (cell.shade === -1) {
        return `<rect class="px-bg" x="${x}" y="${y}" width="${pSize}" height="${pSize}" rx="1.6" fill="${emptySq}" opacity="0.45"/>`;
      }
      return `<rect class="px-pop" x="${x}" y="${y}" width="${pSize}" height="${pSize}" rx="1.6" fill="${shades[cell.shade]}" style="animation-delay:${delay}s"/>`;
    });
    portraitSvg = `<g>${rects.join('')}</g>`;
  }

  // Right: 5x7 pixel font name on contribution square grid
  const grid = buildNameGrid(config.name, 48, 11);
  const gridMaxW = 776;
  const nPitch = Math.floor(gridMaxW / grid.cols);
  const nSize = Number((nPitch * 0.82).toFixed(2));
  const nRx = Number((nSize * 0.22).toFixed(2));
  const nX = 446 + Math.round((gridMaxW - grid.cols * nPitch) / 2);
  const nY = 92;

  const rand = seededRand(`header-name-${config.username}-${config.name}`);
  const nameRects = [];
  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) {
      const x = nX + c * nPitch;
      const y = nY + r * nPitch;
      const isLit = grid.litSet.has(`${r},${c}`);
      const rLevel = rand();
      const randColor =
        rLevel < 0.42 ? palette.squares[0] :
        rLevel < 0.68 ? palette.squares[1] :
        rLevel < 0.86 ? palette.squares[2] :
        rLevel < 0.95 ? palette.squares[3] : palette.squares[4];

      if (isLit) {
        // Light up left-to-right + subtle sweep pulse
        const litFill = mode === 'light' ? palette.squares[3] : palette.squares[4];
        const delay = (c * 0.022).toFixed(3);
        const sweepDelay = (c * 0.024).toFixed(3);
        nameRects.push(
          `<rect class="nm-on" x="${x}" y="${y}" width="${nSize}" height="${nSize}" rx="${nRx}" fill="${litFill}" style="--rand-fill:${randColor};animation-delay:${delay}s"/>` +
          `<rect class="nm-sheen" x="${x}" y="${y}" width="${nSize}" height="${nSize}" rx="${nRx}" fill="${mode === 'light' ? '#FFE4DF' : '#FFFFFF'}" opacity="0" style="animation-delay:${sweepDelay}s"/>`
        );
      } else {
        const bgEnd = mode === 'light' ? palette.squares[0] : palette.squares[0];
        const delay = (c * 0.016).toFixed(3);
        nameRects.push(
          `<rect class="nm-off" x="${x}" y="${y}" width="${nSize}" height="${nSize}" rx="${nRx}" fill="${bgEnd}" style="--rand-fill:${randColor};animation-delay:${delay}s"/>`
        );
      }
    }
  }

  // Subtle decorative divider row of squares under name grid
  const dividerSquares = [];
  for (let i = 0; i < 12; i += 1) {
    const c = i < 4 ? palette.squares[4 - i] : palette.squares[0];
    dividerSquares.push(`<rect x="${446 + i * 11}" y="276" width="8" height="8" rx="1.8" fill="${c}" opacity="${i < 4 ? 1 : 0.7}"/>`);
  }

  const cycle = '12.5s';
  const styles = `
    .px-pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: pxPop ${cycle} ease-in-out infinite;
    }
    @keyframes pxPop {
      0%, 84% { opacity: 1; transform: scale(1); }
      90%, 94% { opacity: 0.08; transform: scale(0.25); }
      98%, 100% { opacity: 1; transform: scale(1); }
    }
    .nm-on {
      transform-box: fill-box;
      transform-origin: center;
      animation: nmOn ${cycle} ease-in-out infinite;
    }
    @keyframes nmOn {
      0% { fill: var(--rand-fill); opacity: 0.9; transform: scale(0.92); }
      9% { fill: var(--rand-fill); opacity: 0.95; transform: scale(0.96); }
      16% { fill: ${mode === 'light' ? palette.squares[3] : palette.squares[4]}; opacity: 1; transform: scale(1.08); }
      20%, 86% { fill: ${mode === 'light' ? palette.squares[3] : palette.squares[4]}; opacity: 1; transform: scale(1); }
      92%, 97% { fill: var(--rand-fill); opacity: 0.75; transform: scale(0.9); }
      100% { fill: var(--rand-fill); opacity: 0.9; transform: scale(0.92); }
    }
    .nm-off {
      animation: nmOff ${cycle} ease-in-out infinite;
    }
    @keyframes nmOff {
      0%, 9% { fill: var(--rand-fill); opacity: 0.85; }
      17%, 86% { fill: ${palette.squares[0]}; opacity: ${mode === 'light' ? '0.62' : '0.78'}; }
      93%, 100% { fill: var(--rand-fill); opacity: 0.85; }
    }
    .nm-sheen {
      animation: nmSheen ${cycle} ease-in-out infinite;
    }
    @keyframes nmSheen {
      0%, 36% { opacity: 0; }
      41% { opacity: ${mode === 'light' ? '0.52' : '0.45'}; }
      46%, 62% { opacity: 0; }
      67% { opacity: ${mode === 'light' ? '0.32' : '0.28'}; }
      72%, 100% { opacity: 0; }
    }
    .hdr-meta {
      animation: hdrMeta ${cycle} ease-in-out infinite;
    }
    @keyframes hdrMeta {
      0%, 84% { opacity: 1; }
      90%, 95% { opacity: 0.15; }
      100% { opacity: 1; }
    }
  `;

  // Location pin made of crisp squares
  const locIcon = `
    <g transform="translate(446, 344)">
      <rect x="4" y="0" width="6" height="6" rx="1.2" fill="${palette.squares[3]}"/>
      <rect x="1" y="3" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="9" y="3" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="4" y="6" width="6" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="5" y="10" width="4" height="4" rx="1" fill="${palette.squares[4]}"/>
      <rect x="5.5" y="3.5" width="3" height="3" rx="0.7" fill="${palette.card}"/>
    </g>
  `;

  const body = `
    ${portraitSvg}
    <line x1="420" y1="36" x2="420" y2="384" stroke="${palette.border}" stroke-width="1" stroke-dasharray="4 6"/>
    <g class="hdr-meta">
      <rect x="446" y="54" width="10" height="10" rx="2" fill="${palette.squares[3]}"/>
      <text x="464" y="63.5" font-size="14" fill="${palette.secondary}">github.com/${esc(config.username)}</text>
      <text x="1222" y="63.5" font-size="12.5" fill="${palette.secondary}" text-anchor="end">${esc(eyebrow)}</text>
    </g>
    <g>${nameRects.join('')}</g>
    ${dividerSquares.join('')}
    <g class="hdr-meta">
      <text x="446" y="324" font-size="22" font-weight="700" fill="${palette.text}">${esc(role)}</text>
      ${locIcon}
      <text x="468" y="356" font-size="15" fill="${palette.secondary}">${esc(location)}</text>
    </g>
  `;

  // Ensure metadata text is clean and readable
  void footerMeta;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `${config.name} — ${role} (${location})`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 2: About — git log --graph (1280 wide)
// ─────────────────────────────────────────────────────────────
async function renderAbout(config, palette, mode) {
  const commits = (config.about || []).map((entry, idx) => ({
    ...entry,
    hash: shortHash(`${idx}:${entry.date}:${entry.message}`),
    isHead: idx === 0,
  }));

  const rowH = 68;
  const topH = 68;
  const padB = 34;
  const W = 1280;
  const H = topH + commits.length * rowH + padB;

  const text400 = `$ git log --graph --oneline --decorate main (HEAD -> main) ${commits.map((c) => `${c.hash} ${c.message} ${c.date}`).join(' ')}`;
  const text700 = `HEAD -> main ${commits.map((c) => c.hash).join(' ')} git log`;
  const fontCss = await buildFontCss(text400, text700);

  const lineX = 56;
  const firstY = topH + 34;
  const lastY = topH + (commits.length - 1) * rowH + 34;
  const branchLen = Math.max(1, lastY - firstY);

  const cycle = '12s';
  const styles = `
    .branch-line {
      stroke-dasharray: ${branchLen};
      stroke-dashoffset: 0;
      animation: drawBranch ${cycle} ease-in-out infinite;
    }
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${branchLen}; }
      22%, 86% { stroke-dashoffset: 0; }
      94%, 100% { stroke-dashoffset: ${branchLen}; }
    }
    .commit-row {
      animation: commitIn ${cycle} ease-in-out infinite;
    }
    @keyframes commitIn {
      0% { opacity: 0; transform: translateX(-10px); }
      10%, 86% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(8px); }
    }
    .commit-node {
      transform-box: fill-box;
      transform-origin: center;
      animation: nodePop ${cycle} ease-in-out infinite;
    }
    @keyframes nodePop {
      0% { opacity: 0; transform: scale(0.2); }
      9%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.2); }
    }
    .cursor-blink {
      animation: blink 1.1s steps(2, start) infinite;
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.15; }
    }
  `;

  const rows = commits.map((c, idx) => {
    const cy = topH + idx * rowH + 34;
    const delay = (idx * 0.28).toFixed(2);
    const nodeFill = c.isHead ? palette.squares[3] : palette.squares[1];
    const nodeStroke = c.isHead ? palette.squares[4] : palette.squares[3];
    const hashColor = c.isHead ? palette.squares[3] : palette.squares[2];
    const headPillW = 132;
    const msgX = c.isHead ? 186 + headPillW + 14 : 186;
    const maxMsgChars = c.isHead ? 72 : 84;
    const wrapped = wrapText(c.message, maxMsgChars, 2);

    const msgSvg = wrapped.length === 1
      ? `<text x="${msgX}" y="${cy + 5.5}" font-size="15.5" fill="${palette.text}">${esc(wrapped[0])}</text>`
      : `<text x="${msgX}" y="${cy - 4}" font-size="14.5" fill="${palette.text}">${esc(wrapped[0])}</text>` +
        `<text x="${msgX}" y="${cy + 16}" font-size="14.5" fill="${palette.text}">${esc(wrapped[1])}</text>`;

    const headBadge = c.isHead
      ? `<rect x="182" y="${cy - 12}" width="${headPillW}" height="24" rx="6" fill="${mode === 'light' ? '#FBE0DC' : '#3A0E12'}" stroke="${palette.squares[3]}" stroke-width="1"/>` +
        `<text x="${182 + headPillW / 2}" y="${cy + 4.5}" font-size="12" font-weight="700" fill="${palette.squares[3]}" text-anchor="middle">(HEAD -&gt; main)</text>`
      : '';

    const divider = idx < commits.length - 1
      ? `<line x1="86" y1="${cy + 34}" x2="1240" y2="${cy + 34}" stroke="${palette.border}" stroke-width="1" opacity="0.6"/>`
      : '';

    return `
      <g class="commit-row" style="animation-delay:${delay}s">
        ${divider}
        <text x="86" y="${cy + 5.5}" font-size="15" font-weight="700" fill="${hashColor}">${c.hash}</text>
        ${headBadge}
        ${msgSvg}
        <rect x="1126" y="${cy - 11}" width="114" height="22" rx="5" fill="${palette.squares[0]}"/>
        <text x="1183" y="${cy + 4.2}" font-size="12" fill="${palette.secondary}" text-anchor="middle">${esc(c.date)}</text>
      </g>
      <rect class="commit-node" x="${lineX - 9}" y="${cy - 9}" width="18" height="18" rx="4" fill="${nodeFill}" stroke="${nodeStroke}" stroke-width="2" style="animation-delay:${delay}s"/>
      ${c.isHead ? `<rect class="commit-node" x="${lineX - 3.5}" y="${cy - 3.5}" width="7" height="7" rx="1.5" fill="${palette.card}" style="animation-delay:${delay}s"/>` : ''}
    `;
  });

  const body = `
    <g>
      <rect x="34" y="24" width="12" height="12" rx="3" fill="${palette.squares[4]}"/>
      <rect x="52" y="24" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <rect x="70" y="24" width="12" height="12" rx="3" fill="${palette.squares[2]}"/>
      <text x="100" y="35" font-size="14" fill="${palette.secondary}">$ <tspan font-weight="700" fill="${palette.text}">git log</tspan> --graph --oneline --decorate</text>
      <rect class="cursor-blink" x="432" y="22" width="9" height="16" rx="1.5" fill="${palette.squares[3]}"/>
      <rect x="1164" y="19" width="76" height="24" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
      <text x="1202" y="35.5" font-size="12" font-weight="700" fill="${palette.text}" text-anchor="middle">main</text>
      <line x1="28" y1="54" x2="1252" y2="54" stroke="${palette.border}" stroke-width="1"/>
    </g>
    <line class="branch-line" x1="${lineX}" y1="${firstY}" x2="${lineX}" y2="${lastY}" stroke="${palette.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rows.join('')}
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `About ${config.name} — git log`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 3: Stack — 8 square tiles per row (1280 wide)
// ─────────────────────────────────────────────────────────────
async function renderStack(config, palette, mode) {
  const items = config.stack || [];
  const cols = 8;
  const rowsCount = Math.ceil(items.length / cols);
  const W = 1280;
  const tile = 132;
  const gap = 16;
  const startX = Math.round((W - (cols * tile + (cols - 1) * gap)) / 2);
  const startY = 78;
  const H = startY + rowsCount * tile + (rowsCount - 1) * gap + 36;

  const text400 = `$ ls ./stack ${items.length} tools ${items.map((i) => i.name).join(' ')}`;
  const fontCss = await buildFontCss(text400, 'STACK');

  const cycle = '12s';
  const styles = `
    .tile-flip {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip ${cycle} cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
      9%, 85% { opacity: 1; transform: scaleX(1) scaleY(1); }
      92%, 100% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
    }
  `;

  const tileBg = mode === 'light' ? '#F5EAE2' : '#1E1012';
  const iconColor = mode === 'light' ? palette.squares[4] : palette.squares[4];

  const tiles = items.map((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (tile + gap);
    const y = startY + r * (tile + gap);
    const delay = (idx * 0.06).toFixed(2);
    const nameSize = item.name.length > 11 ? 11.5 : 13;
    const accentDot = palette.squares[(idx % 4) + 1];

    return `<g class="tile-flip" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="14" fill="${tileBg}" stroke="${palette.border}" stroke-width="1.2"/>
      <rect x="${x + tile - 18}" y="${y + 12}" width="6" height="6" rx="1.5" fill="${accentDot}"/>
      ${renderIconSvg(item.icon || item.name, x + Math.round((tile - 42) / 2), y + 32, 42, idx % 2 === 0 ? palette.text : iconColor)}
      <text x="${x + tile / 2}" y="${y + tile - 24}" font-size="${nameSize}" fill="${palette.text}" text-anchor="middle">${esc(item.name)}</text>
    </g>`;
  });

  const body = `
    <g>
      <rect x="56" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <text x="78" y="39.5" font-size="16" font-weight="700" fill="${palette.text}">STACK</text>
      <text x="150" y="39.5" font-size="13.5" fill="${palette.secondary}">$ ls ./stack</text>
      <text x="1224" y="39.5" font-size="13" fill="${palette.secondary}" text-anchor="end">${items.length} tools</text>
      <line x1="56" y1="56" x2="1224" y2="56" stroke="${palette.border}" stroke-width="1"/>
    </g>
    ${tiles.join('')}
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `Tech Stack (${items.length} tools)`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 4: Stats — log-scale stacked square towers (630 x 390)
// ─────────────────────────────────────────────────────────────
async function renderStats(data, palette, mode) {
  const W = 630;
  const H = 390;
  const s = data.stats;
  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.pullRequests },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos },
  ];

  const isSample = data.source !== 'github';
  const text400 = `STATS Commits PRs Issues Stars Repos Sample data followers 0123456789,`;
  const text700 = `STATS ${metrics.map((m) => formatNumber(m.value)).join(' ')} ${formatNumber(s.followers)}`;
  const fontCss = await buildFontCss(text400, text700);

  const maxLog = Math.max(1, ...metrics.map((m) => Math.log10((m.value || 0) + 1)));
  const maxBlocks = 14;
  const blkW = 54;
  const blkH = 11;
  const blkGap = 4;
  const baseY = 304;
  const colStep = 108;
  const firstX = 52;

  const cycle = '11.5s';
  const styles = `
    .blk-drop {
      transform-box: fill-box;
      transform-origin: center;
      animation: blkDrop ${cycle} cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes blkDrop {
      0% { opacity: 0; transform: translateY(-28px) scale(0.9); }
      7%, 86% { opacity: 1; transform: translateY(0) scale(1); }
      93%, 100% { opacity: 0; transform: translateY(10px) scale(0.85); }
    }
    .val-fade {
      animation: valFade ${cycle} ease-in-out infinite;
    }
    @keyframes valFade {
      0%, 8% { opacity: 0; }
      14%, 86% { opacity: 1; }
      93%, 100% { opacity: 0; }
    }
  `;

  const columns = metrics.map((m, ci) => {
    const x = firstX + ci * colStep;
    const count = m.value > 0
      ? Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks)))
      : 0;

    // Ghost background slots for visual height reference
    const ghostBlocks = [];
    for (let b = 0; b < maxBlocks; b += 1) {
      const y = baseY - (b + 1) * (blkH + blkGap);
      ghostBlocks.push(`<rect x="${x}" y="${y}" width="${blkW}" height="${blkH}" rx="2.5" fill="${palette.squares[0]}" opacity="0.55"/>`);
    }

    const filledBlocks = [];
    for (let b = 0; b < count; b += 1) {
      const y = baseY - (b + 1) * (blkH + blkGap);
      const t = maxBlocks > 1 ? b / (maxBlocks - 1) : 1;
      const shadeIdx = Math.min(4, Math.max(1, Math.round(1 + t * 3)));
      const delay = (ci * 0.14 + b * 0.04).toFixed(2);
      filledBlocks.push(
        `<rect class="blk-drop" x="${x}" y="${y}" width="${blkW}" height="${blkH}" rx="2.5" fill="${palette.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
      );
    }

    const topY = baseY - count * (blkH + blkGap) - 10;
    const valDelay = (ci * 0.14 + count * 0.035).toFixed(2);

    return `
      ${ghostBlocks.join('')}
      ${filledBlocks.join('')}
      <text class="val-fade" x="${x + blkW / 2}" y="${topY}" font-size="16" font-weight="700" fill="${palette.text}" text-anchor="middle" style="animation-delay:${valDelay}s">${formatNumber(m.value)}</text>
      <text x="${x + blkW / 2}" y="330" font-size="12.5" fill="${palette.secondary}" text-anchor="middle">${esc(m.label)}</text>
    `;
  });

  const body = `
    <g>
      <rect x="30" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <text x="50" y="39.5" font-size="16" font-weight="700" fill="${palette.text}">STATS</text>
      ${isSample ? sampleBadge(504, 23, palette, mode) : `<text x="598" y="39" font-size="12" fill="${palette.secondary}" text-anchor="end">log scale</text>`}
      <line x1="30" y1="56" x2="600" y2="56" stroke="${palette.border}" stroke-width="1"/>
    </g>
    ${columns.join('')}
    <line x1="30" y1="309" x2="600" y2="309" stroke="${palette.border}" stroke-width="1.2"/>
    <text x="30" y="362" font-size="12" fill="${palette.secondary}">${formatNumber(s.followers)} followers</text>
    <text x="600" y="362" font-size="11.5" fill="${palette.secondary}" text-anchor="end">log scale · 1 block min</text>
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `GitHub Stats${isSample ? ' (Sample data)' : ''}`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 5: Languages — 10x10 waffle grid (630 x 390)
// ─────────────────────────────────────────────────────────────
async function renderLanguages(data, palette, mode) {
  const W = 630;
  const H = 390;
  const isSample = data.source !== 'github';

  const rawLangs = (data.languages || []).slice();
  let displayLangs = rawLangs.slice(0, 5);
  if (rawLangs.length > 5) {
    const otherPct = rawLangs.slice(5).reduce((sum, l) => sum + l.percent, 0);
    if (otherPct > 0) {
      displayLangs.push({ name: 'Other', percent: Number(otherPct.toFixed(1)) });
    }
  }
  const allocated = allocateSquares(displayLangs, 100);
  const colors = buildLanguagePalette(palette, mode);

  const text400 = `LANGUAGES Sample data 10x10 grid = 1% each 0123456789.% ${allocated.map((l) => l.name).join(' ')}`;
  const text700 = `LANGUAGES ${allocated.map((l) => `${l.percent.toFixed(1)}%`).join(' ')}`;
  const fontCss = await buildFontCss(text400, text700);

  // Build 100-square sequence
  const cellColors = [];
  allocated.forEach((lang, idx) => {
    for (let i = 0; i < lang.squares; i += 1) {
      cellColors.push(colors[idx % colors.length]);
    }
  });
  while (cellColors.length < 100) cellColors.push(palette.squares[0]);

  const gX = 38;
  const gY = 86;
  const sqSize = 21;
  const pitch = 25;

  const cycle = '12s';
  const styles = `
    .wf-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: wfPop ${cycle} ease-in-out infinite;
    }
    @keyframes wfPop {
      0% { opacity: 0; transform: scale(0.15); }
      6%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.15); }
    }
    .lg-row {
      animation: lgFade ${cycle} ease-in-out infinite;
    }
    @keyframes lgFade {
      0%, 6% { opacity: 0; transform: translateX(8px); }
      14%, 86% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const gridRects = [];
  for (let i = 0; i < 100; i += 1) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gX + c * pitch;
    const y = gY + r * pitch;
    const delay = (i * 0.013).toFixed(3);
    gridRects.push(
      `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4" fill="${palette.squares[0]}" opacity="0.45"/>` +
      `<rect class="wf-sq" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4" fill="${cellColors[i]}" style="animation-delay:${delay}s"/>`
    );
  }

  const legendX = 322;
  const legendStartY = 104;
  const legendStep = 40;
  const legendRows = allocated.map((lang, idx) => {
    const y = legendStartY + idx * legendStep;
    const color = colors[idx % colors.length];
    const delay = (idx * 0.09).toFixed(2);
    return `<g class="lg-row" style="animation-delay:${delay}s">
      <rect x="${legendX}" y="${y - 12}" width="16" height="16" rx="4" fill="${color}"/>
      <text x="${legendX + 26}" y="${y + 1}" font-size="14" fill="${palette.text}">${esc(lang.name)}</text>
      <text x="596" y="${y + 1}" font-size="14" font-weight="700" fill="${palette.text}" text-anchor="end">${lang.percent.toFixed(1)}%</text>
      <text x="596" y="${y + 16}" font-size="10.5" fill="${palette.secondary}" text-anchor="end">${lang.squares} sq</text>
    </g>`;
  });

  const body = `
    <g>
      <rect x="30" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <text x="50" y="39.5" font-size="16" font-weight="700" fill="${palette.text}">LANGUAGES</text>
      ${isSample ? sampleBadge(504, 23, palette, mode) : `<text x="598" y="39" font-size="12" fill="${palette.secondary}" text-anchor="end">10x10 grid</text>`}
      <line x1="30" y1="56" x2="600" y2="56" stroke="${palette.border}" stroke-width="1"/>
    </g>
    <g>${gridRects.join('')}</g>
    <g>${legendRows.join('')}</g>
    <text x="38" y="362" font-size="12" fill="${palette.secondary}">1 square = 1% of repo bytes</text>
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `Top Languages${isSample ? ' (Sample data)' : ''}`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 6: Streak — full-year graph + longest streak highlight (1280 x 320)
// ─────────────────────────────────────────────────────────────
async function renderStreak(data, palette, mode) {
  const W = 1280;
  const H = 320;
  const isSample = data.source !== 'github';
  const weeks = data.calendar?.weeks || [];
  const streaks = data.streaks || {
    total: 0,
    current: { count: 0, start: null, end: null },
    longest: { count: 0, start: null, end: null },
  };

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const totalRange = (() => {
    const days = weeks.flatMap((w) => w.contributionDays || []);
    if (!days.length) return 'Last 12 months';
    return formatDateRange(days[0].date, days[days.length - 1].date);
  })();
  const currentRange = streaks.current.count > 0 ? formatDateRange(streaks.current.start, streaks.current.end) : 'No active streak';
  const longestRange = streaks.longest.count > 0 ? formatDateRange(streaks.longest.start, streaks.longest.end) : 'No streak yet';

  const text400 = `CONTRIBUTIONS & STREAK Total Current Longest days Less More Sample data Mon Wed Fri ${MONTHS.join(' ')} ${totalRange} ${currentRange} ${longestRange} 0123456789,`;
  const text700 = `CONTRIBUTIONS & STREAK ${formatNumber(streaks.total)} ${formatNumber(streaks.current.count)} ${formatNumber(streaks.longest.count)} days`;
  const fontCss = await buildFontCss(text400, text700);

  const gX = 68;
  const gY = 114;
  const pitch = 14;
  const sq = 11.4;

  // Identify longest streak day indices so they light up sequentially
  const longestStart = streaks.longest.start;
  const longestEnd = streaks.longest.end;
  const longestOrderMap = new Map();
  let lIdx = 0;
  for (const w of weeks) {
    for (const d of w.contributionDays || []) {
      if (longestStart && longestEnd && d.date >= longestStart && d.date <= longestEnd) {
        longestOrderMap.set(d.date, lIdx);
        lIdx += 1;
      }
    }
  }

  const cycle = '13.5s';
  const ringStroke = mode === 'light' ? '#1E0B0C' : '#FFFFFF';
  const styles = `
    .cal-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: calIn ${cycle} ease-in-out infinite;
    }
    @keyframes calIn {
      0% { opacity: 0; transform: scale(0.3); }
      7%, 87% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .stk-hl {
      animation: stkGlow ${cycle} ease-in-out infinite;
    }
    @keyframes stkGlow {
      0%, 16% { opacity: 0; }
      22%, 85% { opacity: 1; }
      93%, 100% { opacity: 0; }
    }
  `;

  // Month labels (skip labels too close together so Dec/Jan never collide)
  const monthLabels = [];
  let lastMonth = -1;
  let lastMonthCol = -10;
  weeks.forEach((w, wi) => {
    const firstDay = (w.contributionDays || [])[0];
    if (!firstDay) return;
    const m = new Date(`${firstDay.date}T00:00:00Z`).getUTCMonth();
    if (m !== lastMonth && wi < weeks.length - 1) {
      if (wi - lastMonthCol >= 3) {
        monthLabels.push(`<text x="${gX + wi * pitch}" y="${gY - 12}" font-size="11.5" fill="${palette.secondary}">${MONTHS[m]}</text>`);
        lastMonthCol = wi;
      }
      lastMonth = m;
    }
  });

  // Day labels
  const dayLabels = [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ].map((d) => `<text x="${gX - 10}" y="${gY + d.row * pitch + 9.5}" font-size="10.5" fill="${palette.secondary}" text-anchor="end">${d.label}</text>`);

  // Calendar squares + longest streak overlay rings
  const squaresSvg = [];
  weeks.forEach((w, wi) => {
    const baseDelay = wi * 0.016;
    (w.contributionDays || []).forEach((d, di) => {
      const x = gX + wi * pitch;
      const y = gY + di * pitch;
      const lvl = levelMap[d.contributionLevel] ?? 0;
      const delay = (baseDelay + di * 0.008).toFixed(3);
      squaresSvg.push(
        `<rect class="cal-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.4" fill="${palette.squares[lvl]}" style="animation-delay:${delay}s"/>`
      );
      if (longestOrderMap.has(d.date)) {
        const order = longestOrderMap.get(d.date);
        const hlDelay = (order * 0.045).toFixed(3);
        squaresSvg.push(
          `<rect class="stk-hl" x="${x - 0.5}" y="${y - 0.5}" width="${sq + 1}" height="${sq + 1}" rx="2.6" fill="none" stroke="${ringStroke}" stroke-width="1.4" opacity="0" style="animation-delay:${hlDelay}s"/>`
        );
      }
    });
  });

  // Legend row under graph
  const legendSwatches = palette.squares
    .map((c, i) => `<rect x="${708 + i * 15}" y="236" width="11" height="11" rx="2.2" fill="${c}"/>`)
    .join('');

  // Right-side streak summary blocks
  const statCardBg = mode === 'light' ? '#F5EAE2' : '#1E1012';
  const statX = 852;
  const statBlock = (y, label, value, sub, highlight = false) => `
    <g transform="translate(${statX}, ${y})">
      <rect x="0" y="0" width="388" height="66" rx="12" fill="${statCardBg}" stroke="${highlight ? palette.squares[3] : palette.border}" stroke-width="${highlight ? 1.5 : 1}"/>
      <rect x="14" y="18" width="8" height="30" rx="2.5" fill="${highlight ? palette.squares[3] : palette.squares[2]}"/>
      <text x="34" y="29" font-size="12" fill="${palette.secondary}">${esc(label)}</text>
      <text x="34" y="51" font-size="11" fill="${palette.secondary}">${esc(sub)}</text>
      <text x="370" y="42" font-size="24" font-weight="700" fill="${highlight ? palette.squares[3] : palette.text}" text-anchor="end">${esc(value)}</text>
    </g>
  `;

  const body = `
    <g>
      <rect x="38" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <text x="58" y="39.5" font-size="16" font-weight="700" fill="${palette.text}">CONTRIBUTIONS &amp; STREAK</text>
      ${isSample ? sampleBadge(1144, 23, palette, mode) : `<text x="1240" y="39" font-size="12" fill="${palette.secondary}" text-anchor="end">${esc(totalRange)}</text>`}
      <line x1="38" y1="56" x2="1240" y2="56" stroke="${palette.border}" stroke-width="1"/>
    </g>
    <g>
      ${monthLabels.join('')}
      ${dayLabels.join('')}
      ${squaresSvg.join('')}
      <text x="68" y="246" font-size="11" fill="${palette.secondary}">Longest streak days highlighted sequentially</text>
      <text x="698" y="246" font-size="11" fill="${palette.secondary}" text-anchor="end">Less</text>
      ${legendSwatches}
      <text x="790" y="246" font-size="11" fill="${palette.secondary}">More</text>
      <text x="68" y="276" font-size="11.5" fill="${palette.secondary}">${esc(totalRange)}</text>
    </g>
    <line x1="828" y1="80" x2="828" y2="288" stroke="${palette.border}" stroke-width="1" stroke-dasharray="4 6"/>
    ${statBlock(82, 'TOTAL CONTRIBUTIONS', formatNumber(streaks.total), totalRange, false)}
    ${statBlock(158, 'CURRENT STREAK', `${formatNumber(streaks.current.count)} d`, currentRange, false)}
    ${statBlock(234, 'LONGEST STREAK', `${formatNumber(streaks.longest.count)} d`, longestRange, true)}
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `Contributions & Streak${isSample ? ' (Sample data)' : ''}`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 7a: Projects Heading (1280 x 84)
// ─────────────────────────────────────────────────────────────
async function renderProjectsHeading(config, palette, mode) {
  const W = 1280;
  const H = 84;
  const count = (config.projects || []).length;
  const rightLabel = `${count} selected repositories`;
  const fontCss = await buildFontCss(`PROJECTS ${rightLabel} 0123456789`, 'PROJECTS');

  const cycle = '11s';
  const styles = `
    .ph-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: phPop ${cycle} ease-in-out infinite;
    }
    @keyframes phPop {
      0% { opacity: 0.2; transform: scale(0.4); }
      10%, 86% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.2; transform: scale(0.4); }
    }
  `;

  const trail = [];
  for (let i = 0; i < 16; i += 1) {
    const shade = palette.squares[Math.min(4, Math.max(0, i < 5 ? 4 - i : 0))];
    trail.push(
      `<rect class="ph-sq" x="${192 + i * 16}" y="36" width="11" height="11" rx="2.5" fill="${shade}" opacity="${i < 5 ? 1 : mode === 'light' ? 0.65 : 0.8}" style="animation-delay:${(i * 0.04).toFixed(2)}s"/>`
    );
  }

  const body = `
    <g>
      <rect x="34" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <rect x="50" y="28" width="12" height="12" rx="3" fill="${palette.squares[1]}"/>
      <rect x="34" y="44" width="12" height="12" rx="3" fill="${palette.squares[2]}"/>
      <rect x="50" y="44" width="12" height="12" rx="3" fill="${palette.squares[4]}"/>
      <text x="80" y="48" font-size="18" font-weight="700" fill="${palette.text}">PROJECTS</text>
      ${trail.join('')}
      <text x="1244" y="47" font-size="13" fill="${palette.secondary}" text-anchor="end">${esc(rightLabel)}</text>
    </g>
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: 'Projects',
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 7b: Project Card (630 x 240, half width, wrapped in <a>)
// ─────────────────────────────────────────────────────────────
async function renderProjectCard(project, index, palette, mode) {
  const W = 630;
  const H = 240;
  const tags = (project.tags || []).slice(0, 3);
  const nameLen = (project.name || '').length;
  const nameSize = nameLen > 32 ? 15 : nameLen > 24 ? 17 : 19;
  const descLines = wrapText(project.description || '', 54, 3);

  const fontCss = await buildFontCss(
    `${project.name} ${descLines.join(' ')} ${project.language} ${tags.join(' ')} ↗`,
    project.name
  );

  const cycle = `${(11.4 + index * 0.4).toFixed(1)}s`;
  const styles = `
    .pj-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: pjPop ${cycle} ease-in-out infinite;
    }
    @keyframes pjPop {
      0% { opacity: 0; transform: scale(0.2); }
      10%, 86% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.2); }
    }
    .pj-text {
      animation: pjFade ${cycle} ease-in-out infinite;
    }
    @keyframes pjFade {
      0% { opacity: 0; transform: translateY(6px); }
      12%, 86% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-4px); }
    }
  `;

  // Decorative mini corner grid
  const cornerSquares = [];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const shade = (r + c + index) % 5;
      cornerSquares.push(
        `<rect class="pj-sq" x="${556 + c * 11}" y="${22 + r * 11}" width="8" height="8" rx="2" fill="${palette.squares[shade]}" style="animation-delay:${((r * 4 + c) * 0.04).toFixed(2)}s"/>`
      );
    }
  }

  // Tags right-aligned along bottom row
  let tagCursor = 598;
  const tagSvgs = [];
  const tagBg = mode === 'light' ? '#F5EAE2' : '#1E1012';
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const label = tags[i];
    const w = Math.max(54, Math.round(label.length * 7.4 + 20));
    tagCursor -= w;
    tagSvgs.push(
      `<rect x="${tagCursor}" y="185" width="${w}" height="24" rx="6" fill="${tagBg}" stroke="${palette.border}" stroke-width="1"/>` +
      `<text x="${tagCursor + w / 2}" y="201" font-size="11.5" fill="${palette.secondary}" text-anchor="middle">${esc(label)}</text>`
    );
    tagCursor -= 8;
  }

  // Repo icon made of squares
  const repoIcon = `
    <g transform="translate(30, 30)">
      <rect class="pj-sq" x="0" y="0" width="9" height="9" rx="2" fill="${palette.squares[3]}" style="animation-delay:0s"/>
      <rect class="pj-sq" x="11" y="0" width="9" height="9" rx="2" fill="${palette.squares[1]}" style="animation-delay:0.05s"/>
      <rect class="pj-sq" x="0" y="11" width="9" height="9" rx="2" fill="${palette.squares[2]}" style="animation-delay:0.1s"/>
      <rect class="pj-sq" x="11" y="11" width="9" height="9" rx="2" fill="${palette.squares[4]}" style="animation-delay:0.15s"/>
    </g>
  `;

  const descSvg = descLines
    .map((line, i) => `<text x="30" y="${96 + i * 24}" font-size="14" fill="${palette.secondary}">${esc(line)}</text>`)
    .join('');

  const body = `
    ${repoIcon}
    ${cornerSquares.join('')}
    <g class="pj-text">
      <text x="62" y="45" font-size="${nameSize}" font-weight="700" fill="${palette.text}">${esc(project.name)}</text>
      <line x1="30" y1="66" x2="600" y2="66" stroke="${palette.border}" stroke-width="1"/>
      ${descSvg}
      <line x1="30" y1="168" x2="600" y2="168" stroke="${palette.border}" stroke-width="1" opacity="0.7"/>
      <rect x="30" y="191" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <text x="50" y="201.5" font-size="13" fill="${palette.text}">${esc(project.language || 'Code')}</text>
      ${tagSvgs.join('')}
    </g>
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `${project.name} — ${project.description}`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 8: Link Button Card (300 x 88, wrapped in <a>)
// ─────────────────────────────────────────────────────────────
async function renderLinkCard(link, index, palette, mode) {
  const W = 300;
  const H = 88;
  const handle = link.handle || link.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 22);
  const fontCss = await buildFontCss(`${link.label} ${handle}`, link.label);

  const cycle = `${(10.8 + index * 0.35).toFixed(2)}s`;
  const styles = `
    .lk-pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: lkPop ${cycle} ease-in-out infinite;
    }
    @keyframes lkPop {
      0% { opacity: 0.15; transform: scale(0.75); }
      10%, 86% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.15; transform: scale(0.75); }
    }
  `;

  const badgeBg = mode === 'light' ? '#F5EAE2' : '#1E1012';
  const body = `
    <rect class="lk-pop" x="18" y="18" width="52" height="52" rx="12" fill="${badgeBg}" stroke="${palette.border}" stroke-width="1.2"/>
    <g class="lk-pop" style="animation-delay:0.06s">
      ${renderIconSvg(link.icon || link.label, 31, 31, 26, palette.squares[3])}
    </g>
    <g class="lk-pop" style="animation-delay:0.12s">
      <text x="84" y="40" font-size="16" font-weight="700" fill="${palette.text}">${esc(link.label)}</text>
      <text x="84" y="60" font-size="11.5" fill="${palette.secondary}">${esc(handle)}</text>
    </g>
    <g transform="translate(264, 24)" class="lk-pop" style="animation-delay:0.18s">
      <rect x="4" y="0" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="8" y="0" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="12" y="0" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="12" y="4" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="12" y="8" width="4" height="4" rx="1" fill="${palette.squares[3]}"/>
      <rect x="8" y="4" width="4" height="4" rx="1" fill="${palette.squares[2]}"/>
      <rect x="4" y="8" width="4" height="4" rx="1" fill="${palette.squares[2]}"/>
      <rect x="0" y="12" width="4" height="4" rx="1" fill="${palette.squares[1]}"/>
    </g>
  `;

  return svgShell({
    width: W,
    height: H,
    palette,
    title: `${link.label} — ${handle}`,
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// Card 9: Footer — git push origin main (1280 x 104)
// ─────────────────────────────────────────────────────────────
async function renderFooter(config, palette, mode) {
  const W = 1280;
  const H = 104;
  const fontCss = await buildFontCss('$ git push origin main Everything up-to-date', 'git push origin main Everything up-to-date');

  const count = 26;
  const startX = 310;
  const sq = 16;
  const gap = 8;

  const cycle = '11s';
  const styles = `
    .ft-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: ftFill ${cycle} ease-in-out infinite;
    }
    @keyframes ftFill {
      0% { fill: ${palette.squares[0]}; transform: scale(0.85); }
      6%, 86% { fill: var(--done-fill); transform: scale(1); }
      94%, 100% { fill: ${palette.squares[0]}; transform: scale(0.85); }
    }
    .ft-done {
      animation: ftDone ${cycle} ease-in-out infinite;
    }
    @keyframes ftDone {
      0%, 24% { opacity: 0; transform: translateX(-6px); }
      31%, 86% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; transform: translateX(4px); }
    }
  `;

  const bar = [];
  for (let i = 0; i < count; i += 1) {
    const shadeIdx = Math.min(4, Math.max(1, 1 + Math.floor((i / count) * 4)));
    const delay = (i * 0.08).toFixed(3);
    bar.push(
      `<rect x="${startX + i * (sq + gap)}" y="44" width="${sq}" height="${sq}" rx="3.5" fill="${palette.squares[0]}"/>` +
      `<rect class="ft-sq" x="${startX + i * (sq + gap)}" y="44" width="${sq}" height="${sq}" rx="3.5" fill="${palette.squares[shadeIdx]}" style="--done-fill:${palette.squares[shadeIdx]};animation-delay:${delay}s"/>`
    );
  }

  const body = `
    <rect x="38" y="46" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="62" y="57.5" font-size="16" fill="${palette.secondary}">$ <tspan font-weight="700" fill="${palette.text}">git push origin main</tspan></text>
    ${bar.join('')}
    <g class="ft-done">
      <rect x="968" y="40" width="24" height="24" rx="6" fill="${mode === 'light' ? '#FBE0DC' : '#3A0E12'}" stroke="${palette.squares[3]}" stroke-width="1"/>
      <rect x="975" y="47" width="10" height="10" rx="2.5" fill="${palette.squares[3]}"/>
      <text x="1006" y="57.5" font-size="15.5" font-weight="700" fill="${palette.text}">Everything up-to-date</text>
    </g>
  `;

  void config;
  return svgShell({
    width: W,
    height: H,
    palette,
    title: 'git push origin main — Everything up-to-date',
    fontCss,
    styles,
    body,
  });
}

// ─────────────────────────────────────────────────────────────
// README.md Generator (with content-hash cache busting)
// ─────────────────────────────────────────────────────────────
function cardUrl(config, name, mode, hashes) {
  const repo = process.env.GITHUB_REPOSITORY || `${config.username}/${config.username}`;
  const branch = process.env.GITHUB_REF_NAME || 'main';
  const file = `${name}-${mode}.svg`;
  const v = hashes.get(file);
  const query = v ? `?v=${v}` : '';
  return `https://raw.githubusercontent.com/${repo}/${branch}/profile/cards/${file}${query}`;
}

function pictureTag(config, name, alt, width, hashes) {
  const darkUrl = cardUrl(config, name, 'dark', hashes);
  const lightUrl = cardUrl(config, name, 'light', hashes);
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="${darkUrl}">
    <source media="(prefers-color-scheme: light)" srcset="${lightUrl}">
    <img alt="${esc(alt)}" src="${lightUrl}" width="${width}">
  </picture>`;
}

function buildReadme(config, data, hashes = new Map()) {
  const isSample = data.source !== 'github';
  const projects = config.projects || [];
  const links = config.links || [];

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, off) => {
      const idx = i + off + 1;
      return `  <a href="${p.url}">${pictureTag(config, `project-${idx}`, `${p.name} — ${p.description}`, '49%', hashes)}</a>`;
    });
    projectRows.push(`<p align="center">\n${pair.join('\n')}\n</p>`);
  }

  const linksRow = links.length
    ? `<p align="center">\n${links
        .map((l, idx) => `  <a href="${l.url}">${pictureTag(config, `link-${idx + 1}`, `${l.label}: ${l.handle || l.url}`, '23%', hashes)}</a>`)
        .join('\n')}\n</p>`
    : '';

  return `<p align="center">
  ${pictureTag(config, 'header', `${config.name} — ${config.role} (${config.location})`, '100%', hashes)}
</p>

<p align="center">
  ${pictureTag(config, 'about', `About ${config.name} as a git log graph`, '100%', hashes)}
</p>

<p align="center">
  ${pictureTag(config, 'stack', `Tech stack: ${(config.stack || []).map((s) => s.name).join(', ')}`, '100%', hashes)}
</p>

<p align="center">
  ${pictureTag(config, 'stats', `GitHub stats for ${config.username}${isSample ? ' (sample data)' : ''}`, '49%', hashes)}
  ${pictureTag(config, 'languages', `Top languages for ${config.username}${isSample ? ' (sample data)' : ''}`, '49%', hashes)}
</p>

<p align="center">
  ${pictureTag(config, 'streak', `Contribution calendar and streak for ${config.username}${isSample ? ' (sample data)' : ''}`, '100%', hashes)}
</p>

<p align="center">
  ${pictureTag(config, 'projects-heading', 'Projects', '100%', hashes)}
</p>

${projectRows.join('\n\n')}

${linksRow}

<p align="center">
  ${pictureTag(config, 'footer', 'git push origin main — Everything up-to-date', '100%', hashes)}
</p>
`;
}

// ─────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────
async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const data = await loadData(config.username);
  const portraitGrid = await loadPortraitGrid(config.photo || 'avatar.jpg');

  await mkdir(CARDS_DIR, { recursive: true });

  const written = [];
  const hashes = new Map();
  const writeCard = async (baseName, mode, svg) => {
    const fileName = `${baseName}-${mode}.svg`;
    const file = path.join(CARDS_DIR, fileName);
    await writeFile(file, svg, 'utf8');
    hashes.set(fileName, shortHash(svg));
    written.push({ file: fileName, bytes: Buffer.byteLength(svg) });
  };

  for (const mode of ['light', 'dark']) {
    const palette = config.colors[mode];
    await writeCard('header', mode, await renderHeader(config, palette, mode, portraitGrid));
    await writeCard('about', mode, await renderAbout(config, palette, mode));
    await writeCard('stack', mode, await renderStack(config, palette, mode));
    await writeCard('stats', mode, await renderStats(data, palette, mode));
    await writeCard('languages', mode, await renderLanguages(data, palette, mode));
    await writeCard('streak', mode, await renderStreak(data, palette, mode));
    await writeCard('projects-heading', mode, await renderProjectsHeading(config, palette, mode));

    for (let i = 0; i < (config.projects || []).length; i += 1) {
      await writeCard(`project-${i + 1}`, mode, await renderProjectCard(config.projects[i], i, palette, mode));
    }

    for (let i = 0; i < (config.links || []).length; i += 1) {
      await writeCard(`link-${i + 1}`, mode, await renderLinkCard(config.links[i], i, palette, mode));
    }

    await writeCard('footer', mode, await renderFooter(config, palette, mode));
  }

  const readme = buildReadme(config, data, hashes);
  await writeFile(README_PATH, readme, 'utf8');

  const totalKb = (written.reduce((s, f) => s + f.bytes, 0) / 1024).toFixed(1);
  console.log(`Rendered ${written.length} SVG cards (${totalKb} KB total) using ${data.source} data.`);
  if (data.source === 'sample') {
    console.log('Note: profile/data/github.json not found — Stats, Languages, and Streak show "Sample data".');
  }
  console.log('Updated README.md.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
