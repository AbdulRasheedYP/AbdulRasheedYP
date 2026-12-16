import { buildPixelTextGrid } from './lib/font5x7.mjs';
import { buildSolidLetterLayout } from './lib/solidFont.mjs';
import { getIconBrandColor, renderIcon } from './lib/icons.mjs';
import { getPortraitShades, mapPortraitShadeIndex } from './lib/portrait.mjs';
import { computeStreaks, formatShortDate } from './lib/sample-data.mjs';
import {
  assembleCardSvg,
  buildPopKeyframes,
  esc,
  mulberry32,
  renderSampleBadge,
  shortHash,
  truncate,
  wrapText
} from './lib/svg.mjs';

const LANGUAGE_COLORS = {
  Python: '#3572A5',
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  HTML: '#E34C26',
  CSS: '#563D7C',
  Shell: '#89E051',
  Dockerfile: '#384D54',
  Go: '#00ADD8',
  Rust: '#DEA584',
  Java: '#B07219'
};

function mixHex(hexA, hexB, t) {
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const ar = parseInt(a.slice(0, 2), 16);
  const ag = parseInt(a.slice(2, 4), 16);
  const ab = parseInt(a.slice(4, 6), 16);
  const br = parseInt(b.slice(0, 2), 16);
  const bg = parseInt(b.slice(2, 4), 16);
  const bb = parseInt(b.slice(4, 6), 16);
  const ch = (x, y) => Math.max(0, Math.min(255, Math.round(x + (y - x) * t))).toString(16).padStart(2, '0');
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`.toUpperCase();
}

/**
 * 1. Header card (1280x360 full-width name, or 1280x420 if portrait photo is enabled)
 */
export async function renderHeaderCard(config, theme, mode, portraitGrid) {
  const hasPortrait = Boolean(portraitGrid);
  const width = 1280;
  const height = hasPortrait ? 420 : 360;
  const shades = getPortraitShades(theme, mode);

  // Portrait: 40x40 grid on the left (only when a photo is configured)
  const pSize = 40;
  const pCell = 8;
  const pStep = 9;
  const pX0 = 34;
  const pY0 = 30;
  const pSteps = 20;

  let portraitSvg = '';
  if (hasPortrait) {
    for (let y = 0; y < pSize; y += 1) {
      for (let x = 0; x < pSize; x += 1) {
        const lum = portraitGrid[y][x];
        const shadeIdx = mapPortraitShadeIndex(lum, mode);
        const fill = shadeIdx >= 0 ? shades[shadeIdx] : theme.squares[0];
        const opacity = shadeIdx >= 0 ? '1' : '0.45';
        const bucket = Math.min(pSteps - 1, Math.floor(((x + y) / ((pSize - 1) * 2)) * pSteps));
        const rx = pX0 + x * pStep;
        const ry = pY0 + y * pStep;
        portraitSvg += `<rect class="anim-box" style="animation-name:p-pop-${bucket}" x="${rx}" y="${ry}" width="${pCell}" height="${pCell}" rx="1.8" fill="${fill}" opacity="${opacity}" />`;
      }
    }
  }

  // Contribution grid background + solid continuous letterforms
  const { cols, rows, letters } = buildSolidLetterLayout(config.shortName || config.username, {
    padX: 2,
    padY: 1,
    minCols: hasPortrait ? 45 : 74
  });

  const availW = hasPortrait ? 804 : 1212;
  const nStep = Math.floor(availW / cols);
  const nCell = Math.max(7, nStep - 3);
  const nTotalW = cols * nStep - (nStep - nCell);
  const nTotalH = rows * nStep - (nStep - nCell);
  const contentX = hasPortrait ? 432 : 34;
  const nX0 = contentX + Math.floor((availW - nTotalW) / 2);
  const nY0 = hasPortrait ? 44 : 36;

  const glyphTargetW = 5 * nStep - (nStep - nCell);
  const glyphTargetH = 7 * nStep - (nStep - nCell);
  const scaleX = glyphTargetW / 72;
  const scaleY = glyphTargetH / 102;

  const rand = mulberry32(424242);
  const sweepBuckets = 24;
  const nameLitColor = mode === 'dark' ? '#FFFFFF' : theme.text;
  const namePeakColor = mode === 'dark' ? '#FFFFFF' : mixHex(theme.text, theme.squares[3], 0.35);
  const nameFlashColor =
    mode === 'dark'
      ? theme.squares[2]
      : theme.squares[3];
  const bgRestColor = theme.squares[0];

  let nameGridCss = '';
  for (let b = 0; b < sweepBuckets; b += 1) {
    const tCol = 7 + (b / (sweepBuckets - 1)) * 14; // 7% -> 21%
    nameGridCss += `
      @keyframes n-base-${b} {
        0%, 1% { opacity: 0; transform: scale(0.4); }
        5%, 90% { opacity: 0.42; transform: scale(1); }
        95%, 100% { opacity: 0; transform: scale(0.4); }
      }
      @keyframes n-rand-${b} {
        0%, 1% { opacity: 0; transform: scale(0.3); }
        4%, ${tCol.toFixed(2)}% { opacity: 1; transform: scale(1); }
        ${(tCol + 3).toFixed(2)}%, 100% { opacity: 0; transform: scale(0.6); }
      }
    `;
  }

  letters.forEach((lt, idx) => {
    const tIn = 7 + lt.colRatio * 14;
    nameGridCss += `
      @keyframes n-solid-${idx} {
        0%, ${(tIn - 1).toFixed(2)}% { opacity: 0; transform: scale(0.92); fill: ${nameLitColor}; }
        ${(tIn + 2.2).toFixed(2)}% { opacity: 1; transform: scale(1.03); fill: ${namePeakColor}; }
        ${(tIn + 4.8).toFixed(2)}%, 90% { opacity: 1; transform: scale(1); fill: ${nameLitColor}; }
        95%, 100% { opacity: 0; transform: scale(0.96); fill: ${nameLitColor}; }
      }
    `;
  });

  const sheenW = Math.round(nTotalW * 0.28);
  nameGridCss += `
    @keyframes n-sheen {
      0%, 23% { opacity: 0; transform: translateX(${-sheenW}px); }
      25% { opacity: 0.72; }
      38% { opacity: 0.72; transform: translateX(${nTotalW + sheenW}px); }
      39%, 56% { opacity: 0; transform: translateX(${-sheenW}px); }
      58% { opacity: 0.72; }
      71% { opacity: 0.72; transform: translateX(${nTotalW + sheenW}px); }
      72%, 100% { opacity: 0; transform: translateX(${nTotalW + sheenW}px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .n-sheen-rect { animation: none !important; opacity: 0 !important; }
    }
  `;

  let baseGridSvg = '';
  let randGridSvg = '';
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const bucket = Math.min(sweepBuckets - 1, Math.floor((c / cols) * sweepBuckets));
      const randLevel = Math.floor(rand() * 5);
      const sx = nX0 + c * nStep;
      const sy = nY0 + r * nStep;

      baseGridSvg += `<rect class="anim-box" style="animation-name:n-base-${bucket}" x="${sx}" y="${sy}" width="${nCell}" height="${nCell}" rx="3" fill="${bgRestColor}" opacity="0.42" />`;

      if (randLevel > 0) {
        randGridSvg += `<rect class="anim-box" style="animation-name:n-rand-${bucket}" x="${sx}" y="${sy}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[randLevel]}" opacity="0" />`;
      }
    }
  }

  let solidLettersSvg = '';
  let clipPathsSvg = '';
  letters.forEach((lt, idx) => {
    const lx = nX0 + lt.col * nStep;
    const ly = nY0 + lt.row * nStep;
    const tx = `translate(${lx}, ${ly}) scale(${scaleX.toFixed(5)}, ${scaleY.toFixed(5)})`;
    clipPathsSvg += `<path d="${lt.d}" transform="${tx}" clip-rule="evenodd" />`;
    solidLettersSvg += `<g transform="${tx}"><path class="anim-box" style="animation-name:n-solid-${idx}" d="${lt.d}" fill-rule="evenodd" fill="${nameLitColor}" opacity="1" /></g>`;
  });

  const clipId = `hdr-name-clip-${mode}`;
  const sheenId = `hdr-name-sheen-${mode}`;
  const sheenOverlaySvg = `
    <defs>
      <clipPath id="${clipId}">${clipPathsSvg}</clipPath>
      <linearGradient id="${sheenId}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${nameFlashColor}" stop-opacity="0" />
        <stop offset="50%" stop-color="${nameFlashColor}" stop-opacity="0.6" />
        <stop offset="100%" stop-color="${nameFlashColor}" stop-opacity="0" />
      </linearGradient>
    </defs>
    <g clip-path="url(#${clipId})">
      <rect class="anim-box n-sheen-rect" style="animation-name:n-sheen" x="${nX0}" y="${nY0}" width="${sheenW}" height="${nTotalH}" fill="url(#${sheenId})" opacity="0" />
    </g>
  `;
  const nameGridSvg = `${baseGridSvg}${randGridSvg}${solidLettersSvg}${sheenOverlaySvg}`;

  // Role & location underneath
  const handleText = `@${config.username}`;
  const roleText = truncate(config.role || '', hasPortrait ? 62 : 90);
  const locationText = truncate(config.location || '', 44);
  const infoY = nY0 + rows * nStep + (hasPortrait ? 34 : 30);

  const extraCss = `
    ${hasPortrait ? buildPopKeyframes('p-pop', pSteps, { startPct: 0, spanPct: 16, fadePct: 3.5, holdEndPct: 90, clearEndPct: 95, targetOpacity: 1 }) : ''}
    ${nameGridCss}
    @keyframes hdr-text {
      0%, 14% { opacity: 0; transform: translateY(8px); }
      22%, 90% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(4px); }
    }
    .hdr-meta {
      animation-name: hdr-text;
      animation-duration: 12s;
      animation-iteration-count: infinite;
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
  `;

  // Location pin line icon (24x24 scaled to 16x16)
  const pinIcon = `
    <g transform="translate(${contentX}, ${infoY + 86}) scale(0.6667)" fill="none" stroke="${theme.squares[3]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
      <circle cx="12" cy="11" r="2.2" />
    </g>
  `;

  const portraitPanel = hasPortrait
    ? `<rect x="24" y="20" width="379" height="380" rx="10" fill="${theme.card}" stroke="${theme.border}" stroke-width="1" />
       <g>${portraitSvg}</g>`
    : '';

  const body = `
    ${portraitPanel}
    <g>${nameGridSvg}</g>
    <g class="hdr-meta">
      <line x1="${contentX}" y1="${infoY - 10}" x2="1246" y2="${infoY - 10}" stroke="${theme.border}" stroke-width="1" />
      <rect x="${contentX}" y="${infoY + 6}" width="10" height="10" rx="2" fill="${theme.squares[3]}" />
      <text x="${contentX + 18}" y="${infoY + 15}" font-size="14" font-weight="700" fill="${theme.secondary}">${esc(handleText)}</text>
      <text x="${contentX}" y="${infoY + 52}" font-size="22" font-weight="700" fill="${theme.text}">${esc(roleText)}</text>
      ${pinIcon}
      <text x="${contentX + 22}" y="${infoY + 101}" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(locationText)}</text>
    </g>
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: `${config.shortName || config.username} — Developer Profile Header`,
    regularText: `${handleText}${locationText}`,
    boldText: `${handleText}${roleText}`,
    extraCss,
    body
  });
}

