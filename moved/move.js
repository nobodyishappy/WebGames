'use strict';
// The site has moved. Takes visitors to the same page at the new address and brings their saves,
// which browsers keep per address. They travel in the part of the link after the #, which is never
// sent to a server; public/assets/saves.js takes them in. Nothing is deleted here.

(async () => {
  const NEW_SITE = 'https://webgames.nobodys.workers.dev/';
  const GAMES = ['chef-survivors', 'gravity-well', 'plot-party', 'unpinned', 'clawstrophobia', 'underfoot', 'second-nature', 'lift-a-finger'];

  // a page left open from before the move loads its game in a frame: move the whole page then
  let view = window;
  try {
    if (top.location.origin === location.origin) view = top;
  } catch { /* framed by another site */ }

  let saves = '';
  try {
    // other sites can share this address's storage, so take only what belongs to the games
    const found = Object.entries(localStorage).filter(([key]) => GAMES.some((id) => key === id || key.startsWith(`${id}.`)));
    if (found.length) {
      let body = new Blob([JSON.stringify(Object.fromEntries(found))]).stream();
      const kind = window.CompressionStream ? 'deflate' : 'plain';
      if (kind === 'deflate') body = body.pipeThrough(new CompressionStream('deflate-raw'));
      const bytes = new Uint8Array(await new Response(body).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      saves = `#saves=${kind},${btoa(text)}`;
    }
  } catch { /* storage blocked: there is nothing to bring */ }

  const id = view.location.pathname.match(/\/games\/([^/]+)/)?.[1];
  view.location.replace(NEW_SITE + (GAMES.includes(id) ? `games/${id}/` : '') + saves);
})();
