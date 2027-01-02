'use strict';
// The owner's page: how every game is rated, and every rating with buttons to delete it.
// server/ratings.mjs checks the password on each request; nothing here is secret.

(() => {
  const API = new URL('../api/owner', document.currentScript.src).href;
  const KEY = 'owner-password'; // kept until this tab closes
  const $ = (id) => document.getElementById(id);
  const titles = JSON.parse($('feedback').dataset.titles);
  const title = (id) => titles[id] ?? `${id} (removed)`;
  let password = '';
  let next = null;

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  async function ask(method, rest = '') {
    let response;
    try {
      response = await fetch(API + rest, { method, headers: { Authorization: `Bearer ${encodeURIComponent(password)}` } });
    } catch {
      throw new Error('No connection. Try again.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error ?? `The server answered with error ${response.status}.`);
    return data;
  }

  // lowest average first: the games that need the most work
  function showGames(games) {
    const ids = [...new Set([...Object.keys(titles), ...Object.keys(games)])];
    const average = (id) => (games[id] ? games[id].sum / games[id].count : Infinity);
    ids.sort((a, b) => average(a) - average(b) || title(a).localeCompare(title(b)));
    $('games').replaceChildren(...ids.map((id) => {
      const g = games[id];
      const row = make('tr');
      const name = make('th', '', title(id));
      name.scope = 'row';
      row.append(name, ...(g
        ? [average(id).toFixed(1), g.count, g.comments, ...[...g.stars].reverse()]
        : ['–', 0, 0, 0, 0, 0, 0, 0]).map((v) => make('td', '', v)));
      return row;
    }));
    for (const id of ids) if (![...$('which').options].some((o) => o.value === id)) $('which').add(new Option(title(id), id));
  }

  const when = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
  function addEntries(data) {
    for (const r of data.ratings) {
      const item = make('li');
      const line = make('p', 'by');
      const stars = make('span', 'stars');
      stars.style.setProperty('--n', r.stars);
      stars.setAttribute('role', 'img');
      stars.setAttribute('aria-label', `${r.stars} out of 5 stars`);
      line.append(stars, `${title(r.game)}, ${when.format(r.updated)}`);
      item.append(line);
      const words = make('p', 'words', r.comment); // as text, never as HTML
      if (r.comment) item.append(words);
      const actions = make('div', 'actions');
      const button = (text, question, query, gone) => {
        const b = make('button', 'unrate', text);
        b.type = 'button';
        b.addEventListener('click', () => confirm(question) && run(async () => {
          await ask('DELETE', `/${r.id}${query}`);
          for (const el of gone(b)) el.remove();
          showGames((await ask('GET')).games);
        }, 'Deleted.'));
        actions.append(b);
      };
      if (r.comment) button('Delete comment', 'Delete this comment for good? Its stars stay.', '?only=comment', (b) => [words, b]);
      button('Delete rating', `Delete this rating${r.comment ? ' and its comment' : ''} for good?`, '', () => [item]);
      item.append(actions);
      $('entries').append(item);
    }
    next = data.next;
    $('older').hidden = !next;
    if (!$('entries').children.length) $('entries').append(make('li', '', 'Nothing here yet.'));
  }

  const query = (before) => `?${new URLSearchParams({ game: $('which').value, ...(before && { before }) })}`;
  async function load() {
    const data = await ask('GET', query());
    showGames(data.games);
    $('entries').replaceChildren();
    addEntries(data);
  }
  async function run(work, done = '') {
    try {
      await work();
      $('report-status').textContent = done;
    } catch (e) {
      $('report-status').textContent = e.message;
    }
  }

  async function enter() {
    $('enter-status').textContent = 'Opening…';
    try {
      await load();
      try { sessionStorage.setItem(KEY, password); } catch { /* storage blocked */ }
      $('enter').hidden = true;
      $('report').hidden = false;
    } catch (e) {
      $('enter-status').textContent = e.message;
      try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
    }
  }

  $('enter').addEventListener('submit', (e) => {
    e.preventDefault();
    password = $('password').value;
    enter();
  });
  $('which').addEventListener('change', () => run(load));
  $('older').addEventListener('click', () => run(async () => addEntries(await ask('GET', query(next)))));

  try { password = sessionStorage.getItem(KEY) ?? ''; } catch { /* storage blocked */ }
  if (password) enter();
})();