/**
 * 2. About card: git log --graph panel (1280x300)
 */
export async function renderAboutCard(config, theme) {
  const width = 1280;
  const height = 300;
  const commits = (config.about ?? []).slice(0, 4);
  const titleCmd = '$ git log --graph --oneline -n 4';
  const headLabel = '(HEAD -> main)';

  const startY = 96;
  const rowStep = 52;
  const lineX = 56;
  const lineLen = Math.max(40, (commits.length - 1) * rowStep);

  let rowsSvg = '';
  let regText = titleCmd;
  let boldText = `About ${headLabel}`;
  let rowCss = '';

  commits.forEach((item, idx) => {
    const y = startY + idx * rowStep;
    const hash = shortHash(`${item.message}|${item.date}|${idx}`);
    const isHead = idx === 0;
    const msgMax = isHead ? 68 : 84;
    const msg = truncate(item.message, msgMax);
    const date = truncate(item.date, 18);

    regText += `${hash}${msg}${date}`;
    if (isHead) boldText += `${hash}${msg}`;

    const t0 = 3 + idx * 5;
    const t1 = t0 + 4;
    rowCss += `
      @keyframes log-row-${idx} {
        0%, ${t0}% { opacity: 0; transform: translateX(-10px); }
        ${t1}%, 90% { opacity: 1; transform: translateX(0); }
        95%, 100% { opacity: 0; transform: translateX(-6px); }
      }
    `;

    const nodeFill = isHead ? theme.squares[3] : theme.squares[2];
    const hashColor = isHead ? theme.squares[4] : theme.squares[3];
    const msgX = isHead ? 298 : 162;

    rowsSvg += `
      <g class="anim-box" style="animation-name:log-row-${idx}">
        <rect x="${lineX - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${nodeFill}" stroke="${theme.card}" stroke-width="2" />
        <text x="84" y="${y + 5}" font-size="14" font-weight="${isHead ? '700' : '400'}" fill="${hashColor}">${esc(hash)}</text>
        ${
          isHead
            ? `<rect x="156" y="${y - 12}" width="132" height="22" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
               <text x="164" y="${y + 3}" font-size="12" font-weight="700" fill="${theme.squares[4]}">${esc(headLabel)}</text>`
            : ''
        }
        <text x="${msgX}" y="${y + 5}" font-size="15" font-weight="${isHead ? '700' : '400'}" fill="${theme.text}">${esc(msg)}</text>
        <text x="1244" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(date)}</text>
      </g>
    `;
  });

  const extraCss = `
    @keyframes branch-draw {
      0%, 2% { stroke-dashoffset: ${lineLen}; opacity: 0.4; }
      22%, 90% { stroke-dashoffset: 0; opacity: 1; }
      95%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: branch-draw 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    ${rowCss}
  `;

  const body = `
    <g>
      <rect x="34" y="24" width="12" height="12" rx="2" fill="${theme.squares[3]}" />
      <rect x="50" y="24" width="12" height="12" rx="2" fill="${theme.squares[2]}" />
      <rect x="66" y="24" width="12" height="12" rx="2" fill="${theme.squares[1]}" />
      <text x="92" y="35" font-size="14" font-weight="700" fill="${theme.text}">About</text>
      <text x="152" y="35" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(titleCmd)}</text>
      <line x1="34" y1="54" x2="1246" y2="54" stroke="${theme.border}" stroke-width="1" />
      <line class="branch-line" x1="${lineX}" y1="${startY}" x2="${lineX}" y2="${startY + lineLen}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round" />
      ${rowsSvg}
    </g>
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'About — Git Log Graph',
    regularText: regText,
    boldText,
    extraCss,
    body
  });
}

/**
 * 3. Stack card: 8 square tiles per row, flipping in one by one (1280x344)
 */
export async function renderStackCard(config, theme, mode) {
  const width = 1280;
  const tools = (config.stack ?? []).slice(0, 24);
  const cols = 7;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileW = 156;
  const tileH = 122;
  const gapX = 18;
  const gapY = 18;
  const startY = 76;
  const height = startY + rows * tileH + Math.max(0, rows - 1) * gapY + 36;
  const gridW = cols * tileW + (cols - 1) * gapX; // 1200
  const startX = Math.floor((width - gridW) / 2);

  let tilesSvg = '';
  let flipCss = '';
  let regText = `${tools.length} tools`;
  let boldText = 'Tech Stack';

  tools.forEach((tool, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const label = truncate(tool.name, 16);
    const fontSize = label.length > 13 ? '11.5' : '13';
    regText += label;
    boldText += label;

    const t0 = 1 + idx * 1.1;
    const t1 = t0 + 3.6;
    flipCss += `
      @keyframes tile-flip-${idx} {
        0%, ${t0.toFixed(2)}% { opacity: 0; transform: perspective(500px) rotateY(90deg) scale(0.84); }
        ${t1.toFixed(2)}%, 90% { opacity: 1; transform: perspective(500px) rotateY(0deg) scale(1); }
        95%, 100% { opacity: 0; transform: perspective(500px) rotateY(-90deg) scale(0.84); }
      }
    `;

    const accentFill = theme.squares[(idx % 3) + 1];
    const iconColor = getIconBrandColor(tool.icon || tool.name, mode, theme.text);
    const iconSvg = renderIcon(tool.icon || tool.name, {
      x: x + Math.floor((tileW - 38) / 2),
      y: y + 24,
      size: 38,
      color: iconColor
    });

    tilesSvg += `
      <g class="anim-box" style="animation-name:tile-flip-${idx}">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
        <rect x="${x + 11}" y="${y + 11}" width="6.5" height="6.5" rx="1.8" fill="${accentFill}" />
        ${iconSvg}
        <text x="${x + tileW / 2}" y="${y + 94}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${theme.text}">${esc(label)}</text>
      </g>
    `;
  });

  const subtitle = `${tools.length} tools`;
  const body = `
    <rect x="34" y="24" width="12" height="12" rx="2" fill="${theme.squares[3]}" />
    <text x="56" y="35" font-size="14" font-weight="700" fill="${theme.text}">Tech Stack</text>
    <text x="1244" y="35" text-anchor="end" font-size="12.5" font-weight="400" fill="${theme.secondary}">${esc(subtitle)}</text>
    <line x1="34" y1="54" x2="1246" y2="54" stroke="${theme.border}" stroke-width="1" />
    ${tilesSvg}
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'Tech Stack',
    regularText: regText,
    boldText,
    extraCss: flipCss,
    body
  });
}

