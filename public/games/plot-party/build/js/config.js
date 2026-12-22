// The address of the room server, such as 'wss://plot-party.example.workers.dev'.
// While this is empty the public room is hidden and the game is solo only.
const PUBLISHED = '';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const SERVER = local ? 'ws://localhost:8787' : PUBLISHED;
