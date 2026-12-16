import * as simpleIcons from 'simple-icons';

/**
 * Custom 24x24 SVG icons (both filled & stroked) for tools where simple-icons
 * is missing or uses a less recognizable mark.
 */
const CUSTOM_ICONS = {
  css: {
    mode: 'fill',
    svg: `
      <path d="M3.5 2.5h17l-1.55 17.1L12 21.6l-6.95-2L3.5 2.5zm13.4 4.1H7.1l.25 2.3h7.15l-.25 2.3H9.6l.2 2.2h4.2l-.35 3.1-1.65.5-1.65-.5-.15-1.5H7.9l.25 3.2 3.85 1.1 3.85-1.1.95-10.3.1-2.3z" fill-rule="evenodd" />
    `
  },
  docker: {
    mode: 'fill',
    svg: `
      <rect x="9.5" y="4.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="12.8" y="4.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="6.2" y="7.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="9.5" y="7.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="12.8" y="7.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="2.9" y="10.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="6.2" y="10.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="9.5" y="10.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="12.8" y="10.5" width="2.7" height="2.4" rx="0.4" />
      <rect x="16.1" y="10.5" width="2.7" height="2.4" rx="0.4" />
      <path d="M21.9 12.6c-.6-.4-1.8-.5-2.7-.2-.2-1.1-.9-2-1.9-2.5-.7.7-1 1.8-.8 2.8-.6.4-1.4.6-2.2.6H2.2c-.3 3.9 2.4 7.7 7.8 7.7 5.2 0 9.1-2.4 10.6-6.7.9.1 2-.2 2.6-1.2-.3-.2-.8-.4-1.3-.5z" />
    `
  },
  githubactions: {
    mode: 'stroke',
    svg: `
      <path d="M20 11a8 8 0 0 0-14.6-4.5" />
      <path d="M5 3.5v3.5h3.5" />
      <path d="M4 13a8 8 0 0 0 14.6 4.5" />
      <path d="M19 20.5V17h-3.5" />
      <polygon points="10.5,9 15.5,12 10.5,15" fill="currentColor" stroke="none" />
    `
  },
  rag: {
    mode: 'stroke',
    svg: `
      <rect x="3" y="4" width="11" height="15" rx="2" />
      <path d="M6.2 8.2h4.6" />
      <path d="M6.2 11.5h4.6" />
      <path d="M6.2 14.8h2.6" />
      <circle cx="16.5" cy="14.5" r="3.6" fill="none" />
      <path d="M19.2 17.2l2.3 2.3" />
      <path d="M18.2 4.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" fill="currentColor" stroke="none" />
    `
  },
  pgvector: {
    mode: 'stroke',
    svg: `
      <path d="M12 2.8L20 7.4v9.2L12 21.2 4 16.6V7.4L12 2.8z" />
      <path d="M4 7.4L12 12l8-4.6" />
      <path d="M12 12v9.2" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="2.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="20" cy="7.4" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4" cy="7.4" r="1.2" fill="currentColor" stroke="none" />
    `
  }
};
CUSTOM_ICONS.css3 = CUSTOM_ICONS.css;
CUSTOM_ICONS.cicd = CUSTOM_ICONS.githubactions;
const LINE_ICONS = {
  aws: `
    <path d="M7.5 15.5a4 4 0 0 1-.4-7.98A5.5 5.5 0 0 1 17.8 9.2a3.5 3.5 0 0 1-.3 6.3H7.5z" />
    <path d="M5 18.5c4.2 2.2 9.8 2.2 14 0" />
    <path d="M17.5 17.2l1.8 1.2-1.4 1.7" />
  `,
  amazonaws: null, // aliased to aws below
  linkedin: `
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="M8 11v6" />
    <circle cx="8" cy="7.5" r="0.8" fill="currentColor" stroke="none" />
    <path d="M12 17v-6" />
    <path d="M12 13.2a2.5 2.5 0 0 1 5 0V17" />
  `,
  globe: `
    <circle cx="12" cy="12" r="9" />
    <ellipse cx="12" cy="12" rx="4" ry="9" />
    <path d="M3.5 9h17" />
    <path d="M3.5 15h17" />
  `,
  portfolio: null,
  email: `
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3.5 6.5L12 13l8.5-6.5" />
  `,
  mail: null,
  llm: `
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
    <path d="M9 2v4M12 2v4M15 2v4" />
    <path d="M9 18v4M12 18v4M15 18v4" />
    <path d="M2 9h4M2 12h4M2 15h4" />
    <path d="M18 9h4M18 12h4M18 15h4" />
  `,
  rag: `
    <ellipse cx="8" cy="6" rx="4.5" ry="2.2" />
    <path d="M3.5 6v6c0 1.2 2 2.2 4.5 2.2s4.5-1 4.5-2.2V6" />
    <path d="M3.5 9c0 1.2 2 2.2 4.5 2.2s4.5-1 4.5-2.2" />
    <circle cx="17.5" cy="14.5" r="3.2" />
    <path d="M20 17l2 2" />
    <path d="M12.5 8h3l2 3.2" />
  `,
  code: `
    <path d="M9 8l-4 4 4 4" />
    <path d="M15 8l4 4-4 4" />
    <path d="M13 6l-2 12" />
  `
};