/**
 * 4. Stats card (630x360, half width): stacked block towers on log scale
 */
export async function renderStatsCard(githubData, theme) {
  const width = 630;
  const height = 360;
  const stats = githubData.stats;
  const metrics = [
    { label: 'Commits', value: stats.commits ?? 0 },
    { label: 'PRs', value: stats.pullRequests ?? 0 },
    { label: 'Issues', value: stats.issues ?? 0 },
    { label: 'Stars', value: stats.stars ?? 0 },
    { label: 'Repos', value: stats.repos ?? 0 }
  ];

  const maxLog = Math.max(3.2, ...metrics.map((m) => Math.log10(m.value + 1)));
  const maxBlocks = 10;
  const blockW = 72;
  const blockH = 15;
  const blockGap = 4;
  const colStep = 108;
  const startX = 63;
  const baseY = 294;

  let towersSvg = '';
  let dropCss = '';
  let regText = 'GitHub Stats log scale Sample data';
  let boldText = 'GitHub Stats Sample data';
  if (typeof stats.followers === 'number') {
    regText += `${stats.followers} followers`;
  }

  const blockColors = [
    theme.squares[1],
    theme.squares[1],
    theme.squares[2],
    theme.squares[2],
    theme.squares[2],
    theme.squares[3],
    theme.squares[3],
    theme.squares[3],
    theme.squares[4],
    theme.squares[4]
  ];

  let animCount = 0;
  metrics.forEach((m, colIdx) => {
    const valStr = Number(m.value).toLocaleString('en-US');
    regText += m.label + valStr;
    boldText += m.label + valStr;

    const x = startX + colIdx * colStep;
    const count =
      m.value <= 0
        ? 0
        : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks)));

    // Subtle empty background tower guide slots
    for (let b = 0; b < maxBlocks; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      towersSvg += `<rect x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[0]}" opacity="0.32" />`;
    }

    for (let b = 0; b < count; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const id = animCount++;
      const t0 = colIdx * 2.2 + b * 1.1;
      const t1 = t0 + 3.2;
      dropCss += `
        @keyframes blk-drop-${id} {
          0%, ${t0.toFixed(2)}% { opacity: 0; transform: translateY(-22px); }
          ${t1.toFixed(2)}%, 90% { opacity: 1; transform: translateY(0); }
          95%, 100% { opacity: 0; transform: translateY(6px); }
        }
      `;
      towersSvg += `<rect class="anim-box" style="animation-name:blk-drop-${id}" x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${blockColors[b]}" />`;
    }

    const numY = baseY - count * (blockH + blockGap) - 10;
    const numId = animCount++;
    const nt0 = colIdx * 2.2 + count * 1.1 + 0.5;
    const nt1 = nt0 + 3.5;
    dropCss += `
      @keyframes blk-drop-${numId} {
        0%, ${nt0.toFixed(2)}% { opacity: 0; transform: translateY(-10px); }
        ${nt1.toFixed(2)}%, 90% { opacity: 1; transform: translateY(0); }
        95%, 100% { opacity: 0; transform: translateY(0); }
      }
    `;

    towersSvg += `
      <text class="anim-box" style="animation-name:blk-drop-${numId}" x="${x + blockW / 2}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}">${esc(valStr)}</text>
      <text x="${x + blockW / 2}" y="${baseY + 22}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${theme.secondary}">${esc(m.label)}</text>
    `;
  });

  const followersText = `${stats.followers ?? 0} followers`;
  const sampleBadge = githubData.isSample ? renderSampleBadge(theme, 498, 19) : '';
  const rightMetaX = githubData.isSample ? 484 : 596;

  const body = `
    <rect x="34" y="24" width="12" height="12" rx="2" fill="${theme.squares[3]}" />
    <text x="56" y="35" font-size="14" font-weight="700" fill="${theme.text}">GitHub Stats</text>
    <text x="${rightMetaX}" y="35" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}">${esc(followersText)}</text>
    ${sampleBadge}
    <line x1="34" y1="54" x2="596" y2="54" stroke="${theme.border}" stroke-width="1" />
    ${towersSvg}
    <text x="34" y="338" font-size="11" font-weight="400" fill="${theme.secondary}">Log scale towers</text>
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'GitHub Stats',
    regularText: regText,
    boldText,
    extraCss: dropCss,
    body
  });
}

/**
 * Allocate 100 squares proportionally across top languages using largest remainder.
 */
function allocate100Squares(languages) {
  if (!languages?.length) return [];
  const top = languages.slice(0, 4);
  const restPct = languages.slice(4).reduce((s, l) => s + (l.percentage ?? 0), 0);
  const items = [...top];
  if (restPct > 0.4) {
    items.push({ name: 'Other', percentage: restPct });
  }

  const totalPct = items.reduce((s, l) => s + (l.percentage ?? 0), 0) || 100;
  const exact = items.map((l) => ((l.percentage ?? 0) / totalPct) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((s, v) => s + v, 0);

  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < order.length && remainder > 0; k += 1) {
    floors[order[k].i] += 1;
    remainder -= 1;
  }

  return items.map((l, i) => ({
    name: l.name,
    squares: floors[i],
    percentage: Number(((l.percentage / totalPct) * 100).toFixed(1))
  })).filter((l) => l.squares > 0);
}

/**
 * 5. Languages card (630x360, half width): 10x10 grid where each square is 1%
 */
export async function renderLanguagesCard(githubData, theme, mode) {
  const width = 630;
  const height = 360;
  const slices = allocate100Squares(githubData.languages);
  const palette =
    mode === 'dark'
      ? [theme.squares[4], theme.squares[3], theme.squares[2], theme.squares[1], theme.secondary]
      : [theme.squares[4], theme.squares[3], theme.squares[2], theme.squares[1], theme.secondary];

  const cells = [];
  slices.forEach((slice, idx) => {
    const color = palette[idx % palette.length];
    slice.color = color;
    for (let k = 0; k < slice.squares; k += 1) {
      cells.push(color);
    }
  });
  while (cells.length < 100) {
    cells.push(theme.squares[0]);
  }

  const gridX0 = 34;
  const gridY0 = 84;
  const cellSize = 21;
  const cellStep = 24;
  const steps = 25;

  let gridSvg = '';
  for (let i = 0; i < 100; i += 1) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX0 + c * cellStep;
    const y = gridY0 + r * cellStep;
    const bucket = Math.min(steps - 1, Math.floor((i / 100) * steps));
    gridSvg += `<rect class="anim-box" style="animation-name:lang-pop-${bucket}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${cells[i]}" />`;
  }

  let legendSvg = '';
  let regText = 'Top Languages 1 square = 1% Sample data';
  let boldText = 'Top Languages Sample data';

  slices.forEach((slice, idx) => {
    const ly = 96 + idx * 44;
    const pctText = `${slice.percentage.toFixed(1)}%`;
    const nameText = truncate(slice.name, 14);
    regText += nameText + pctText;
    boldText += nameText + pctText;

    legendSvg += `
      <g class="anim-box" style="animation-name:lang-legend-${idx}">
        <rect x="312" y="${ly}" width="16" height="16" rx="3" fill="${slice.color}" />
        <text x="338" y="${ly + 13}" font-size="14" font-weight="700" fill="${theme.text}">${esc(nameText)}</text>
        <text x="594" y="${ly + 13}" text-anchor="end" font-size="13.5" font-weight="400" fill="${theme.secondary}">${esc(pctText)}</text>
        <rect x="312" y="${ly + 24}" width="282" height="5" rx="2" fill="${theme.squares[0]}" />
        <rect x="312" y="${ly + 24}" width="${Math.max(4, Math.round((slice.squares / 100) * 282))}" height="5" rx="2" fill="${slice.color}" />
      </g>
    `;
  });

  let legendCss = '';
  for (let idx = 0; idx < slices.length; idx += 1) {
    const t0 = 6 + idx * 3;
    const t1 = t0 + 4;
    legendCss += `
      @keyframes lang-legend-${idx} {
        0%, ${t0}% { opacity: 0; transform: translateX(8px); }
        ${t1}%, 90% { opacity: 1; transform: translateX(0); }
        95%, 100% { opacity: 0; transform: translateX(4px); }
      }
    `;
  }

  const extraCss = `
    ${buildPopKeyframes('lang-pop', steps, { startPct: 0, spanPct: 20, fadePct: 3, holdEndPct: 90, clearEndPct: 96 })}
    ${legendCss}
  `;

  const sampleBadge = githubData.isSample ? renderSampleBadge(theme, 498, 19) : '';
  const body = `
    <rect x="34" y="24" width="12" height="12" rx="2" fill="${theme.squares[3]}" />
    <text x="56" y="35" font-size="14" font-weight="700" fill="${theme.text}">Top Languages</text>
    ${sampleBadge}
    <line x1="34" y1="54" x2="596" y2="54" stroke="${theme.border}" stroke-width="1" />
    ${gridSvg}
    ${legendSvg}
    <text x="34" y="338" font-size="11" font-weight="400" fill="${theme.secondary}">10x10 grid · 1 square = 1%</text>
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'Top Languages',
    regularText: regText,
    boldText,
    extraCss,
    body
  });
}

