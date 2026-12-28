'use strict';
// Loads the game only once Play is pressed: builds can be tens of MB, and browsers block
// sound until the visitor clicks.

const stage = document.getElementById('stage');
const play = document.getElementById('play');
const leave = document.getElementById('leave');
const fullscreen = document.getElementById('fullscreen');
let frame = null;

// keys go to whatever has focus, so hand it back to the game after using a button
const focusGame = () => {
  if (!frame) return;
  frame.focus();
  frame.contentWindow.focus();
};

function fillWindow(on) {
  stage.classList.toggle('filled', on);
  leave.hidden = !on;
  document.body.style.overflow = on ? 'hidden' : '';
  focusGame();
}

async function goFullscreen() {
  try {
    // some embedded browsers never answer the request
    const noAnswer = new Promise((_, reject) => setTimeout(reject, 1000));
    await Promise.race([stage.requestFullscreen(), noAnswer]);
    focusGame();
  } catch {
    if (!document.fullscreenElement) fillWindow(true); // iPhone has no full screen for pages
  }
}
// if full screen arrives late, or ends, drop the fallback
document.addEventListener('fullscreenchange', () => fillWindow(false));

function start() {
  // the shelf plays the eject animation for this game when the visitor returns
  try { sessionStorage.setItem('inserted', stage.dataset.id); } catch { /* storage blocked */ }
  frame = document.createElement('iframe');
  frame.title = stage.dataset.title;
  frame.allow = 'autoplay; fullscreen; gamepad; accelerometer; gyroscope';
  frame.addEventListener('load', focusGame);
  frame.src = stage.dataset.src;
  stage.querySelector('.cover').remove();
  play.remove();
  stage.prepend(frame);
  fullscreen.hidden = false;
  if (matchMedia('(pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)').matches) goFullscreen();
}

play.addEventListener('click', () => Promise.resolve(window.savesReady).then(start), { once: true }); // see saves.js
if (location.hash === '#play') {
  // arrived by inserting the cartridge; drop the marker so reloads and shared links show Play
  history.replaceState(null, '', location.pathname + location.search);
  stage.classList.add('power-on');
  start();
}
fullscreen.addEventListener('click', goFullscreen);
leave.addEventListener('click', () => fillWindow(false));
