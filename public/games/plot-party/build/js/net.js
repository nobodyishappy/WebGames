// The connection to a public room. It keeps retrying quietly; the game carries on solo meanwhile.
import { PROTOCOL } from './data.js';

export class Net {
  status = 'off'; // off, joining, on, lost, old
  tries = 0;
  /** hello(): what to introduce yourself with. on: { status, message } callbacks. */
  constructor(url, hello, on) { Object.assign(this, { url, hello, on }); }
  set(status) {
    if (this.status === status) return;
    this.status = status;
    this.on.status(status);
  }
  join() {
    this.wanted = true;
    this.set('joining');
    this.open();
  }
  open() {
    clearTimeout(this.retry);
    const ws = this.ws = new WebSocket(this.url);
    const giveUp = setTimeout(() => ws.close(), 8000);
    ws.onopen = () => this.send({ t: 'hello', v: PROTOCOL, ...this.hello() });
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'welcome') {
        clearTimeout(giveUp);
        this.tries = 0;
        this.beat = setInterval(() => this.send({ t: 'ping', at: Date.now() }), 20000);
        this.set('on');
      }
      if (m.t === 'old') { this.wanted = false; this.set('old'); }
      this.on.message(m);
    };
    ws.onclose = () => {
      clearTimeout(giveUp);
      if (this.ws !== ws) return;
      clearInterval(this.beat);
      if (!this.wanted) return;
      this.set('lost');
      this.retry = setTimeout(() => this.open(), Math.min(30000, 1500 * 2 ** this.tries++));
    };
  }
  leave() {
    this.wanted = false;
    clearTimeout(this.retry);
    clearInterval(this.beat);
    this.ws?.close();
    this.ws = null;
    this.set('off');
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
}