function contributionLevel(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

/**
 * 6. Streak card (1280x300): full-year graph + longest streak highlight + stats
 */
export async function renderStreakCard(githubData, theme, mode) {
  const width = 1280;
  const height = 300;
  const calendar = githubData.calendar;
  const streaks = computeStreaks(calendar);
  const weeks = (calendar?.weeks ?? []).slice(-53);

  const gX0 = 34;
  const gY0 = 84;
  const cell = 13;
  const step = 16;
  const colSteps = 22;

  const streakDaysList = [];
  weeks.forEach((week, wIdx) => {
    (week.contributionDays ?? []).forEach((day, dIdx) => {
      if (streaks.longestDates.has(day.date)) {
        streakDaysList.push({ wIdx, dIdx, date: day.date });
      }
    });
  });

  const streakRingColor =
    mode === 'dark'
      ? (theme.squares[4].toUpperCase() === '#FFFFFF' ? theme.squares[2] : '#FFFFFF')
      : theme.text;
  const streakLitColor = mode === 'dark' ? mixHex(theme.squares[4], '#FFFFFF', 0.25) : theme.squares[4];

  let graphSvg = '';
  let streakCss = '';
  const streakCount = streakDaysList.length;
  const streakSteps = Math.min(24, Math.max(1, streakCount));

  weeks.forEach((week, wIdx) => {
    const bucket = Math.min(colSteps - 1, Math.floor((wIdx / Math.max(1, weeks.length)) * colSteps));
    (week.contributionDays ?? []).forEach((day, dIdx) => {
      const x = gX0 + wIdx * step;
      const y = gY0 + dIdx * step;
      const lvl = contributionLevel(day.contributionCount ?? 0);
      const fill = theme.squares[lvl];
      graphSvg += `<rect class="anim-box" style="animation-name:cal-pop-${bucket}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}" />`;
    });
  });

  for (let b = 0; b < streakSteps; b += 1) {
    const t0 = 18 + (streakSteps > 1 ? (b / (streakSteps - 1)) * 16 : 0);
    const t1 = t0 + 3;
    streakCss += `
      @keyframes streak-hit-${b} {
        0%, ${t0.toFixed(2)}% { opacity: 0; transform: scale(0.4); }
        ${t1.toFixed(2)}% { opacity: 1; transform: scale(1.22); }
        ${(t1 + 3).toFixed(2)}%, 90% { opacity: 1; transform: scale(1); }
        95%, 100% { opacity: 0; transform: scale(0.4); }
      }
    `;
  }

  streakDaysList.forEach((item, idx) => {
    const x = gX0 + item.wIdx * step;
    const y = gY0 + item.dIdx * step;
    const sb = Math.min(streakSteps - 1, Math.floor((idx / Math.max(1, streakCount)) * streakSteps));
    graphSvg += `<rect class="anim-box" style="animation-name:streak-hit-${sb}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${streakLitColor}" stroke="${streakRingColor}" stroke-width="1.5" />`;
  });

  // Legend below graph
  let legendSquares = '';
  theme.squares.forEach((sq, i) => {
    legendSquares += `<rect x="${74 + i * 16}" y="220" width="12" height="12" rx="2" fill="${sq}" />`;
  });

  const rangeLabel = `${formatShortDate(streaks.rangeStart)} - ${formatShortDate(streaks.rangeEnd)}`;
  const totalStr = streaks.totalContributions.toLocaleString('en-US');
  const currentStr = `${streaks.currentStreak} ${streaks.currentStreak === 1 ? 'day' : 'days'}`;
  const longestStr = `${streaks.longestStreak} ${streaks.longestStreak === 1 ? 'day' : 'days'}`;
  const currentDates =
    streaks.currentStreak > 0
      ? `${formatShortDate(streaks.currentStart)} - ${formatShortDate(streaks.currentEnd)}`
      : 'No active streak';
  const longestDates =
    streaks.longestStreak > 0
      ? `${formatShortDate(streaks.longestStart)} - ${formatShortDate(streaks.longestEnd)}`
      : 'No streak recorded';

  const statBlocks = [
    { label: 'Total Contributions', value: totalStr, dates: rangeLabel, accent: false },
    { label: 'Current Streak', value: currentStr, dates: currentDates, accent: false },
    { label: 'Longest Streak', value: longestStr, dates: longestDates, accent: true }
  ];

  let statsSvg = '';
  let regText = `Contribution Activity Less More Longest streak highlighted Sample data ${rangeLabel}`;
  let boldText = 'Contribution Activity Sample data';

  statBlocks.forEach((sb, idx) => {
    const sy = 76 + idx * 66;
    regText += sb.label + sb.value + sb.dates;
    boldText += sb.label + sb.value;

    statsSvg += `
      <g class="anim-box" style="animation-name:streak-stat-${idx}">
        <rect x="912" y="${sy}" width="334" height="56" rx="8" fill="${theme.squares[0]}" stroke="${sb.accent ? theme.squares[3] : theme.border}" stroke-width="1" />
        <rect x="924" y="${sy + 14}" width="8" height="28" rx="2" fill="${sb.accent ? theme.squares[3] : theme.squares[2]}" />
        <text x="944" y="${sy + 23}" font-size="12" font-weight="700" fill="${theme.secondary}">${esc(sb.label)}</text>
        <text x="944" y="${sy + 43}" font-size="11.5" font-weight="400" fill="${theme.secondary}">${esc(sb.dates)}</text>
        <text x="1232" y="${sy + 35}" text-anchor="end" font-size="20" font-weight="700" fill="${sb.accent ? theme.squares[4] : theme.text}">${esc(sb.value)}</text>
      </g>
    `;
  });

  const statCss = `
    @keyframes streak-stat-0 { 0%, 6% { opacity: 0; transform: translateX(10px); } 12%, 90% { opacity: 1; transform: translateX(0); } 95%, 100% { opacity: 0; transform: translateX(6px); } }
    @keyframes streak-stat-1 { 0%, 10% { opacity: 0; transform: translateX(10px); } 16%, 90% { opacity: 1; transform: translateX(0); } 95%, 100% { opacity: 0; transform: translateX(6px); } }
    @keyframes streak-stat-2 { 0%, 14% { opacity: 0; transform: translateX(10px); } 20%, 90% { opacity: 1; transform: translateX(0); } 95%, 100% { opacity: 0; transform: translateX(6px); } }
  `;

  const extraCss = `
    ${buildPopKeyframes('cal-pop', colSteps, { startPct: 0, spanPct: 16, fadePct: 3, holdEndPct: 90, clearEndPct: 96 })}
    ${streakCss}
    ${statCss}
  `;

  const sampleBadge = githubData.isSample ? renderSampleBadge(theme, 1150, 19) : '';
  const dateHeaderX = githubData.isSample ? 1134 : 1244;

  const body = `
    <rect x="34" y="24" width="12" height="12" rx="2" fill="${theme.squares[3]}" />
    <text x="56" y="35" font-size="14" font-weight="700" fill="${theme.text}">Contribution Activity</text>
    <text x="${dateHeaderX}" y="35" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}">${esc(rangeLabel)}</text>
    ${sampleBadge}
    <line x1="34" y1="54" x2="1246" y2="54" stroke="${theme.border}" stroke-width="1" />
    ${graphSvg}
    <text x="34" y="230" font-size="11.5" font-weight="400" fill="${theme.secondary}">Less</text>
    ${legendSquares}
    <text x="160" y="230" font-size="11.5" font-weight="400" fill="${theme.secondary}">More</text>
    <rect x="234" y="220" width="12" height="12" rx="2" fill="${streakLitColor}" stroke="${streakRingColor}" stroke-width="1.2" />
    <text x="254" y="230" font-size="11.5" font-weight="400" fill="${theme.secondary}">Longest streak highlighted</text>
    ${statsSvg}
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'Contribution Streak & Activity',
    regularText: regText,
    boldText,
    extraCss,
    body
  });
}

/**
 * 7a. Projects Heading Card (1280x76)
 */
export async function renderProjectsHeaderCard(config, theme) {
  const width = 1280;
  const height = 76;
  const count = (config.projects ?? []).length;
  const countLabel = `${count} repositories`;

  let accentSquares = '';
  for (let i = 0; i < 6; i += 1) {
    const shade = theme.squares[Math.min(4, (i % 4) + 1)];
    accentSquares += `<rect class="anim-box" style="animation-name:ph-pop-${i}" x="${34 + i * 16}" y="32" width="12" height="12" rx="2.5" fill="${shade}" />`;
  }

  const extraCss = buildPopKeyframes('ph-pop', 6, {
    startPct: 0,
    spanPct: 14,
    fadePct: 4,
    holdEndPct: 90,
    clearEndPct: 96
  });

  const body = `
    ${accentSquares}
    <text x="144" y="43" font-size="16" font-weight="700" fill="${theme.text}">Featured Projects</text>
    <text x="1244" y="43" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(countLabel)}</text>
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'Featured Projects',
    regularText: countLabel,
    boldText: 'Featured Projects',
    extraCss,
    body
  });
}

