import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);

let fontRegularBuf = null;
let fontBoldBuf = null;

async function loadFonts() {
  if (fontRegularBuf && fontBoldBuf) return;
  const fontDir = path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json'));
  const regularPath = path.join(fontDir, 'files', 'jetbrains-mono-latin-400-normal.woff2');
  const boldPath = path.join(fontDir, 'files', 'jetbrains-mono-latin-700-normal.woff2');
  [fontRegularBuf, fontBoldBuf] = await Promise.all([
    fs.readFile(regularPath),
    fs.readFile(boldPath)
  ]);
}

/**
 * Escape XML special characters for safe embedding in SVG text and attributes.
 */
export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) for reproducible decorative patterns.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compute a deterministic 7-character git-style short hash from input text.
 */
export function shortHash(input) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  return hex.slice(0, 7);
}

/**
 * Wrap text into lines fitting within maxChars without breaking words unnecessarily.
 */
export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        // Put remaining words on the last line and truncate cleanly if needed.
        const idx = words.indexOf(word);
        const rest = words.slice(idx).join(' ');
        current = rest.length > maxChars ? `${rest.slice(0, maxChars - 1)}…` : rest;
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current.length > maxChars ? `${current.slice(0, maxChars - 1)}…` : current);
  }
  return lines;
}

/**
 * Truncate text with an ellipsis if it exceeds maxChars.
 */
export function truncate(text, maxChars) {
  const s = String(text ?? '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(1, maxChars - 1))}…`;
}

/**
 * Subset JetBrains Mono Regular and Bold to only the characters used in a card,
 * returning @font-face CSS rules with inline base64 woff2 data URIs.
 */
export async function buildEmbeddedFontCss(regularChars, boldChars) {
  await loadFonts();
  const dedupe = (s) => Array.from(new Set(`${s} `)).join('');
  const regText = dedupe(regularChars || ' ');
  const boldText = dedupe(boldChars || ' ');

  const [regSubset, boldSubset] = await Promise.all([
    subsetFont(fontRegularBuf, regText, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, boldText, { targetFormat: 'woff2' })
  ]);

  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url("data:font/woff2;base64,${regSubset.toString('base64')}") format("woff2");
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url("data:font/woff2;base64,${boldSubset.toString('base64')}") format("woff2");
    }
  `;
}

/**
 * Generate quantized CSS keyframes for staggered square pop-in, hold, and clear.
 */
export function buildPopKeyframes(prefix, steps, {
  startPct = 0,
  spanPct = 20,
  fadePct = 3.5,
  holdEndPct = 90,
  clearEndPct = 96,
  fromScale = 0.25,
  targetOpacity = 1
} = {}) {
  const rules = [];
  for (let i = 0; i < steps; i += 1) {
    const t0 = startPct + (steps > 1 ? (i / (steps - 1)) * spanPct : 0);
    const t1 = Math.min(holdEndPct - 1, t0 + fadePct);
    const c0 = holdEndPct + (steps > 1 ? (i / (steps - 1)) * 2 : 0);
    const c1 = Math.min(99, Math.max(c0 + 2, clearEndPct));
    rules.push(`
      @keyframes ${prefix}-${i} {
        0%, ${t0.toFixed(2)}% { opacity: 0; transform: scale(${fromScale}); }
        ${t1.toFixed(2)}%, ${c0.toFixed(2)}% { opacity: ${targetOpacity}; transform: scale(1); }
        ${c1.toFixed(2)}%, 100% { opacity: 0; transform: scale(${fromScale}); }
      }
    `);
  }
  return rules.join('\n');
}

/**
 * Render a small "Sample data" pill badge when real GitHub data is not present.
 */
export function renderSampleBadge(theme, x, y) {
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="96" height="22" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      <rect x="7" y="7" width="8" height="8" rx="2" fill="${theme.squares[3]}" />
      <text x="20" y="15" font-family="'JetBrains Mono', monospace" font-size="10.5" font-weight="700" fill="${theme.secondary}">Sample data</text>
    </g>
  `;
}

/**
 * Assemble a complete standalone SVG card document.
 */
export async function assembleCardSvg({
  width,
  height,
  theme,
  title,
  regularText = '',
  boldText = '',
  durationSec = 12,
  extraCss = '',
  body = ''
}) {
  const fontCss = await buildEmbeddedFontCss(regularText, boldText);
  const fullCss = `
    ${fontCss}
    svg {
      font-family: 'JetBrains Mono', monospace;
    }
    .anim-box {
      transform-box: fill-box;
      transform-origin: center;
      animation-duration: ${durationSec}s;
      animation-iteration-count: infinite;
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  `;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style><![CDATA[
${fullCss}
  ]]></style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.card}" stroke="${theme.border}" stroke-width="1" />
  ${body}
</svg>
`;
}
