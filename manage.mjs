#!/usr/bin/env node
// Adds games to the site, generates its pages and previews it. Run without arguments for help.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { Ratings } from './server/ratings.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const GAMES = path.join(PUBLIC, 'games');
const LIST = path.join(ROOT, 'games.json');
const CONFIG = path.join(ROOT, 'site.json');
const PREVIEW_RATINGS = path.join(ROOT, 'preview-ratings.sqlite');
const PREVIEW_PASSWORD = 'preview-only';

const HELP = `Usage:
  node manage.mjs add <build folder> [options]   Add a game, or replace it if the title exists
      --title "My Game"        Name (default: folder name)
      --description "..."      One or two sentences
      --controls "..."         Shown next to the game
      --color "#c2410c"        Accent for this game's play button
      --cover <image>          16:9 picture for the home page
      --spine <image>          Tall 148x652 picture with the title in it, for the spine of the case
      --exclude a,b            Top-level files or folders to leave out
  node manage.mjs update <id>      Copy a game again from where it was added
  node manage.mjs remove <id>      Take a game off the site
  node manage.mjs build            Regenerate pages after editing games.json or site.json
  node manage.mjs serve [port]     Preview at http://localhost:8080`;

class UserError extends Error {}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new UserError(`${path.basename(file)} is not valid JSON: ${e.message}`);
  }
}

const slugify = (s) => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const validId = (id) => typeof id === 'string' && id !== '' && id === slugify(id);

function loadGames() {
  const games = readJson(LIST, []);
  if (!Array.isArray(games)) throw new UserError('games.json must be a list: [ ... ]');
  const seen = new Set();
  for (const g of games) {
    // ids become folder names, so nothing but a plain slug is allowed
    if (!validId(g.id)) throw new UserError(`games.json: "${g.id}" is not a valid id (use a-z, 0-9 and dashes)`);
    if (seen.has(g.id)) throw new UserError(`games.json: "${g.id}" is listed twice`);
    seen.add(g.id);
  }
  return games;
}
const saveGames = (games) => fs.writeFileSync(LIST, JSON.stringify(games, null, 2) + '\n');

function findGame(games, id) {
  const game = games.find((g) => g.id === id);
  if (!game) throw new UserError(`No game "${id ?? ''}". Games: ${games.map((g) => g.id).join(', ') || 'none yet'}`);
  return game;
}

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name));
}

// ---------- importing a build ----------

const UNITY_COMPRESSED = /\.(data|wasm|framework\.js|symbols\.json)\.(br|gz)$/;
const UNITY_FILL = `<style>
html,body{margin:0;height:100%;overflow:hidden;background:#000}
#unity-container{position:fixed!important;inset:0!important;transform:none!important;width:100%!important;height:100%!important}
#unity-canvas{width:100%!important;height:100%!important}
#unity-footer{display:none!important}
</style>
`;

function prepareBuild(dir) {
  const indexFile = path.join(dir, 'index.html');
  const original = fs.readFileSync(indexFile, 'utf8');
  let html = original;

  // Unity's .br/.gz files only load if the host sends special headers, which most static hosts
  // don't. Unpacked files work everywhere, and hosts compress them in transit themselves.
  for (const file of listFiles(dir).filter((f) => UNITY_COMPRESSED.test(f))) {
    const data = fs.readFileSync(file);
    fs.writeFileSync(file.slice(0, -3), file.endsWith('.br') ? zlib.brotliDecompressSync(data) : zlib.gunzipSync(data));
    fs.rmSync(file);
    const name = path.basename(file);
    html = html.replaceAll(name, name.slice(0, -3));
  }
  // Unity's default page uses a fixed-size canvas; make it fill the player instead
  if (html.includes('unity-canvas')) html = html.replace(/<\/head>/i, (m) => UNITY_FILL + m);
  if (html !== original) fs.writeFileSync(indexFile, html);

  if (/GODOT_THREADS_ENABLED\s*=\s*true/.test(html))
    console.warn('Warning: this Godot export uses threads, which most static hosts cannot run.\n  Turn off "Thread Support" in the Web export preset and export again.');
  for (const f of listFiles(dir)) {
    const mb = fs.statSync(f).size / 2 ** 20;
    const limit = mb > 100 ? 'GitHub refuses files over 100 MB' : mb > 25 ? 'Cloudflare refuses files over 25 MB' : '';
    if (limit) console.warn(`Warning: ${path.basename(f)} is ${mb.toFixed(1)} MB. ${limit}.`);
  }
}

