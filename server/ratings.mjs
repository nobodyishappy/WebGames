// Star ratings and comments: the rules and the storage. Nothing here depends on Cloudflare, so the
// live site (worker.mjs) and the preview (manage.mjs) share it.
//
//   GET    /api/ratings            average and count of every game
//   GET    /api/ratings/<game>     one game, with its newest comments and the player's own rating
//   PUT    /api/ratings/<game>     { stars, comment }: rate, or replace your rating
//   DELETE /api/ratings/<game>     take your rating back
//   GET    /api/owner              everything, newest first (needs the owner's password)
//   DELETE /api/owner/<id>         delete a rating, or only its comment with ?only=comment
//
// Players have no accounts. Each browser makes up a random id and sends it as X-Player: it is what
// lets a player change their rating, so it is never sent to anyone else.

const MAX_COMMENT = 500; // also the maxlength in manage.mjs
const COMMENTS_PER_PAGE = 20;
const OWNER_PER_PAGE = 100;
const CHANGES_PER_DAY = 60; // per network, which a family or a school shares
const WRONG_PASSWORDS_PER_DAY = 20;
const MIN_PASSWORD = 12;

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

// One home gets a whole /64 of IPv6 addresses, so only the first half says who it is
function network(address) {
  if (!address.includes(':') || address.includes('.')) return address;
  const [head, tail] = address.split('::');
  const groups = head ? head.split(':') : [];
  const after = tail ? tail.split(':') : [];
  if (tail !== undefined) while (groups.length + after.length < 8) groups.push('0');
  return [...groups, ...after].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

function cleanComment(text) {
  if (text === undefined) return '';
  if (typeof text !== 'string') throw new Refusal(400, 'The comment must be text.');
  const clean = text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ')
    // control characters, and the ones that make text run backwards over its surroundings
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\n{3,}/g, '\n\n').trim();
  if (!/[^\p{C}\p{Z}\s]/u.test(clean)) return ''; // nothing visible
  if (clean.length > MAX_COMMENT) throw new Refusal(400, `Comments can have up to ${MAX_COMMENT} characters.`);
  if (/https?:\/\/|www\.\S/i.test(clean)) throw new Refusal(400, 'Comments can’t contain links.');
  return clean;
}

// Where the next page starts: "<time>-<id>" of the last row on this one
function cursor(text) {
  if (!text) return [Number.MAX_SAFE_INTEGER, 0];
  if (!/^\d{1,15}-\d{1,15}$/.test(text)) throw new Refusal(400, 'Unknown page.');
  return text.split('-').map(Number);
}
function cut(rows, size) {
  const more = rows.length > size;
  const page = rows.slice(0, size);
  return { page, next: more ? `${page.at(-1).updated}-${page.at(-1).id}` : null };
}

export class Ratings {
  #sql;
  #games;
  #password;
  #now;
  #totals = null; // kept in memory: every visit to the home page asks for it

  /** sql.exec(query, ...values).toArray(), as in a Durable Object's storage. games: a list of ids. */
  constructor({ sql, games, password = '', now = Date.now }) {
    this.#sql = sql;
    this.#games = new Set(games);
    this.#password = password;
    this.#now = now;
    for (const query of [
      `CREATE TABLE IF NOT EXISTS ratings (
        id INTEGER PRIMARY KEY AUTOINCREMENT, game TEXT NOT NULL, player TEXT NOT NULL,
        stars INTEGER NOT NULL, comment TEXT NOT NULL, updated INTEGER NOT NULL, UNIQUE (game, player))`,
      `CREATE INDEX IF NOT EXISTS comments ON ratings (game, updated, id) WHERE comment <> ''`,
      `CREATE TABLE IF NOT EXISTS today (day INTEGER NOT NULL, salt TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS used (who TEXT PRIMARY KEY, times INTEGER NOT NULL)`,
    ]) this.#rows(query);
  }