LINE_ICONS.amazonaws = LINE_ICONS.aws;
LINE_ICONS.portfolio = LINE_ICONS.globe;
LINE_ICONS.mail = LINE_ICONS.email;
LINE_ICONS.llmintegration = LINE_ICONS.llm;

const BRAND_FALLBACK_HEX = {
  aws: '#FF9900',
  amazonaws: '#FF9900',
  linkedin: '#0A66C2',
  globe: '#2563EB',
  portfolio: '#2563EB',
  email: '#EA4335',
  mail: '#EA4335',
  llm: '#10B981',
  llmintegration: '#10B981',
  rag: '#0EA5E9',
  css: '#264DE4',
  css3: '#264DE4',
  docker: '#2496ED',
  githubactions: '#2088FF',
  cicd: '#2088FF',
  pgvector: '#336791'
};

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function rgbToHex([r, g, b]) {
  return `#${[r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function relativeLuminance([r, g, b]) {
  const chan = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

/**
 * Resolve the official brand hex color for an icon, keeping readable contrast
 * on both light and dark square tiles.
 */
export function getIconBrandColor(iconKey, mode = 'dark', fallback = 'currentColor') {
  const normalized = String(iconKey ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const exportName = normalized ? `si${normalized[0].toUpperCase()}${normalized.slice(1)}` : '';
  const si = exportName ? simpleIcons[exportName] : null;

  let hex = BRAND_FALLBACK_HEX[normalized] || (si?.hex ? `#${si.hex}` : null);
  if (!hex) return fallback;

  // Specific high-contrast dark-mode brand overrides where official hex is very dark
  if (mode === 'dark') {
    if (normalized === 'django') return '#44B78B';
    if (normalized === 'github') return '#FFFFFF';
    if (normalized === 'css' || normalized === 'css3') return '#3B82F6';
    if (normalized === 'rag') return '#38BDF8';
    if (normalized === 'pgvector') return '#60A5FA';
  }

  const rgb = hexToRgb(hex);
  const lum = relativeLuminance(rgb);

  if (mode === 'dark' && lum < 0.12) {
    return rgbToHex(rgb.map((c) => c + (255 - c) * 0.55));
  }
  if (mode === 'light' && lum > 0.56) {
    return rgbToHex(rgb.map((c) => c * 0.68));
  }
  return hex.toUpperCase();
}

/**
 * Resolve a custom icon, simple-icons SVG path, or crisp 24x24 line icon fallback.
 */
export function renderIcon(iconKey, { x = 0, y = 0, size = 24, color = 'currentColor' } = {}) {
  const normalized = String(iconKey ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const scale = size / 24;

  const custom = CUSTOM_ICONS[normalized];
  if (custom) {
    if (custom.mode === 'fill') {
      return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" fill="${color}" color="${color}">${custom.svg}</g>`;
    }
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" color="${color}">${custom.svg}</g>`;
  }

  const exportName = normalized ? `si${normalized[0].toUpperCase()}${normalized.slice(1)}` : '';
  const si = exportName ? simpleIcons[exportName] : null;

  if (si?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${si.path}" fill="${color}" /></g>`;
  }

  const lineSvg = LINE_ICONS[normalized] || LINE_ICONS.code;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="${color}">${lineSvg}</g>`;
}
