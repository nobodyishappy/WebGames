'use strict';
// Choosing a case takes it off the shelf and opens it. Choosing the cartridge inside puts it in
// the console and starts the game; coming back ejects it. Without this script the cases are
// ordinary links to the game pages.

const gameConsole = document.getElementById('console');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const upward = matchMedia('(max-width: 34rem)'); // same width as in style.css
const behind = document.querySelectorAll('.masthead, main');

let opened = null; // { box, dialog, motions }
let flight = null; // { flyer, skip }

const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// ---------- the case ----------

// From the shelf the case slides up, turns from its spine to its front, then opens.
function caseMotion({ box, dialog }, duration, direction) {
  const spread = dialog.querySelector('.spread');
  const lid = dialog.querySelector('.lid');
  // layout sizes, because the 3D transforms distort measured ones
  const area = spread.getBoundingClientRect();
  const w = lid.offsetWidth;
  const h = lid.offsetHeight;
  // the case turns on the left edge of the tray, which is the spread's transform-origin
  const hinge = { x: area.left + spread.offsetWidth - w, y: area.top + spread.offsetHeight - h / 2 };
  const home = box.getBoundingClientRect();
  const x = home.right - hinge.x;
  const y = center(home).y - hinge.y;
  const s = home.height / h;
  // almost no depth while it stands on the shelf, so perspective can't reveal the front early
  const spineOut = (dy) => `translate(${x}px, ${y + dy}px) scale3d(${s}, ${s}, 0.001) rotateY(90deg)`;
  const closed = upward.matches ? `translate(0px, ${-h / 2}px)` : `translate(${-w / 2}px, 0px)`;
  const turn = upward.matches ? ['rotateX(0deg)', 'rotateX(180deg)'] : ['rotateY(0deg)', 'rotateY(-180deg)'];
  const timing = { duration, direction, fill: 'both' };
  return [
    spread.animate([
      { transform: spineOut(0), easing: 'ease-out' },
      { transform: spineOut(-home.height * 0.3), offset: 0.2, easing: 'cubic-bezier(.4,0,.2,1)' },
      { transform: `${closed} scale3d(1, 1, 1) rotateY(0deg)`, offset: 0.62, easing: 'cubic-bezier(.5,0,.2,1)' },
      { transform: 'translate(0px, 0px) scale3d(1, 1, 1) rotateY(0deg)' },
    ], timing),
    lid.animate([
      { transform: `${turn[0]} translateZ(1px)` },
      { transform: `${turn[0]} translateZ(1px)`, offset: 0.6, easing: 'cubic-bezier(.5,0,.2,1)' },
      { transform: `${turn[1]} translateZ(-1px)` },
    ], timing),
    dialog.animate([{ backgroundColor: 'transparent' }, {}], timing),
  ];
}

function stopMotions() {
  opened.motions.forEach((m) => m.cancel());
  opened.motions = [];
}

function openCase(box) {
  const dialog = document.getElementById(`case-${box.id}`);
  opened = { box, dialog, motions: [] };
  behind.forEach((el) => (el.inert = true));
  // not showModal(): that would cover the console, which the cartridge has to reach
  dialog.show();
  box.classList.add('taken');
  if (calm.matches) return;
  const mine = opened;
  mine.motions = caseMotion(mine, 1200, 'normal');
  // then let the stylesheet hold it open, so it adapts when a phone is rotated
  Promise.all(mine.motions.map((m) => m.finished)).then(() => {
    if (opened === mine && !mine.closing) stopMotions();
  }, () => {});
}

async function closeCase() {
  const mine = opened;
  if (!mine || mine.closing) return;
  mine.closing = true;
  stopMotions();
  if (!calm.matches) {
    mine.motions = caseMotion(mine, 750, 'reverse');
    await Promise.allSettled(mine.motions.map((m) => m.finished));
  }
  if (opened === mine) resetCase();
}

function resetCase() {
  if (!opened) return;
  const { box, dialog } = opened;
  dialog.close();
  stopMotions();
  dialog.querySelector('.cart').classList.remove('taken');
  box.classList.remove('taken');
  behind.forEach((el) => (el.inert = false));
  opened = null;
  if (!flight) box.focus({ preventScroll: true });
}

// ---------- the cartridge ----------

