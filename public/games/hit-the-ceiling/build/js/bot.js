// A player that plays by itself: for the show behind the title, and for checking the numbers in test/bot.mjs.
export class Bot {
  constructor(skill) { this.k = skill; this.hold = [0, 0]; this.plan = [0, 0]; this.want = null; }
  input(g, dt) {
    const I = { left: false, right: false, pull: false }; if (g.waiting && !g.waiting.auto) { this.want ??= .55 + Math.random() * .45; I.pull = g.pull < this.want; if (!I.pull) this.want = null; }
    for (const i of [0, 1]) { const f = g.flip[i]; this.hold[i] -= dt; if (this.plan[i] > 0) { this.plan[i] -= dt; if (this.plan[i] <= 0) this.hold[i] = .16; } else if (this.hold[i] < -.12) for (const b of g.balls) { if (b.held || b.bubble) continue; const t = .05 + (1 - this.k) * .05, x = b.x + b.vx * t, y = b.y + b.vy * t - 22 * t * t, px = x - f.x, py = y - f.y, al = px * f.dx + py * f.dy, off = -px * f.dy * -f.side + py * f.dx * -f.side; if (b.y > 11) b.miss = Math.random() < (1 - this.k) * .4; if (!b.miss && al > 1.1 && al < 4.3 && off < 1.5 && off > -.6 && b.vy < 3) { this.plan[i] = .001 + Math.random() * (1 - this.k) * .09; break; } }
      if (this.hold[i] > 0) I[i ? 'right' : 'left'] = true; }
    for (const p of g.table.launchers) if (p.held && p.ready && p.t > .5 + Math.random() * 1.2) I.left = this.tog = !this.tog; return I;
  }
}
