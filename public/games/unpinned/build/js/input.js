// Keyboard and mouse, touch, and gamepad, merged into one set of controls.
import { clamp } from './math.js';
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'grip', ShiftRight: 'grip', KeyE: 'pull', KeyF: 'pull', KeyQ: 'call', KeyP: 'pause', Escape: 'pause' };
const PAD = { 0: 'jump', 2: 'pull', 3: 'call', 5: 'grip', 7: 'grip', 9: 'pause' };
export class Input {
  down = new Set(); hits = new Set(); turn = [0, 0]; thumb = [0, 0]; pad = null; padOld = []; onunlock = null;
  constructor(view) {
    this.view = view; this.touch = matchMedia('(pointer: coarse)').matches; this.kind = this.touch ? 'touch' : 'keys';
    addEventListener('keydown', (e) => { const k = MAP[e.code]; if (!k || e.target.type === 'range' || (e.target.tagName === 'BUTTON' && k !== 'pause')) return; e.preventDefault(); this.kind = 'keys'; if (!e.repeat) this.press(k); });
    addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) this.down.delete(k); });
    const held = new Map(), locked = () => document.pointerLockElement === view;
    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') { this.kind = 'keys'; if (!locked()) this.lock(); if (e.button === 0) this.press('grip'); held.set(e.pointerId, { mouse: true, x: e.clientX, y: e.clientY }); try { view.setPointerCapture(e.pointerId); } catch { /* already gone */ } return; }
      e.preventDefault(); this.kind = 'touch'; this.hits.add('jump');
      const left = e.clientX < innerWidth * .42 && ![...held.values()].some((h) => h.stick); held.set(e.pointerId, { stick: left, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); view.setPointerCapture(e.pointerId);
    });
    addEventListener('pointermove', (e) => {
      if (locked()) { this.turn[0] += e.movementX * .0024; this.turn[1] += e.movementY * .0024; return; }
      const h = held.get(e.pointerId); if (!h) return;
      if (h.stick) { const dx = e.clientX - h.x0, dy = e.clientY - h.y0, l = Math.max(48, Math.hypot(dx, dy)); this.thumb = [dx / l, -dy / l]; document.querySelector('#stick i').style.transform = `translate(${dx / l * 40}px, ${dy / l * 40}px)`; }
      else { const s = h.mouse ? .005 : .007; this.turn[0] += (e.clientX - h.x) * s; this.turn[1] += (e.clientY - h.y) * s; }
      h.x = e.clientX; h.y = e.clientY;
    });
    const up = (e) => { const h = held.get(e.pointerId); held.delete(e.pointerId); if (e.pointerType === 'mouse') { if (e.button === 0) this.down.delete('grip'); } else if (h?.stick) { this.thumb = [0, 0]; document.querySelector('#stick i').style.transform = ''; } };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); view.addEventListener('contextmenu', (e) => e.preventDefault());
    let was = false; document.addEventListener('pointerlockchange', () => { if (was && !locked() && !this.leaving) this.onunlock?.(); was = locked(); this.leaving = false; });
    for (const b of document.querySelectorAll('#touch button')) {
      const k = b.dataset.k; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); this.press(k); });
      for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { b.classList.remove('down'); this.down.delete(k); });
    }
  }
  press(k) { this.down.add(k); this.hits.add(k); }
  take(k) { return this.hits.delete(k); }
  clear() { this.down.clear(); this.hits.clear(); this.turn = [0, 0]; }
  lock() { if (this.touch || document.pointerLockElement) return; try { this.view.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still turns the camera */ } }
  unlock() { if (document.pointerLockElement) { this.leaving = true; document.exitPointerLock(); } }
  name(k) { return { keys: { grip: 'Shift', jump: 'Space', pull: 'E', call: 'Q', move: 'WASD' }, touch: { grip: 'Hold', jump: 'Jump', pull: 'Pull', call: 'Call', move: 'the stick' }, pad: { grip: 'RT', jump: 'A', pull: 'X', call: 'Y', move: 'the stick' } }[this.kind][k]; }
  poll() {
    const p = this.pad = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected) ?? null; if (!p) return;
    p.buttons.forEach((b, i) => { const k = PAD[i]; if (!k || b.pressed === !!this.padOld[i]) return; this.padOld[i] = b.pressed; if (b.pressed) { this.kind = 'pad'; this.press(k); } else this.down.delete(k); });
  }
  axis(i) { const v = this.pad?.axes[i] ?? 0; return Math.abs(v) < .18 ? 0 : v; }
  read() {
    const d = (k) => +this.down.has(k);
    return { x: clamp(d('right') - d('left') + this.thumb[0] + this.axis(0), -1, 1), y: clamp(d('up') - d('down') + this.thumb[1] - this.axis(1), -1, 1), grip: this.down.has('grip'), hold: this.down.has('jump'), pull: this.down.has('pull'), jump: this.hits.delete('jump') && this.down.has('jump') };
  }
  look(dt) { this.poll(); const t = this.turn; this.turn = [0, 0]; return [t[0] + this.axis(2) * 2.8 * dt, t[1] + this.axis(3) * 2 * dt]; }
}