/**
 * 7b. Individual Project Card (630x240, half width)
 */
export async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 240;
  const name = truncate(project.name, 34);
  const descLines = wrapText(project.description, 58, 2);
  const lang = truncate(project.language || 'Code', 18);
  const langColor = LANGUAGE_COLORS[project.language] ?? theme.squares[3];
  const tags = (project.tags ?? []).slice(0, 3).map((t) => truncate(t, 14));

  // Decorative 4x2 square motif in top-right
  let cornerSquares = '';
  for (let i = 0; i < 6; i += 1) {
    const cx = 504 + (i % 3) * 16;
    const cy = 24 + Math.floor(i / 3) * 16;
    const shade = theme.squares[(i + index) % 4 + 1];
    cornerSquares += `<rect class="anim-box" style="animation-name:pr-sq-${i}" x="${cx}" y="${cy}" width="12" height="12" rx="2.5" fill="${shade}" />`;
  }

  // Tags rendered right-aligned or left-aligned on bottom row
  let tagsSvg = '';
  let tagX = 596;
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const tag = tags[i];
    const pillW = Math.max(48, tag.length * 8 + 20);
    tagX -= pillW;
    tagsSvg += `
      <g class="anim-box" style="animation-name:pr-sq-${Math.min(5, i + 2)}">
        <rect x="${tagX}" y="182" width="${pillW}" height="26" rx="5" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
        <text x="${tagX + pillW / 2}" y="199" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.secondary}">${esc(tag)}</text>
      </g>
    `;
    tagX -= 8;
  }

  const descSvg = descLines
    .map(
      (line, i) =>
        `<text x="34" y="${106 + i * 24}" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(line)}</text>`
    )
    .join('\n');

  const extraCss = `
    ${buildPopKeyframes('pr-sq', 6, { startPct: 0, spanPct: 16, fadePct: 4, holdEndPct: 90, clearEndPct: 96 })}
    @keyframes pr-body {
      0%, 4% { opacity: 0; transform: translateY(6px); }
      14%, 90% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(4px); }
    }
    .pr-content {
      animation: pr-body 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
  `;

  // Simple repo square icon
  const repoIcon = `
    <g transform="translate(34, 26)">
      <rect x="0" y="0" width="24" height="24" rx="5" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      <rect x="6" y="6" width="5" height="5" rx="1" fill="${theme.squares[3]}" />
      <rect x="13" y="6" width="5" height="5" rx="1" fill="${theme.squares[2]}" />
      <rect x="6" y="13" width="12" height="5" rx="1" fill="${theme.squares[1]}" />
    </g>
  `;

  const body = `
    ${repoIcon}
    ${cornerSquares}
    <g class="pr-content">
      <text x="70" y="44" font-size="18" font-weight="700" fill="${theme.text}">${esc(name)}</text>
      <text x="588" y="44" text-anchor="end" font-size="16" font-weight="700" fill="${theme.squares[3]}">-&gt;</text>
      <line x1="34" y1="68" x2="596" y2="68" stroke="${theme.border}" stroke-width="1" />
      ${descSvg}
      <rect x="34" y="189" width="12" height="12" rx="3" fill="${langColor}" />
      <text x="54" y="199" font-size="13" font-weight="700" fill="${theme.text}">${esc(lang)}</text>
    </g>
    ${tagsSvg}
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: `Project: ${project.name}`,
    regularText: `${descLines.join('')}${lang}${tags.join('')}`,
    boldText: `${name}${lang}${tags.join('')}`,
    extraCss,
    body
  });
}

/**
 * 8. Link Button Card (300x104, 23% width)
 */
export async function renderLinkCard(link, index, theme, mode) {
  const width = 300;
  const height = 104;
  const name = truncate(link.name, 14);
  const handle = truncate(link.handle || link.url, 22);

  let cornerDots = '';
  for (let i = 0; i < 3; i += 1) {
    cornerDots += `<rect class="anim-box" style="animation-name:lk-pop-${i}" x="${246 + i * 12}" y="18" width="8" height="8" rx="2" fill="${theme.squares[Math.min(4, i + 1)]}" />`;
  }

  const iconColor = getIconBrandColor(link.icon || link.name, mode, theme.squares[4]);
  const iconSvg = renderIcon(link.icon || link.name, {
    x: 33,
    y: 36,
    size: 32,
    color: iconColor
  });

  const extraCss = `
    ${buildPopKeyframes('lk-pop', 4, { startPct: index * 2, spanPct: 12, fadePct: 4, holdEndPct: 90, clearEndPct: 96 })}
  `;

  const body = `
    <g class="anim-box" style="animation-name:lk-pop-0">
      <rect x="22" y="25" width="54" height="54" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      ${iconSvg}
    </g>
    <g class="anim-box" style="animation-name:lk-pop-2">
      <text x="90" y="48" font-size="16" font-weight="700" fill="${theme.text}">${esc(name)}</text>
      <text x="90" y="70" font-size="11.5" font-weight="400" fill="${theme.secondary}">${esc(handle)}</text>
    </g>
    ${cornerDots}
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: `Link: ${link.name}`,
    regularText: handle,
    boldText: name,
    extraCss,
    body
  });
}