// The flying copy lives inside the console, so it can pass behind the front and in front of the
// back. It is placed where it ends up, in the slot; transforms move it anywhere else.
function makeFlyer(id) {
  const dialog = document.getElementById(`case-${id}`);
  const box = gameConsole.getBoundingClientRect();
  const slot = gameConsole.querySelector('.console-front').getBoundingClientRect();
  const back = gameConsole.querySelector('.console-back').getBoundingClientRect();
  const flyer = dialog.querySelector('.cart').cloneNode(true);
  flyer.classList.remove('taken');
  flyer.classList.add('flyer');
  flyer.style.cssText = dialog.style.cssText;
  flyer.style.fontSize = `${(back.width * 0.88) / 12.5}px`;
  gameConsole.append(flyer);
  const w = flyer.offsetWidth;
  const h = flyer.offsetHeight;
  const depth = Math.min(h * 0.6, slot.height * 0.92);
  const left = back.left + back.width / 2 - w / 2;
  const top = slot.top + depth - h;
  flyer.style.left = `${left - box.left}px`;
  flyer.style.top = `${top - box.top}px`;
  const at = (rect, width, extra = '', dy = 0) => {
    const c = center(rect);
    return `translate(${c.x - left - w / 2}px, ${c.y + dy - top - h / 2}px) scale(${width / w}) ${extra}`;
  };
  return { flyer, at, above: `translate(0px, ${-depth - 14}px) scale(1) rotate(0deg)`, inserted: 'translate(0px, 0px) scale(1) rotate(0deg)' };
}

function resetFlight() {
  flight?.flyer.remove();
  gameConsole.classList.remove('on');
  flight = null;
}

async function insert(link) {
  const cart = link.querySelector('.cart');
  const from = cart.getBoundingClientRect();
  const { flyer, at, above, inserted } = makeFlyer(opened.box.id);
  let left = false;
  const go = () => {
    if (left) return;
    left = true;
    location.href = `${link.href}#play`;
  };
  flight = { flyer, skip: go };
  cart.classList.add('taken');

  const move = flyer.animate([
    { transform: at(from, from.width, 'rotate(0deg)'), easing: 'cubic-bezier(.3,0,.3,1)' },
    { transform: at(from, from.width * 1.06, 'rotate(-3deg)', -24), offset: 0.22, easing: 'cubic-bezier(.5,0,.2,1)' },
    { transform: above, offset: 0.74, easing: 'cubic-bezier(.6,0,.9,.6)' },
    { transform: inserted },
  ], { duration: 1050, fill: 'both' });
  setTimeout(closeCase, 250); // the empty case returns to the shelf meanwhile
  await move.finished;
  gameConsole.animate({ transform: ['none', 'translateY(5px)', 'none'] }, { duration: 160, easing: 'ease-out' });
  gameConsole.classList.add('on');
  setTimeout(go, 380);
}

async function eject(box) {
  const { flyer, at, above, inserted } = makeFlyer(box.id);
  const mine = (flight = { flyer, skip: resetFlight });
  const home = box.getBoundingClientRect();
  await flyer.animate([
    { transform: inserted, opacity: 1, easing: 'cubic-bezier(.2,.8,.4,1)' },
    { transform: above, opacity: 1, offset: 0.3, easing: 'cubic-bezier(.5,0,.2,1)' },
    { transform: at(home, home.width * 1.5, 'rotate(0deg)'), opacity: 1, offset: 0.88 },
    { transform: at(home, home.width * 0.8, 'rotate(0deg)'), opacity: 0 },
  ], { duration: 900, delay: 150, fill: 'both' }).finished;
  if (flight !== mine) return;
  resetFlight();
  box.animate({ transform: ['none', 'translateY(-8px)', 'none'] }, { duration: 200, easing: 'ease-out' });
}

// ---------- input ----------

document.addEventListener('click', (e) => {
  // a click while the cartridge is moving skips ahead
  if (flight) {
    e.preventDefault();
    return flight.skip();
  }
  const newTab = e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;
  const link = e.target.closest('a.box, a.insert');
  if (link) {
    if (newTab) return;
    e.preventDefault();
    if (link.matches('.box')) {
      if (!opened) openCase(link);
    } else if (calm.matches) location.href = `${link.href}#play`;
    else if (!opened.closing) insert(link);
  } else if (opened && (e.target === opened.dialog || e.target.closest('.close'))) closeCase();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !flight) closeCase();
});

// also runs when the browser restores this page with its Back button, mid-animation and all
addEventListener('pageshow', () => {
  let id = flight && opened?.box.id;
  try {
    id = sessionStorage.getItem('inserted') ?? id;
    sessionStorage.removeItem('inserted');
  } catch { /* storage blocked */ }
  resetFlight();
  resetCase();
  const box = id && document.getElementById(id);
  // wait a frame so the browser has restored the scroll position
  if (box?.matches('a.box') && !calm.matches) requestAnimationFrame(() => eject(box));
});