function importBuild(game) {
  const source = path.resolve(ROOT, game.source);
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) throw new UserError(`Folder not found: ${source}`);
  if (!fs.existsSync(path.join(source, 'index.html')))
    throw new UserError(`No index.html in ${source}\n  Point to the exported web build, not the engine project.`);
  if (!path.relative(source, PUBLIC).startsWith('..') && !path.isAbsolute(path.relative(source, PUBLIC)))
    throw new UserError('That folder contains this site itself. Point to the game build only.');

  const target = path.join(GAMES, game.id, 'build');
  const incoming = target + '.new';
  const skip = new Set(game.exclude ?? []);
  fs.rmSync(incoming, { recursive: true, force: true });
  fs.mkdirSync(incoming, { recursive: true });
  try {
    for (const name of fs.readdirSync(source)) {
      if (skip.has(name)) continue;
      fs.cpSync(path.join(source, name), path.join(incoming, name), {
        recursive: true,
        filter: (f) => !path.basename(f).startsWith('.') && path.basename(f) !== 'node_modules',
      });
    }
    prepareBuild(incoming);
    fs.rmSync(target, { recursive: true, force: true });
    fs.renameSync(incoming, target);
  } finally {
    fs.rmSync(incoming, { recursive: true, force: true });
  }
}

// kind is 'cover' or 'spine': the picture's name on disk and its field in games.json
function setPicture(game, kind, file) {
  const ext = path.extname(file).toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'].includes(ext)) throw new UserError(`The ${kind} must be a png, jpg, webp, gif or avif image.`);
  fs.mkdirSync(path.join(GAMES, game.id), { recursive: true });
  const old = game[kind];
  game[kind] = `${kind}${ext}`;
  fs.copyFileSync(file, path.join(GAMES, game.id, game[kind]));
  if (old && old !== game[kind]) fs.rmSync(path.join(GAMES, game.id, path.basename(old)), { force: true });
}

function add(args) {
  const text = { type: 'string' };
  const { values: o, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { title: text, description: text, controls: text, color: text, cover: text, spine: text, exclude: text },
  });
  if (positionals.length !== 1) throw new UserError('Give exactly one build folder, in quotes if it contains spaces.');
  if (o.color && !/^#[0-9a-f]{6}$/i.test(o.color)) throw new UserError('--color must look like #c2410c');
  const source = path.resolve(positionals[0]);
  const title = o.title ?? path.basename(source);
  const id = slugify(title);
  if (!id) throw new UserError('The title needs at least one letter a-z or digit.');

  const games = loadGames();
  const existing = games.find((g) => g.id === id);
  const game = existing ?? { id, title, description: '', controls: '', color: '#b4371f' };
  for (const k of ['title', 'description', 'controls', 'color']) if (o[k] !== undefined) game[k] = o[k];
  if (o.exclude !== undefined) game.exclude = o.exclude.split(',').map((s) => s.trim()).filter(Boolean);
  // relative, so publishing this project doesn't reveal your user folder
  game.source = path.relative(ROOT, source).replaceAll('\\', '/');
  for (const kind of ['cover', 'spine']) if (o[kind] && !fs.existsSync(o[kind])) throw new UserError(`No such ${kind} picture: ${o[kind]}`);

  importBuild(game);
  for (const kind of ['cover', 'spine']) if (o[kind]) setPicture(game, kind, path.resolve(o[kind]));
  if (!existing) games.push(game);
  saveGames(games);
  build();
  console.log(`${existing ? 'Updated' : 'Added'} "${game.title}" (${id})`);
}

function update([id]) {
  importBuild(findGame(loadGames(), id));
  build();
  console.log(`Updated ${id}`);
}

function remove([id]) {
  const games = loadGames();
  const game = findGame(games, id);
  saveGames(games.filter((g) => g !== game));
  fs.rmSync(path.join(GAMES, game.id), { recursive: true, force: true });
  build();
  console.log(`Removed ${id}. The original in ${game.source} is untouched.`);
}

