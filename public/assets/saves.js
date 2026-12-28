'use strict';
// Takes over saves from the site's old address. moved/move.js there sends them in the part of the
// link after the #. Each game's keys are its id, or start with its id and a dot.

window.savesReady = (async () => {
  const OLD_SITE = 'https://nobodyishappy.github.io';
  const GAMES = {
    'chef-survivors': 'Chef Survivors',
    'gravity-well': 'Gravity Well',
    'plot-party': 'Plot Party',
    unpinned: 'Unpinned',
    clawstrophobia: 'Clawstrophobia',
    underfoot: 'Underfoot',
    'second-nature': 'Second Nature',
    'lift-a-finger': 'Lift a Finger',
  };
  const DONE = 'saves-moved';
  const gameOf = (key) => Object.keys(GAMES).find((id) => key === id || key.startsWith(`${id}.`));

  // Resolves to true if the old site's progress should replace what is here
  const ask = (ids) => new Promise((resolve) => {
    const names = new Intl.ListFormat('en').format(ids.map((id) => GAMES[id]));
    const dialog = document.createElement('dialog');
    dialog.className = 'choice';
    dialog.innerHTML = `<form method="dialog">
      <h2>Which progress do you want to keep?</h2>
      <p>You have played ${names} both here and at this site's old address.</p>
      <button value="here">Keep what's here</button>
      <button value="old">Use the old site's</button>
    </form>`;
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'old');
    });
    document.body.append(dialog);
    dialog.showModal();
  });

  if (!location.hash.startsWith('#saves=')) return;
  try {
    // only the old site may hand over saves, or anyone could make a link that does
    if (!document.referrer || new URL(document.referrer).origin !== OLD_SITE) return;
    if (localStorage.getItem(DONE)) return; // what is here is newer

    const [, kind, data] = location.hash.match(/^#saves=(\w+),(.*)$/);
    let body = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]).stream();
    if (kind === 'deflate') body = body.pipeThrough(new DecompressionStream('deflate-raw'));
    const saves = Object.entries(JSON.parse(await new Response(body).text()))
      .filter(([key, value]) => gameOf(key) && typeof value === 'string' && localStorage.getItem(key) !== value);

    const here = new Set(Object.keys(localStorage).map(gameOf));
    const both = [...new Set(saves.map(([key]) => gameOf(key)))].filter((id) => here.has(id));
    const replace = both.length > 0 && await ask(both);
    for (const [key, value] of saves) if (replace || !both.includes(gameOf(key))) localStorage.setItem(key, value);
    localStorage.setItem(DONE, '1');
  } catch (e) {
    console.error('Could not bring over saves from the old address', e);
  } finally {
    history.replaceState(null, '', location.pathname + location.search);
  }
})();
