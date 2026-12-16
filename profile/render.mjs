import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeaderCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from './cards-builders.mjs';
import { extractPortraitGrid } from './lib/portrait.mjs';
import { buildSampleGithubData } from './lib/sample-data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const DEFAULT_COLORS = {
  light: {
    card: '#FFFFFF',
    border: '#E5E7EB',
    text: '#111827',
    secondary: '#6B7280',
    squares: ['#E5E7EB', '#D1D5DB', '#9CA3AF', '#4B5563', '#111827']
  },
  dark: {
    card: '#0B0C0F',
    border: '#262B36',
    text: '#FFFFFF',
    secondary: '#94A3B8',
    squares: ['#161920', '#334155', '#64748B', '#CBD5E1', '#FFFFFF']
  }
};

function pictureTag({ darkSrc, lightSrc, alt, width }) {
  const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="${escAttr(darkSrc)}" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="${escAttr(lightSrc)}" />`,
    `  <img src="${escAttr(lightSrc)}" alt="${escAttr(alt)}" width="${width}" />`,
    '</picture>'
  ].join('\n');
}

function buildReadme(config, projects, links, headerBase = 'header') {
  const name = config.shortName || config.username;
  const fullBlock = (base, alt) =>
    `<p align="center">\n${pictureTag({
      darkSrc: `profile/cards/${base}-dark.svg`,
      lightSrc: `profile/cards/${base}-light.svg`,
      alt,
      width: '100%'
    })}\n</p>`;

  const statsLangPair = `<p align="center">\n${pictureTag({
    darkSrc: 'profile/cards/stats-dark.svg',
    lightSrc: 'profile/cards/stats-light.svg',
    alt: `${name} GitHub Stats`,
    width: '49%'
  })}\n${pictureTag({
    darkSrc: 'profile/cards/languages-dark.svg',
    lightSrc: 'profile/cards/languages-light.svg',
    alt: `${name} Top Languages`,
    width: '49%'
  })}\n</p>`;

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, offset) => {
      const idx = i + offset + 1;
      return `<a href="${p.url}">\n${pictureTag({
        darkSrc: `profile/cards/project-${idx}-dark.svg`,
        lightSrc: `profile/cards/project-${idx}-light.svg`,
        alt: `${p.name}: ${p.description}`,
        width: '49%'
      })}\n</a>`;
    });
    projectRows.push(`<p align="center">\n${pair.join('\n')}\n</p>`);
  }

  const linkItems = links.map((l, idx) => {
    const num = idx + 1;
    return `<a href="${l.url}">\n${pictureTag({
      darkSrc: `profile/cards/link-${num}-dark.svg`,
      lightSrc: `profile/cards/link-${num}-light.svg`,
      alt: `${l.name}: ${l.handle || l.url}`,
      width: '23%'
    })}\n</a>`;
  });

  return [
    fullBlock(headerBase, `${name} — ${config.role}`),
    '',
    fullBlock('about', `${name} — About git log`),
    '',
    fullBlock('stack', `${name} — Tech Stack`),
    '',
    statsLangPair,
    '',
    fullBlock('streak', `${name} — Contribution Streak`),
    '',
    fullBlock('projects-header', 'Featured Projects'),
    '',
    ...projectRows.flatMap((row) => [row, '']),
    `<p align="center">\n${linkItems.join('\n')}\n</p>`,
    '',
    fullBlock('footer', 'git push origin main — Everything up-to-date'),
    ''
  ].join('\n');
}

async function loadGithubData(config) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    console.log('No profile/data/github.json found; rendering with sample data.');
    return buildSampleGithubData(config);
  }
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const githubData = await loadGithubData(config);
  const colors = {
    light: { ...DEFAULT_COLORS.light, ...(config.colors?.light ?? {}) },
    dark: { ...DEFAULT_COLORS.dark, ...(config.colors?.dark ?? {}) }
  };

  const photoPath = config.photo ? path.resolve(ROOT_DIR, config.photo) : null;
  const portraitGrid = photoPath ? await extractPortraitGrid(photoPath, config.photoCrop, 40) : null;
  if (photoPath && !portraitGrid) {
    console.warn('Warning: could not read photo; rendering full-width header without portrait.');
  }

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const projects = (config.projects ?? []).slice(0, 4);
  const links = (config.links ?? []).slice(0, 4);
  const headerBase = portraitGrid ? 'header' : 'header-wide';
  const modes = ['light', 'dark'];
  let writtenCount = 0;

  for (const mode of modes) {
    const theme = colors[mode];
    const headerSvg = await renderHeaderCard(config, theme, mode, portraitGrid);
    const outputs = [
      ['header', headerSvg],
      ['header-wide', headerSvg],
      ['about', await renderAboutCard(config, theme)],
      ['stack', await renderStackCard(config, theme, mode)],
      ['stats', await renderStatsCard(githubData, theme)],
      ['languages', await renderLanguagesCard(githubData, theme, mode)],
      ['streak', await renderStreakCard(githubData, theme, mode)],
      ['projects-header', await renderProjectsHeaderCard(config, theme)],
      ['footer', await renderFooterCard(theme)]
    ];

    for (let i = 0; i < projects.length; i += 1) {
      outputs.push([`project-${i + 1}`, await renderProjectCard(projects[i], i, theme)]);
    }

    for (let i = 0; i < links.length; i += 1) {
      outputs.push([`link-${i + 1}`, await renderLinkCard(links[i], i, theme, mode)]);
    }

    await Promise.all(
      outputs.map(([name, svg]) =>
        fs.writeFile(path.join(CARDS_DIR, `${name}-${mode}.svg`), svg, 'utf8')
      )
    );
    writtenCount += outputs.length;
  }

  const readme = buildReadme(config, projects, links, headerBase);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`Rendered ${writtenCount} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