/**
 * 9. Footer Card (1280x136): "git push origin main", progress bar of squares, "Everything up-to-date"
 */
export async function renderFooterCard(theme) {
  const width = 1280;
  const height = 136;
  const cmdText = '$ git push origin main';
  const doneText = 'Everything up-to-date';
  const sqCount = 36;
  const sqSize = 22;
  const sqStep = 34; // 36*34 - 12 = 1212px -> centered at x = 34!
  const startX = 34;
  const barY = 74;

  let barSvg = '';
  for (let i = 0; i < sqCount; i += 1) {
    const x = startX + i * sqStep;
    const shade = theme.squares[Math.min(4, 1 + Math.floor((i / sqCount) * 4))];
    barSvg += `<rect x="${x}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="4" fill="${theme.squares[0]}" opacity="0.45" />`;
    barSvg += `<rect class="anim-box" style="animation-name:ft-bar-${i}" x="${x}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="4" fill="${shade}" />`;
  }

  let barCss = '';
  for (let i = 0; i < sqCount; i += 1) {
    const t0 = 6 + (i / (sqCount - 1)) * 18; // 6% -> 24%
    const t1 = t0 + 2.5;
    barCss += `
      @keyframes ft-bar-${i} {
        0%, ${t0.toFixed(2)}% { opacity: 0; transform: scale(0.3); }
        ${t1.toFixed(2)}%, 90% { opacity: 1; transform: scale(1); }
        95%, 100% { opacity: 0; transform: scale(0.3); }
      }
    `;
  }

  const extraCss = `
    @keyframes ft-cmd {
      0%, 2% { opacity: 0; transform: translateX(-8px); }
      7%, 90% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(0); }
    }
    @keyframes ft-done {
      0%, 23% { opacity: 0; transform: scale(0.92); }
      28%, 90% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.92); }
    }
    .ft-cmd { animation: ft-cmd 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    .ft-done { transform-box: fill-box; transform-origin: center; animation: ft-done 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    ${barCss}
  `;

  const body = `
    <g class="ft-cmd">
      <rect x="34" y="31" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
      <text x="56" y="42" font-size="15" font-weight="700" fill="${theme.text}">${esc(cmdText)}</text>
    </g>
    <g class="ft-done">
      <rect x="1044" y="24" width="202" height="28" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      <rect x="1056" y="33" width="10" height="10" rx="2" fill="${theme.squares[4]}" />
      <text x="1074" y="42" font-size="13" font-weight="700" fill="${theme.squares[4]}">${esc(doneText)}</text>
    </g>
    ${barSvg}
  `;

  return assembleCardSvg({
    width,
    height,
    theme,
    title: 'Footer — Git Push Progress',
    regularText: `${cmdText}${doneText}`,
    boldText: `${cmdText}${doneText}`,
    extraCss,
    body
  });
}
