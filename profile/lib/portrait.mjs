import fs from 'node:fs/promises';
import sharp from 'sharp';

function parseHex(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function toHex([r, g, b]) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function lerpColor(c1, c2, t) {
  return [
    c1[0] + (c2[0] - c1[0]) * t,
    c1[1] + (c2[1] - c1[1]) * t,
    c1[2] + (c2[2] - c1[2]) * t
  ];
}

function sampleRamp(stopsHex, count) {
  const stops = stopsHex.map(parseHex);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const pos = count > 1 ? (i / (count - 1)) * (stops.length - 1) : 0;
    const idx = Math.min(stops.length - 2, Math.floor(pos));
    const frac = pos - idx;
    out.push(toHex(lerpColor(stops[idx], stops[idx + 1], frac)));
  }
  return out;
}

/**
 * Build 7 accent shades for light or dark mode from the theme's square palette.
 */
export function getPortraitShades(theme, mode) {
  if (mode === 'dark') {
    const deepDark = toHex(lerpColor(parseHex(theme.squares[1]), parseHex('#000000'), 0.45));
    const brightPeak = toHex(lerpColor(parseHex(theme.squares[4]), parseHex('#FFFFFF'), 0.35));
    // Darkest accent (hair/shadows) -> brightest accent highlight (skin highlights)
    return sampleRamp(
      [deepDark, theme.squares[1], theme.squares[2], theme.squares[3], theme.squares[4], brightPeak],
      7
    );
  }
  const deepInk = toHex(lerpColor(parseHex(theme.squares[4]), parseHex('#000000'), 0.4));
  // Light mode: brightest tint (skin highlights) -> deepest accent (hair/shadows)
  return sampleRamp(
    [theme.squares[1], theme.squares[2], theme.squares[3], theme.squares[4], deepInk],
    7
  );
}

/**
 * Detect border-connected plain background pixels in a 40x40 RGB grid.
 */
function detectBackgroundMask(pixels, size) {
  const idx = (x, y) => (y * size + x) * 3;
  const luma = (x, y) => {
    const i = idx(x, y);
    return 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  };

  // Sample top-left and top-right corners (plus inset studio border) to find backdrop colors.
  const seeds = [];
  const candidates = [
    [0, 0], [size - 1, 0], [0, 3], [size - 1, 3],
    [2, 2], [size - 3, 2], [Math.floor(size / 2), 0]
  ];
  for (const [cx, cy] of candidates) {
    const i = idx(cx, cy);
    seeds.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
  }

  const isBgPixel = (x, y) => {
    const i = idx(x, y);
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Pure/near-white circular avatar mask corners
    if (lum > 232 && Math.max(r, g, b) - Math.min(r, g, b) < 28) {
      return true;
    }

    // Protect warm skin tones and dark hair/clothing
    if (lum < 115) return false;
    if (r - b > 14 && lum < 225) return false;

    // Match any sampled edge backdrop color within tolerance
    for (const [sr, sg, sb] of seeds) {
      const dist = Math.hypot(r - sr, g - sg, b - sb);
      if (dist < 48) return true;
    }

    // Cool / neutral bright backdrop
    if (b >= r - 2 && lum > 150) return true;

    return false;
  };

  const visited = new Uint8Array(size * size);
  const queue = [];

  for (let x = 0; x < size; x += 1) {
    for (const y of [0, size - 1]) {
      const pos = y * size + x;
      if (!visited[pos] && isBgPixel(x, y)) {
        visited[pos] = 1;
        queue.push([x, y]);
      }
    }
  }
  for (let y = 0; y < size; y += 1) {
    for (const x of [0, size - 1]) {
      const pos = y * size + x;
      if (!visited[pos] && isBgPixel(x, y)) {
        visited[pos] = 1;
        queue.push([x, y]);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const [x, y] = queue[head++];
    const neighbors = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1]
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      const pos = ny * size + nx;
      if (visited[pos]) continue;
      if (isBgPixel(nx, ny)) {
        visited[pos] = 1;
        queue.push([nx, ny]);
      }
    }
  }

  // Fallback check: if any isolated corner remained white, mark it too.
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = idx(x, y);
      if (luma(x, y) > 242 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) - Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 18) {
        visited[y * size + x] = 1;
      }
    }
  }

  return visited;
}

/**
 * Load the user photo with sharp, crop to the face region, and sample a 40x40 grid.
 * Returns normalized foreground luminance values in [0, 1] or null for background squares.
 */
export async function extractPortraitGrid(photoPath, photoCrop, size = 40) {
  try {
    await fs.access(photoPath);
  } catch {
    return null;
  }

  const image = sharp(photoPath).rotate();
  const meta = await image.metadata();
  const imgW = meta.width ?? 400;
  const imgH = meta.height ?? 400;

  let pipeline = sharp(photoPath).rotate();

  if (photoCrop && typeof photoCrop.size === 'number') {
    const cropSize = Math.max(20, Math.min(imgW, imgH, Math.round(Math.min(imgW, imgH) * photoCrop.size)));
    const left = Math.max(0, Math.min(imgW - cropSize, Math.round(imgW * (photoCrop.x ?? 0.15))));
    const top = Math.max(0, Math.min(imgH - cropSize, Math.round(imgH * (photoCrop.y ?? 0.08))));
    pipeline = pipeline.extract({ left, top, width: cropSize, height: cropSize });
    pipeline = pipeline.resize(size, size, { fit: 'fill', kernel: sharp.kernel.lanczos3 });
  } else {
    pipeline = pipeline.resize(size, size, { fit: 'cover', position: sharp.strategy.attention });
  }

  const { data } = await pipeline
    .removeAlpha()
    .modulate({ saturation: 0.9 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bgMask = detectBackgroundMask(data, size);
  const fgLumas = [];

  for (let p = 0; p < size * size; p += 1) {
    if (bgMask[p]) continue;
    const i = p * 3;
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    fgLumas.push(lum);
  }

  fgLumas.sort((a, b) => a - b);
  const low = fgLumas.length > 10 ? fgLumas[Math.floor(fgLumas.length * 0.04)] : 20;
  const high = fgLumas.length > 10 ? fgLumas[Math.floor(fgLumas.length * 0.96)] : 220;
  const span = Math.max(24, high - low);

  const grid = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) {
      const p = y * size + x;
      if (bgMask[p]) {
        row.push(null);
        continue;
      }
      const i = p * 3;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const norm = Math.max(0, Math.min(1, (lum - low) / span));
      row.push(norm);
    }
    grid.push(row);
  }

  return grid;
}

/**
 * Map a normalized luminance in [0, 1] to one of the 7 accent shade indices (0..6).
 * Flips mapping between light and dark modes so facial features stay natural.
 */
export function mapPortraitShadeIndex(normLum, mode) {
  if (normLum === null || normLum === undefined) return -1;
  if (mode === 'dark') {
    // Bright skin -> bright shade (index 6), dark hair -> deep shade (index 0)
    return Math.max(0, Math.min(6, Math.round(normLum * 6)));
  }
  // Light mode: dark hair -> deep shade (index 6), bright skin -> soft tint (index 0)
  return Math.max(0, Math.min(6, Math.round((1 - normLum) * 6)));
}
