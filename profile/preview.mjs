import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const PORT = Number(process.env.PORT || 4173);

function buildColumnHtml(mode, config) {
  const projects = (config.projects ?? []).slice(0, 4);
  const links = (config.links ?? []).slice(0, 4);
  const headerBase = config.photo ? 'header' : 'header-wide';
  const img = (name, width, alt) =>
    `<img src="/profile/cards/${name}-${mode}.svg" alt="${alt}" style="width:${width};height:auto;display:inline-block;vertical-align:top;" />`;

  const projectPairs = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, o) => {
      const n = i + o + 1;
      return `<a href="${p.url}" target="_blank" rel="noreferrer">${img(`project-${n}`, '49%', p.name)}</a>`;
    });
    projectPairs.push(`<div class="row">${pair.join('')}</div>`);
  }

  const linkRow = links
    .map(
      (l, i) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer">${img(`link-${i + 1}`, '23%', l.name)}</a>`
    )
    .join('');

  return `
    <section class="readme-pane ${mode}">
      <div class="pane-label">${mode.toUpperCase()} MODE · GitHub README width (896px)</div>
      <div class="row">${img(headerBase, '100%', 'Header')}</div>
      <div class="row">${img('about', '100%', 'About')}</div>
      <div class="row">${img('stack', '100%', 'Tech Stack')}</div>
      <div class="row">${img('stats', '49%', 'Stats')}${img('languages', '49%', 'Languages')}</div>
      <div class="row">${img('streak', '100%', 'Streak')}</div>
      <div class="row">${img('projects-header', '100%', 'Projects')}</div>
      ${projectPairs.join('\n')}
      <div class="row links-row">${linkRow}</div>
      <div class="row">${img('footer', '100%', 'Footer')}</div>
    </section>
  `;
}

async function buildHtml() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: #0b0c0f;
      color: #ffffff;
    }
    header {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .controls { display: flex; gap: 8px; }
    button {
      background: #161920;
      color: #ffffff;
      border: 1px solid #262b36;
      padding: 8px 14px;
      border-radius: 6px;
      cursor: pointer;
      font-family: inherit;
      font-size: 13px;
    }
    button.active { background: #ffffff; color: #0b0c0f; border-color: #ffffff; }
    .stage {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 896px), 1fr));
      gap: 24px;
      justify-items: center;
    }
    .readme-pane {
      width: 100%;
      max-width: 896px;
      padding: 24px;
      border-radius: 10px;
    }
    .readme-pane.light {
      background: #ffffff;
      color: #1f2328;
      border: 1px solid #d0d7de;
    }
    .readme-pane.dark {
      background: #0d1117;
      color: #e6edf3;
      border: 1px solid #30363d;
    }
    .pane-label {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-bottom: 14px;
      opacity: 0.75;
    }
    .row {
      text-align: center;
      margin-bottom: 12px;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 1.5%;
    }
    .row a { display: contents; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <header>
    <div><strong>@${config.username}</strong> — Animated SVG Profile Cards Preview</div>
    <div class="controls">
      <button id="btn-both" class="active" onclick="setMode('both')">Side-by-Side</button>
      <button id="btn-light" onclick="setMode('light')">Light Only</button>
      <button id="btn-dark" onclick="setMode('dark')">Dark Only</button>
    </div>
  </header>
  <main class="stage">
    ${buildColumnHtml('light', config)}
    ${buildColumnHtml('dark', config)}
  </main>
  <script>
    function setMode(mode) {
      const light = document.querySelector('.readme-pane.light');
      const dark = document.querySelector('.readme-pane.dark');
      light.classList.toggle('hidden', mode === 'dark');
      dark.classList.toggle('hidden', mode === 'light');
      document.querySelectorAll('.controls button').forEach(b => b.classList.remove('active'));
      document.getElementById('btn-' + mode).classList.add('active');
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/' || reqPath === '/index.html') {
      const html = await buildHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (reqPath.startsWith('/profile/cards/') && reqPath.endsWith('.svg')) {
      const safeName = path.basename(reqPath);
      const svgPath = path.join(ROOT_DIR, 'profile', 'cards', safeName);
      const svg = await fs.readFile(svgPath);
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/`);
});
