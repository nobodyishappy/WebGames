// Everything on the page around the 3D view. It reads the game through the `game` object that
// main.js passes in, and calls back into it for every change.
import { CROPS, VARIANTS, HATS, SPECIES, COLORS, PHRASES, EMOTES, NPCS, NAMES, PLOT_SIZES, CAN_COST, NOTES } from './data.js';
import { value, weight, score, POUR } from './farm.js';
import { randomName } from './save.js';
import { sfx } from './audio.js';

export const $ = (id) => document.getElementById(id);
export const nameOf = (n) => `${NAMES[0][n[0]]} ${NAMES[1][n[1]]}`;

/** el('p.note', { onclick }, 'text', child) */
export function el(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split('.'), e = document.createElement(tag);
  if (tag === 'button') e.type = 'button';
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('aria-')) e.setAttribute(k, v); else e[k] = v;
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
const coins = (n) => el('span', {}, el('span.coin'), ` ${n.toLocaleString()}`);

export function createUI(game, icons) {
  const { save } = game, panel = $('panel');
  let view = null;

  // ---------- head-up display ----------
  function refresh() {
    $('coins').textContent = save.coins.toLocaleString();
    $('seeds').replaceChildren(...save.crops.map((c) => el('button', {
      title: `${CROPS[c].name} seeds`, 'aria-label': `${CROPS[c].name} seeds, ${CROPS[c].cost || 'no'} coins each`, 'aria-pressed': save.seed === c,
      onclick(e) { game.selectSeed(c); e.currentTarget?.blur(); },
    }, el('img', { src: icons.crops[c], alt: '', draggable: false }), el('span', {}, CROPS[c].cost ? String(CROPS[c].cost) : 'free'))));
  }
  function toast(text) {
    const p = el('p', {}, text);
    $('toasts').append(p);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => p.remove(), 4500);
  }
  let shown = '';
  /** The action button: what E would do now, or a line of information if there is no action. */
  function prompt(text, small = '', info = false) {
    const key = text + small + info;
    if (key === shown) return;
    shown = key;
    const b = $('act');
    b.hidden = !text;
    b.className = info ? 'info' : '';
    b.replaceChildren(text, info ? '' : el('kbd', {}, 'E'), small ? el('small', {}, small) : '');
  }
  function meter(kind, v) {
    const m = $('meter');
    m.hidden = !kind;
    if (!kind) return;
    m.className = kind;
    const max = kind === 'pour' ? POUR.max : 1;
    m.children[0].style.width = `${v / max * 100}%`;
    m.children[1].style.left = `${POUR.lo / max * 100}%`;
    m.children[1].style.width = `${(POUR.hi - POUR.lo) / max * 100}%`;
  }
  $('wheel').append(...PHRASES.map((p, i) => el('button', { onclick() { game.say(i); wheel(false); } }, p)),
    ...EMOTES.map((p, i) => el('button.emote', { onclick() { game.emote(i); wheel(false); } }, p)));
  $('keys').append(...NOTES.map((_, i) => el('button', { onpointerdown() { game.note(i); } }, String(i + 1))));
  function wheel(on = $('wheel').hidden) { $('wheel').hidden = !on; if (on) horn(false); }
  function horn(on = $('keys').hidden) { $('keys').hidden = !on; game.horn(on); if (on) wheel(false); }
  $('talk').onclick = (e) => { wheel(); e.currentTarget.blur(); };
  $('hornbtn').onclick = (e) => { horn(); e.currentTarget.blur(); };
  for (const b of $('menu').children) b.onclick = () => { b.blur(); open(b.dataset.open); };

  // ---------- panels ----------
  function open(name, arg) {
    if (!views[name]) return;
    view = [name, arg];
    wheel(false); horn(false);
    render();
    if (!panel.open) { panel.showModal(); sfx.click(); }
    $('content').scrollTop = 0;
  }
  function render() {
    if (!view) return;
    const top = $('content').scrollTop, [title, ...body] = views[view[0]](view[1]);
    $('panel-title').textContent = title;
    $('content').replaceChildren(...body.flat().filter(Boolean));
    $('content').scrollTop = top;
  }
  const close = () => panel.close();
  panel.addEventListener('close', () => { view = null; game.closed(); });
  panel.addEventListener('click', (e) => { if (e.target === panel) close(); });
  $('close').onclick = close;
  const act = (fn) => () => { fn(); refresh(); render(); };

  const tag = (v) => (v ? el(`span.tag.v${v}`, {}, VARIANTS[v].name) : null);
  const itemRow = (it, ...actions) => el('div.item', {}, el('img', { src: icons.crops[it.c], alt: '' }),
    el('div', {}, tag(it.v), CROPS[it.c].name, el('small', {}, `${weight(it.k)}, worth ${value(it)}`)), el('div.row', {}, actions));
  const sorted = (filter = () => true) => save.bag.filter(filter).sort((a, b) => value(b) - value(a));

  const views = {
    bag: () => ['Bag', save.bag.length ? el('p.note', {}, `${save.bag.length} of ${game.BAG} spaces used. Sell at the stall, or give crops to somebody.`) : el('p', {}, 'Your bag is empty. Harvest something!'),
      ...sorted().map((it) => itemRow(it, el('button', { onclick() { game.show(it); close(); } }, 'Hold up')))],

    shop: () => {
      const plain = save.bag.filter((i) => !i.v), next = PLOT_SIZES[save.size + 1];
      const buy = (cost, fn, text = '') => el('button', { disabled: save.coins < cost, onclick: act(() => game.buy(cost, fn)) }, text, coins(cost));
      return ['Bogwin\'s Stall',
        el('h3', {}, 'Sell'),
        plain.length > 1 && el('button.main', { onclick: act(() => game.sell(plain)) }, 'Sell all ordinary crops for ', coins(plain.reduce((n, i) => n + value(i), 0))),
        ...(save.bag.length ? sorted().map((it) => itemRow(it, el('button', { onclick: act(() => game.sell([it])) }, coins(value(it))))) : [el('p', {}, 'Nothing to sell yet.')]),
        el('h3', {}, 'Seeds'),
        ...CROPS.map((c, i) => !save.crops.includes(i) && el('div.item', {}, el('img', { src: icons.crops[i], alt: '' }),
          el('div', {}, c.name, el('small', {}, `Grows in ${c.time < 60 ? `${c.time} s` : `${Math.round(c.time / 60 * 10) / 10} min`}. ${c.cost} a seed, sells for about ${c.value}.`)),
          buy(c.unlock, () => { save.crops.push(i); save.crops.sort((a, b) => a - b); save.seed = i; }))).filter(Boolean),
        save.crops.length === CROPS.length && el('p', {}, 'You know every crop there is.'),
        el('h3', {}, 'For your plot'),
        next ? el('div.item', {}, el('span'), el('div', {}, 'Bigger plot', el('small', {}, `${next.tiles} patches instead of ${PLOT_SIZES[save.size].tiles}.`)), buy(next.cost, () => save.size++)) : null,
        !save.can ? el('div.item', {}, el('span'), el('div', {}, 'Wide watering can', el('small', {}, 'Waters a whole row of your plot at once.')), buy(CAN_COST, () => { save.can = true; })) : null,
        !next && save.can && el('p', {}, 'Your plot has everything already.'),
        el('h3', {}, 'Hats'),
        ...HATS.map((h, i) => {
          if (!i) return null;
          const own = save.hats.includes(i), worn = save.look.h === i;
          return el('div.item', {}, el('img', { src: icons.hats[i], alt: '' }), el('div', {}, h.name, h.friend !== undefined && !own && el('small', {}, `A gift from ${NPCS[h.friend].name}, for a good friend.`)),
            own ? el('button', { onclick: act(() => game.wear(worn ? 0 : i)) }, worn ? 'Take off' : 'Wear') : h.friend === undefined ? buy(h.cost, () => { save.hats.push(i); game.wear(i); }) : el('span'));
        })];
    },

    journal: () => ['Journal', save.ribbons > 0 && el('p', {}, `Fair ribbons won: ${save.ribbons}`), ...CROPS.map((c, i) => {
      const j = save.journal[i];
      return el(j ? 'div.item' : 'div.item.unknown', {}, el('img', { src: icons.crops[i], alt: '' }), j
        ? el('div', {}, c.name, el('small', {}, `${j.n} harvested, heaviest ${weight(j.k)}`), el('small', {}, c.note), [1, 2, 3].map((v) => (j.vs.includes(v) ? tag(v) : null)))
        : el('div', {}, '???', el('small', {}, 'Not harvested yet.')), el('span'));
    })],

    found: ({ item, first, record }) => [first ? 'A new crop!' : item.v ? 'Something rare!' : 'What a whopper!',
      el('div.big', {}, el('img', { src: icons.crops[item.c], alt: '' }), el('p.quote', {}, tag(item.v), CROPS[item.c].name), el('p', {}, weight(item.k)),
        first ? el('p.note', {}, CROPS[item.c].note) : record && el('p.note', {}, 'Your heaviest yet!')),
      el('div.row', { style: 'justify-content:center' }, el('button.main', { onclick() { close(); game.show(item); } }, 'Show it off'))],

    npc: (i) => {
      const n = NPCS[i], s = save.npc[i], q = game.request(i), have = save.bag.filter((it) => it.c === q.c).length;
      return [n.name, el('p.quote', {}, game.line), el('p.note', {}, s.hearts ? `Friendship: ${'♥'.repeat(Math.min(10, s.hearts))}` : 'You have just met.'),
        el('div.item', {}, el('img', { src: icons.crops[q.c], alt: '' }), el('div', {}, `Would love ${q.n} × ${CROPS[q.c].name}`, el('small', {}, `You have ${have}. Pays ${q.pay}.`)),
          el('button.main', { disabled: have < q.n, onclick: act(() => game.deliver(i)) }, 'Give'))];
    },

    fair: () => {
      const board = game.board(), mine = save.fair;
      return ['Harvest Fair', el('p', {}, `The most impressive crop wins a ribbon and 150 coins. Judging in ${Math.ceil(game.fairLeft() / 60000)} min.`),
        ...board.map((e, i) => el('div.item', {}, el('img', { src: icons.crops[e.item.c], alt: '' }), el('div', {}, `${i + 1}. ${e.name}`, el('small', {}, tag(e.item.v), `${CROPS[e.item.c].name}, ${weight(e.item.k)}`)), el('span', {}, `${score(e.item)} pts`))),
        !board.length && el('p', {}, 'The table is empty. Be the first!'),
        el('h3', {}, mine ? 'Swap your entry' : 'Enter a crop'), el('p.note', {}, 'The judges eat what you enter, but pay you what it is worth.'),
        ...sorted().sort((a, b) => score(b) - score(a)).slice(0, 8).map((it) => itemRow(it, el('span', {}, `${score(it)} pts`), el('button', { onclick: act(() => game.enter(it)) }, 'Enter'))),
        !save.bag.length && el('p', {}, 'You have nothing to enter right now.')];
    },

    give: (id) => {
      const p = game.peer(id);
      return [p ? `A gift for ${nameOf(p.name)}` : 'They have left', ...(p ? (save.bag.length ? sorted().map((it) => itemRow(it, el('button', { onclick() { game.give(id, it); refresh(); close(); } }, 'Give'))) : [el('p', {}, 'Your bag is empty.')]) : [])];
    },

    menu: () => ['Menu',
      el('div.row', {}, el('label', { htmlFor: 'vol' }, 'Sound'), el('input', { id: 'vol', type: 'range', min: 0, max: 1, step: .05, value: save.volume, oninput() { game.volume(+this.value); }, onchange() { sfx.click(); } })),
      el('div.row', {}, el('span', {}, game.netText())),
      el('div.row', {}, game.online ? el('button', { onclick: act(game.leaveRoom) }, 'Leave the public room') : game.canJoin && el('button.main', { onclick: act(game.joinRoom) }, 'Join a public room'),
        el('button', { onclick() { close(); game.title(); } }, 'Change my monster')),
      el('h3', {}, 'Controls'),
      ...['WASD or arrows: move. Shift: run. Space: hop.', 'Drag to look around, scroll to zoom.', 'E: do what the yellow button says. Hold it to water, tap it fast to pull.', '1 to 8 or Q: choose seeds. T: say something. M: horn, then 1 to 8.', 'On a phone: left side moves, right side looks.'].map((t) => el('p.note', {}, t))],
  };

  // ---------- title ----------
  function maker() {
    const redraw = () => { sfx.click(); game.looked(); maker(); };
    $('maker').replaceChildren(
      el('div.row.spread', {}, el('span.who', {}, nameOf(save.name)), el('button.pick', { onclick() { save.name = randomName(); redraw(); } }, 'New name')),
      el('div.row', { role: 'group', 'aria-label': 'Kind of monster' }, SPECIES.map((s, i) => el('button.pick', { 'aria-pressed': save.look.s === i, onclick() { save.look.s = i; redraw(); } }, s))),
      el('div.row', { role: 'group', 'aria-label': 'Colour' }, COLORS.map((c, i) => el('button.dot', { 'aria-pressed': save.look.c === i, 'aria-label': `Colour ${i + 1}`, style: `background:${c};--dot:${c}`, onclick() { save.look.c = i; redraw(); } }))),
      save.hats.length > 1 && el('div.row', { role: 'group', 'aria-label': 'Hat' }, save.hats.map((h) => el('button.pick', { 'aria-pressed': save.look.h === h, onclick() { save.look.h = h; redraw(); } }, HATS[h].name))) || '',
      el('div.start', {}, game.online ? el('button.main', { onclick() { game.start(false); } }, 'Back to the village') : [
        el('button.main', { onclick() { game.start(false); } }, 'Play with the neighbours'),
        game.canJoin && el('button', { onclick() { game.start(true); } }, 'Join a public room')]));
  }

  // ---------- labels over heads ----------
  const labels = new Map(), used = new Set();
  /** at: [x, y] on the page. Text is only ever ours, never typed by other players. */
  function tagAt(key, at, name, say, cls = 'name') {
    used.add(key);
    let l = labels.get(key);
    if (!l) { l = { box: el('div') }; $('labels').append(l.box); labels.set(key, l); }
    const sig = `${name}|${say}|${cls}`;
    if (l.sig !== sig) { l.sig = sig; l.box.replaceChildren(...[say && el('span.say', {}, say), name && el(`span.${cls}`, {}, name)].filter(Boolean)); }
    l.box.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(-50%,-100%)`;
  }
  function endLabels() {
    for (const [k, l] of labels) if (!used.has(k)) { l.box.remove(); labels.delete(k); }
    used.clear();
  }

  return { refresh, toast, prompt, meter, wheel, horn, open, close, render, maker, tagAt, endLabels, get busy() { return panel.open; }, get view() { return view?.[0]; } };
}
