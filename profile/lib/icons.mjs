import * as simpleIcons from 'simple-icons';

/**
 * Simple 24x24 line icons used when simple-icons does not provide a brand icon.
 */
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
  code: `
    <path d="M9 8l-4 4 4 4" />
    <path d="M15 8l4 4-4 4" />
    <path d="M13 6l-2 12" />
  `
};

LINE_ICONS.amazonaws = LINE_ICONS.aws;
LINE_ICONS.portfolio = LINE_ICONS.globe;
LINE_ICONS.mail = LINE_ICONS.email;

/**
 * Resolve a simple-icons SVG path or fall back to a crisp 24x24 line icon.
 */
export function renderIcon(iconKey, { x = 0, y = 0, size = 24, color = 'currentColor' } = {}) {
  const normalized = String(iconKey ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const exportName = normalized ? `si${normalized[0].toUpperCase()}${normalized.slice(1)}` : '';
  const si = exportName ? simpleIcons[exportName] : null;
  const scale = size / 24;

  if (si?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${si.path}" fill="${color}" /></g>`;
  }

  const lineSvg = LINE_ICONS[normalized] || LINE_ICONS.code;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="${color}">${lineSvg}</g>`;
}
