// Runs in a worker so that thinking never makes the game stutter.
import { solve } from './solver.js';
self.onmessage = ({ data: { id, level, state } }) => {
  let found = null;
  for (const [width, w] of [[40, .3], [140, .3], [260, 1]]) if ((found = solve(level, width, w, { from: state, first: true }).quick)) break;
  self.postMessage({ id, move: found?.path[0] ?? null });
};