  #rows(query, ...values) {
    return this.#sql.exec(query, ...values).toArray();
  }

  /** Answers a request to /api/. address: the visitor's IP address. */
  async handle(request, address) {
    try {
      return json(await this.#answer(request, address));
    } catch (e) {
      if (e instanceof Refusal) return json({ error: e.message }, e.status);
      throw e;
    }
  }

  async #answer(request, address) {
    const { pathname, searchParams } = new URL(request.url);
    const [, , section, item, ...rest] = pathname.split('/');
    const route = `${request.method} ${section}${item === undefined ? '' : '/*'}`;
    if (rest.length) throw new Refusal(404, 'Not found.');
    if (route === 'GET ratings') return this.#allTotals();
    if (route === 'GET ratings/*') return this.#game(this.#known(item), this.#player(request, false), searchParams.get('before'));
    if (route === 'PUT ratings/*') return this.#rate(this.#known(item), this.#player(request, true), await this.#body(request), address);
    if (route === 'DELETE ratings/*') return this.#unrate(this.#known(item), this.#player(request, true));
    if (section === 'owner') {
      await this.#checkOwner(request, address);
      if (route === 'GET owner') return this.#everything(searchParams.get('game'), searchParams.get('before'));
      if (route === 'DELETE owner/*') return this.#moderate(Number(item), searchParams.get('only') === 'comment');
    }
    throw new Refusal(404, 'Not found.');
  }

  // ---------- players ----------

  #known(game) {
    if (!this.#games.has(game)) throw new Refusal(404, 'There is no such game.');
    return game;
  }

  #player(request, needed) {
    const id = request.headers.get('X-Player') ?? '';
    if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return id;
    if (needed) throw new Refusal(400, 'The player id is missing.');
    return '';
  }

  async #body(request) {
    // a browser always says how long it is
    if (!(Number(request.headers.get('Content-Length') ?? NaN) <= 10_000)) throw new Refusal(413, 'That is too long.');
    try {
      return Object(JSON.parse(await request.text()));
    } catch {
      throw new Refusal(400, 'That could not be read.');
    }
  }

  #allTotals() {
    if (!this.#totals) {
      const rows = this.#rows('SELECT game, COUNT(*) AS count, AVG(stars) AS average FROM ratings GROUP BY game');
      this.#totals = Object.fromEntries(rows.filter((r) => this.#games.has(r.game)).map(({ game, count, average }) => [game, { count, average }]));
    }
    return this.#totals;
  }

  #game(game, player, before) {
    const rows = this.#rows(
      `SELECT id, player, stars, comment, updated FROM ratings
       WHERE game = ? AND comment <> '' AND (updated, id) < (?, ?) ORDER BY updated DESC, id DESC LIMIT ?`,
      game, ...cursor(before), COMMENTS_PER_PAGE + 1);
    const { page, next } = cut(rows, COMMENTS_PER_PAGE);
    const [mine] = player ? this.#rows('SELECT stars, comment FROM ratings WHERE game = ? AND player = ?', game, player) : [];
    return {
      ...(this.#allTotals()[game] ?? { count: 0, average: null }),
      mine: mine ?? null,
      comments: page.map((r) => ({ stars: r.stars, comment: r.comment, updated: r.updated, mine: r.player === player })),
      next,
    };
  }

  async #rate(game, player, { stars, comment }, address) {
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Refusal(400, 'Pick 1 to 5 stars.');
    const text = cleanComment(comment);
    const who = await this.#visitor('rate', address);
    if (this.#times(who) >= CHANGES_PER_DAY) throw new Refusal(429, 'Too many ratings from your network today. Try again tomorrow.');
    this.#count(who);
    this.#rows(
      `INSERT INTO ratings (game, player, stars, comment, updated) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (game, player) DO UPDATE SET stars = excluded.stars, comment = excluded.comment, updated = excluded.updated`,
      game, player, stars, text, this.#now());
    this.#totals = null;
    return this.#game(game, player);
  }

  #unrate(game, player) {
    this.#rows('DELETE FROM ratings WHERE game = ? AND player = ?', game, player);
    this.#totals = null;
    return this.#game(game, player);
  }

  // ---------- daily limits ----------

  // Addresses are never stored: only a hash, whose random salt is thrown away with it every day
  async #visitor(kind, address) {
    const day = Math.floor(this.#now() / 86_400_000);
    let [today] = this.#rows('SELECT day, salt FROM today');
    if (today?.day !== day) {
      today = { day, salt: crypto.randomUUID() };
      this.#rows('DELETE FROM today');
      this.#rows('DELETE FROM used');
      this.#rows('INSERT INTO today (day, salt) VALUES (?, ?)', day, today.salt);
    }
    return hash(`${today.salt} ${kind} ${network(address)}`);
  }
  #times(who) {
    return this.#rows('SELECT times FROM used WHERE who = ?', who)[0]?.times ?? 0;
  }
  #count(who) {
    this.#rows('INSERT INTO used (who, times) VALUES (?, 1) ON CONFLICT (who) DO UPDATE SET times = times + 1', who);
  }

  // ---------- the owner ----------

  async #checkOwner(request, address) {
    if (this.#password.length < MIN_PASSWORD)
      throw new Refusal(503, `This page needs a password of at least ${MIN_PASSWORD} characters, saved in Cloudflare as OWNER_PASSWORD. See "Ratings and comments" in README.md.`);
    const who = await this.#visitor('owner', address);
    if (this.#times(who) >= WRONG_PASSWORDS_PER_DAY) throw new Refusal(429, 'Too many wrong passwords today. Try again tomorrow.');
    let given = '';
    try {
      given = decodeURIComponent((request.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
    } catch { /* not sent by owner.js */ }
    // comparing hashes, so the time it takes says nothing about the password
    if (await hash(given) !== await hash(this.#password)) {
      this.#count(who);
      throw new Refusal(401, 'That password is not right.');
    }
  }

  #everything(game, before) {
    const games = {};
    for (const { game: id, stars, count, comments } of this.#rows(
      `SELECT game, stars, COUNT(*) AS count, SUM(comment <> '') AS comments FROM ratings GROUP BY game, stars`)) {
      const g = (games[id] ??= { count: 0, comments: 0, sum: 0, stars: [0, 0, 0, 0, 0] });
      g.count += count;
      g.comments += comments;
      g.sum += count * stars;
      g.stars[stars - 1] = count;
    }
    const rows = this.#rows(
      `SELECT id, game, stars, comment, updated FROM ratings
       WHERE (? = '' OR game = ?) AND (updated, id) < (?, ?) ORDER BY updated DESC, id DESC LIMIT ?`,
      game ?? '', game ?? '', ...cursor(before), OWNER_PER_PAGE + 1);
    const { page, next } = cut(rows, OWNER_PER_PAGE);
    return { games, ratings: page, next };
  }

  #moderate(id, onlyComment) {
    if (!Number.isSafeInteger(id)) throw new Refusal(400, 'Unknown rating.');
    if (onlyComment) this.#rows(`UPDATE ratings SET comment = '' WHERE id = ?`, id);
    else this.#rows('DELETE FROM ratings WHERE id = ?', id);
    this.#totals = null;
    return { done: true };
  }
}