// ---------- pages ----------

function page({ site, title, description, base, image, url, body, color, kind = color ? 'game-page' : 'home' }) {
  const full = site.url ? site.url.replace(/\/*$/, '/') : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>${kind === 'owner' ? `
<meta name="robots" content="noindex">` : ''}
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">${full ? `
<meta property="og:url" content="${esc(full + url)}">` : ''}${full && image ? `
<meta property="og:image" content="${esc(full + image)}">
<meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="${base}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${base}assets/style.css">
</head>
<body class="${kind}"${color ? ` style="--game:${esc(color)};--on-game:${readableOn(color)}"` : ''}>
${body}
</body>
</html>
`;
}

function readableOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
}

function cover(g, base, eager) {
  return g.cover
    ? `<img src="${base}${esc(g.cover)}" alt="" width="1280" height="720"${eager ? '' : ' loading="lazy"'}>`
    : `<span class="no-cover" aria-hidden="true">${esc(g.title)}</span>`;
}

// Filled in by assets/ratings.js. The comment's maxlength is also in server/ratings.mjs.
function ratings(g) {
  const star = (n) => `<label><input type="radio" name="stars" value="${n}" required><span class="star"></span><span class="unseen">${n} star${n > 1 ? 's' : ''}</span></label>`;
  return `<section class="ratings" id="ratings" data-game="${g.id}" aria-labelledby="ratings-title">
    <div class="heading">
      <h2 id="ratings-title">Ratings</h2>
      <p class="score" id="score"></p>
    </div>
    <form class="comment-card" id="rate" hidden>
      <fieldset class="pick">
        <legend>Your rating</legend>
        ${[1, 2, 3, 4, 5].map(star).join('\n        ')}
      </fieldset>
      <label for="comment">Comment (optional)</label>
      <textarea id="comment" rows="4" maxlength="500" aria-describedby="comment-hint"></textarea>
      <p class="hint" id="comment-hint">What was fun? What should change? Everyone can read this, so leave out personal details.</p>
      <div class="actions">
        <button class="post" id="post" type="submit">Post</button>
        <button class="unrate" id="unrate" type="button" hidden>Remove my rating</button>
      </div>
      <p class="rate-status" id="rate-status" role="status"></p>
    </form>
    <div class="said">
      <ol class="comments" id="comments"></ol>
      <button class="more" id="more" type="button" hidden>Show more comments</button>
    </div>
  </section>`;
}

function build() {
  const site = { title: 'My Games', tagline: '', url: '', ...readJson(CONFIG, {}) };
  const games = loadGames();
  for (const g of games) {
    g.title ||= g.id;
    if (!/^#[0-9a-f]{6}$/i.test(g.color ?? '')) g.color = '#b4371f';
    const dir = path.join(GAMES, g.id, 'build');
    if (!fs.existsSync(path.join(dir, 'index.html'))) throw new UserError(`"${g.id}" is in games.json but has no build. Run: node manage.mjs update ${g.id}`);
    const mb = listFiles(dir).reduce((n, f) => n + fs.statSync(f).size, 0) / 2 ** 20;
    g.size = mb < 1 ? 'Under 1 MB' : `${Math.round(mb)} MB`;
  }

  const colors = (g) => `--game:${g.color};--on-game:${readableOn(g.color)}`;
  const front = (g) => `<span class="front">
      <span class="front-title">${esc(g.title)}</span>
      <span class="cover">${cover(g, `games/${g.id}/`)}</span>
    </span>`;
  const spine = (g) => `<span class="spine"><span class="insert-card">
      <span class="spine-brand" aria-hidden="true">${esc(site.title)}</span>
      ${g.spine
    ? `<img class="spine-art" src="games/${g.id}/${esc(g.spine)}" alt="${esc(g.title)}">`
    : `<span class="spine-title${g.title.length > 16 ? ' long' : g.title.length > 12 ? ' medium' : ''}">${esc(g.title)}</span>`}
      <span class="spine-foot" aria-hidden="true"></span>
    </span></span>`;
  const boxes = games.map((g) => `  <li><a class="box" id="${g.id}" href="games/${g.id}/index.html" style="${colors(g)}">
    ${spine(g)}
  </a></li>`).join('\n');
  // the opened case: the lid's inside is the left panel, the tray with the cartridge the right one
  const cases = games.map((g) => `<dialog class="case" id="case-${g.id}" aria-modal="true" aria-labelledby="title-${g.id}" style="${colors(g)}">
  <div class="spread">
    <div class="case-side" aria-hidden="true">${spine(g)}</div>
    <div class="tray">
      <a class="insert" href="games/${g.id}/index.html" aria-label="Play ${esc(g.title)}" autofocus>
        <span class="cart"><span class="label">
          <span class="cover">${cover(g, `games/${g.id}/`)}</span>
          <span class="name">${esc(g.title)}</span>
        </span></span>
        <span class="insert-text">Play</span>
      </a>
    </div>
    <div class="lid">
      <div class="lid-front" aria-hidden="true">${front(g)}</div>
      <div class="manual">
        <div class="manual-text" tabindex="-1">
          <h2 id="title-${g.id}">${esc(g.title)}</h2>
          <a class="rated" href="games/${g.id}/index.html#ratings" data-rated="${g.id}">Ratings and comments</a>${g.description ? `
          <p>${esc(g.description)}</p>` : ''}
          <dl>${g.controls ? `
            <div><dt>Controls</dt><dd>${esc(g.controls)}</dd></div>` : ''}
            <div><dt>Download</dt><dd>${g.size}</dd></div>
          </dl>
        </div>
        <button class="close" type="button">Close</button>
      </div>
    </div>
  </div>
</dialog>`).join('\n');

  fs.writeFileSync(path.join(PUBLIC, 'index.html'), page({
    site, title: site.title, description: site.tagline, base: '', url: '',
    image: games[0]?.cover && `games/${games[0].id}/${games[0].cover}`,
    body: `<header class="masthead">
  <h1>${esc(site.title)}</h1>${site.tagline ? `
  <p>${esc(site.tagline)}</p>` : ''}
</header>
<main>
${games.length ? `<ul class="shelf">\n${boxes}\n</ul>` : '<p class="empty">No games here yet.</p>'}
</main>
${cases}
<div class="deck" aria-hidden="true">
  <div class="console" id="console">
    <div class="console-back"></div>
    <div class="console-front">
      <span class="power"></span>
      <span class="badge">${esc(site.title)}</span>
      <span class="ports"></span>
    </div>
  </div>
</div>
<script src="assets/saves.js"></script>
<script src="assets/shelf.js"></script>
<script src="assets/ratings.js"></script>`,
  }));

  for (const g of games) {
    fs.writeFileSync(path.join(GAMES, g.id, 'index.html'), page({
      site, title: `${g.title} – ${site.title}`, description: g.description, base: '../../', color: g.color,
      url: `games/${g.id}/`, image: g.cover && `games/${g.id}/${g.cover}`,
      body: `<nav class="back"><a href="../../index.html">← Back to the shelf</a></nav>
<main class="player">
  <div class="stage" id="stage" data-id="${g.id}" data-src="build/index.html" data-title="${esc(g.title)}">
    <span class="cover">${cover(g, '', true)}</span>
    <button class="play" id="play" type="button">Play</button>
    <button class="leave" id="leave" type="button" hidden>Exit full screen</button>
  </div>
  <div class="details">
    <div class="heading">
      <h1>${esc(g.title)}</h1>
      <button class="fullscreen" id="fullscreen" type="button" hidden>Full screen</button>
    </div>
    <p class="about">${esc(g.description)}</p>
    <dl>${g.controls ? `
      <div><dt>Controls</dt><dd>${esc(g.controls)}</dd></div>` : ''}
      <div><dt>Download</dt><dd>${g.size}</dd></div>
    </dl>
  </div>
  ${ratings(g)}
</main>
<script src="../../assets/saves.js"></script>
<script src="../../assets/player.js"></script>
<script src="../../assets/ratings.js"></script>`,
    }));
  }

  fs.mkdirSync(path.join(PUBLIC, 'owner'), { recursive: true });
  fs.writeFileSync(path.join(PUBLIC, 'owner', 'index.html'), page({
    site, title: `Feedback – ${site.title}`, description: 'For the owner of this site.', base: '../', url: 'owner/', kind: 'owner',
    body: `<nav class="back"><a href="../index.html">← Back to the shelf</a></nav>
<main class="feedback" id="feedback" data-titles="${esc(JSON.stringify(Object.fromEntries(games.map((g) => [g.id, g.title]))))}">
  <h1>Feedback</h1>
  <form class="comment-card" id="enter">
    <input type="text" name="username" value="owner" autocomplete="username" hidden>
    <label for="password">Owner's password</label>
    <input type="password" id="password" autocomplete="current-password" required>
    <div class="actions"><button class="post" type="submit">Open</button></div>
    <p class="rate-status" id="enter-status" role="status"></p>
  </form>
  <div id="report" hidden>
    <div class="wide"><table>
      <thead><tr><th scope="col">Game</th><th scope="col">Average</th><th scope="col">Ratings</th><th scope="col">Comments</th>${[5, 4, 3, 2, 1].map((n) => `<th scope="col">${n}★</th>`).join('')}</tr></thead>
      <tbody id="games"></tbody>
    </table></div>
    <div class="heading">
      <h2>Newest</h2>
      <label>Show <select id="which"><option value="">all games</option></select></label>
    </div>
    <p class="rate-status" id="report-status" role="status"></p>
    <ol class="comments" id="entries"></ol>
    <button class="more" id="older" type="button" hidden>Show older</button>
  </div>
</main>
<script src="../assets/owner.js"></script>`,
  }));
  fs.writeFileSync(path.join(PUBLIC, '.nojekyll'), ''); // GitHub Pages: serve files untouched
}

// ---------- preview ----------

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

// Ratings made in the preview stay on this computer, in preview-ratings.sqlite
async function previewRatings() {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch {
    console.warn('Ratings need Node.js 22.13 or newer to work in the preview.');
    return null;
  }
  const db = new DatabaseSync(PREVIEW_RATINGS);
  const sql = { exec: (query, ...values) => { const rows = db.prepare(query).all(...values); return { toArray: () => rows }; } };
  return new Ratings({ sql, games: loadGames().map((g) => g.id), password: PREVIEW_PASSWORD });
}

async function answerApi(ratings, req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const request = new Request(new URL(req.url, 'http://localhost'), {
    method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
  const response = await ratings.handle(request, req.socket.remoteAddress);
  res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
}

async function serve([portArg = '8080']) {
  const port = Number(portArg);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new UserError(`Not a port number: ${portArg}`);
  build();
  const ratings = await previewRatings();
  http.createServer((req, res) => {
    const fail = (code) => res.writeHead(code, { 'Content-Type': 'text/plain' }).end(http.STATUS_CODES[code]);
    if (ratings && req.url.startsWith('/api/')) return answerApi(ratings, req, res).catch((e) => { console.error(e); fail(500); });
    let pathname;
    try { pathname = decodeURIComponent(req.url.split('?')[0]); } catch { return fail(400); }
    let file = path.join(PUBLIC, pathname);
    if (pathname.includes('\0') || (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep))) return fail(404);
    let stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat?.isDirectory()) {
      if (!pathname.endsWith('/')) return res.writeHead(301, { Location: encodeURI(pathname.replace(/^\/+/, '/')) + '/' }).end();
      file = path.join(file, 'index.html');
      stat = fs.statSync(file, { throwIfNoEntry: false });
    }
    if (!stat?.isFile()) return fail(404);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  }).on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: node manage.mjs serve ${port + 1}` : e.message);
    process.exit(1);
  }).listen(port, 'localhost', () => console.log(`Preview: http://localhost:${port}  (Ctrl+C to stop)\nFeedback: http://localhost:${port}/owner/  (password: ${PREVIEW_PASSWORD})`));
}

const commands = { add, update, remove, build: () => { build(); console.log('Pages rebuilt.'); }, serve };
const [name, ...rest] = process.argv.slice(2);
try {
  if (Object.hasOwn(commands, name ?? '')) await commands[name](rest);
  else {
    console.log(HELP);
    if (name && !['help', '--help', '-h'].includes(name)) process.exitCode = 1;
  }
} catch (e) {
  if (!(e instanceof UserError) && !e.code?.startsWith('ERR_PARSE_ARGS')) throw e;
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
