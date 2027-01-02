'use strict';
// Star ratings and comments, stored by server/ratings.mjs. Used by the home page, which shows each
// game's average inside its case, and by the game pages, where players rate and comment.

(() => {
  const API = new URL('../api/ratings', document.currentScript.src).href;
  const KEY = 'site-player';
  const $ = (id) => document.getElementById(id);

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  function stars(n) {
    const el = make('span', 'stars');
    el.style.setProperty('--n', n);
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${n} out of 5 stars`);
    return el;
  }
  const ratingCount = (n) => `${n.toLocaleString('en')} rating${n === 1 ? '' : 's'}`;
  function showAverage(el, { count, average }) {
    if (!count) return el.replaceChildren('No ratings yet');
    const n = average.toFixed(1);
    el.replaceChildren(stars(n), `${n} from ${ratingCount(count)}`);
  }

  // ---------- home page ----------

  const links = document.querySelectorAll('[data-rated]');
  const showTotals = async () => {
    try {
      const response = await fetch(API);
      if (!response.ok) return;
      const totals = await response.json();
      for (const link of links) showAverage(link, totals[link.dataset.rated] ?? { count: 0 });
    } catch { /* the links still lead to the ratings */ }
  };
  // also when the browser's Back button restores the page, perhaps after rating a game
  if (links.length) addEventListener('pageshow', showTotals);

  // ---------- game page ----------

  const section = $('ratings');
  if (!section) return;
  const form = $('rate');
  const url = `${API}/${section.dataset.game}`;
  let next = null;

  // a random id that lets this browser change its own ratings; made when first needed
  let player = null;
  try { player = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  function ensurePlayer() {
    if (player) return;
    player = crypto.randomUUID();
    try { localStorage.setItem(KEY, player); } catch { /* works until the page closes */ }
  }

  async function ask(method, { query = '', body } = {}) {
    let response;
    try {
      response = await fetch(url + query, {
        method,
        headers: { ...(player && { 'X-Player': player }), ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error('That didn’t go through. Check your connection and try again.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error ?? 'Ratings aren’t working right now. Try again later.');
    return data;
  }

  const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric' });
  function addComments(data) {
    for (const c of data.comments) {
      const item = make('li');
      const line = make('p', 'by');
      line.append(stars(c.stars), `${c.mine ? 'You, ' : ''}${date.format(c.updated)}`);
      item.append(line, make('p', 'words', c.comment)); // as text, never as HTML
      $('comments').append(item);
    }
    next = data.next;
    $('more').hidden = !next;
  }

  function show(data) {
    showAverage($('score'), data);
    $('comments').replaceChildren();
    addComments(data);
    form.reset();
    if (data.mine) {
      form.elements.stars.value = data.mine.stars;
      $('comment').value = data.mine.comment;
    }
    $('post').textContent = data.mine ? 'Update' : 'Post';
    $('unrate').hidden = !data.mine;
    form.hidden = false;
  }

  let busy = false;
  async function change(work, done) {
    if (busy) return;
    busy = true;
    $('rate-status').textContent = 'Saving…';
    try {
      show(await work());
      $('rate-status').textContent = done;
    } catch (e) {
      $('rate-status').textContent = e.message;
    }
    busy = false;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    ensurePlayer();
    const body = { stars: Number(form.elements.stars.value), comment: $('comment').value };
    change(() => ask('PUT', { body }), 'Saved. Thank you!');
  });
  $('unrate').addEventListener('click', async () => {
    await change(() => ask('DELETE'), 'Your rating is removed.');
    if ($('unrate').hidden) $('post').focus(); // the button that had focus is gone
  });
  $('more').addEventListener('click', async () => {
    $('more').disabled = true;
    try {
      addComments(await ask('GET', { query: `?before=${next}` }));
    } catch (e) {
      $('rate-status').textContent = e.message;
    }
    $('more').disabled = false;
  });

  ask('GET').then((data) => {
    show(data);
    // the browser went to the ratings before they made the page long enough to get there
    if (location.hash === '#ratings') section.scrollIntoView();
  }, (e) => { $('score').textContent = e.message; });
})();
