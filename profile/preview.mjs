import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');
const CONFIG_PATH = path.join(__dirname, 'config.json');

const PORT = Number(process.env.PORT || 4321);

function buildColumnHtml(mode, config) {
  const projects = config.projects || [];
  const links = config.links || [];
  const img = (name, alt, width = '100%') =>
    `<img src="/cards/${name}-${mode}.svg" alt="${alt.replaceAll('"', '&quot;')}" style="width:${width};display:block;">`;

  const pairRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const items = projects.slice(i, i + 2).map((p, off) =>
      `<a href="${p.url}" target="_blank" rel="noreferrer" style="width:49%;display:block;">${img(`project-${i + off + 1}`, p.name, '100%')}</a>`
    );
    pairRows.push(`<div class="row pair">${items.join('')}</div>`);
  }

  const linkRow = `<div class="row links">${links
    .map((l, i) => `<a href="${l.url}" target="_blank" rel="noreferrer" style="width:23%;display:block;">${img(`link-${i + 1}`, l.label, '100%')}</a>`)
    .join('')}</div>`;

  return `<section class="readme-wrap ${mode}">
    <div class="mode-label">${mode === 'light' ? 'LIGHT MODE' : 'DARK MODE'} · 830px README width</div>
    <div class="readme">
      <div class="row">${img('header', 'Header')}</div>
      <div class="row">${img('about', 'About git log')}</div>
      <div class="row">${img('stack', 'Tech Stack')}</div>
      <div class="row pair">
        <div style="width:49%">${img('stats', 'Stats')}</div>
        <div style="width:49%">${img('languages', 'Languages')}</div>
      </div>
      <div class="row">${img('streak', 'Contributions and Streak')}</div>
      <div class="row">${img('projects-heading', 'Projects')}</div>
      ${pairRows.join('\n')}
      ${linkRow}
      <div class="row">${img('footer', 'Footer')}</div>
    </div>
  </section>`;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${config.name} — GitHub Profile Cards Preview</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: #1a1a1d;
      color: #f4f4f5;
    }
    header.bar {
      max-width: 1700px;
      margin: 0 auto 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 18px;
      background: #27272a;
      border: 1px solid #3f3f46;
      border-radius: 12px;
    }
    header.bar h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    .controls { display: flex; gap: 8px; }
    button {
      font: inherit;
      font-size: 12px;
      padding: 7px 14px;
      border-radius: 8px;
      border: 1px solid #52525b;
      background: #18181b;
      color: #e4e4e7;
      cursor: pointer;
    }
    button.active {
      background: #E1141A;
      border-color: #E1141A;
      color: #ffffff;
    }
    .stage {
      max-width: 1700px;
      margin: 0 auto;
      display: flex;
      gap: 24px;
      justify-content: center;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .readme-wrap {
      width: 830px;
      max-width: 100%;
      padding: 16px;
      border-radius: 14px;
      border: 1px solid #3f3f46;
    }
    .readme-wrap.light {
      background: #ffffff;
      color: #1f2328;
      border-color: #d0d7de;
    }
    .readme-wrap.dark {
      background: #0d1117;
      color: #e6edf3;
      border-color: #30363d;
    }
    .mode-label {
      font-size: 11px;
      opacity: 0.65;
      margin-bottom: 12px;
      letter-spacing: 0.06em;
    }
    .readme {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .row { width: 100%; }
    .row.pair {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 2%;
    }
    .row.links {
      display: flex;
      justify-content: center;
      gap: 16px;
    }
    body[data-mode="light"] .readme-wrap.dark { display: none; }
    body[data-mode="dark"] .readme-wrap.light { display: none; }
    .hint {
      font-size: 11px;
      opacity: 0.65;
    }
  </style>
</head>
<body data-mode="both">
  <header class="bar">
    <div>
      <h1>@${config.username} — Animated SVG Profile Cards Preview</h1>
      <div class="hint">Rendered with real &lt;img&gt; tags (GitHub rules: no JS, no external files, embedded JetBrains Mono).</div>
    </div>
    <div class="controls">
      <button data-set="both" class="active">Side by Side</button>
      <button data-set="light">Light Only</button>
      <button data-set="dark">Dark Only</button>
    </div>
  </header>
  <main class="stage">
    ${buildColumnHtml('light', config)}
    ${buildColumnHtml('dark', config)}
  </main>
  <script>
    const buttons = document.querySelectorAll('button[data-set]');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        document.body.dataset.mode = btn.dataset.set;
        buttons.forEach(b => b.classList.toggle('active', b === btn));
      });
    });
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildHtml(config));
      return;
    }
    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const fileName = path.basename(urlPath);
      const data = await readFile(path.join(CARDS_DIR, fileName));
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/`);
});
