// Small pictures of parts, cores and robots for the panels. Made one at a time, when first needed, and kept.
import { Batch } from './gl.js'; import { drawRobot, pose } from './rig.js'; import { lin, trs } from './math.js'; import { KIND, kindOf } from './data.js';
const VIEW = { body: { y: .5, tall: 1.12, yaw: .55 }, head: { y: .78, tall: .82, yaw: .6 }, arm: { y: .37, tall: 1.2, yaw: -.2 }, legs: { y: .3, tall: .98, yaw: .55 }, robot: { y: .72, tall: 1.85, yaw: .5 }, face: { y: 1.02, tall: .95, yaw: .5 } };
export class Pics {
  constructor(R, P, kit) { Object.assign(this, { R, P, kit }); this.B = new Batch(); this.have = new Map(); this.todo = []; }
  key(p) { return `p.${p.fam}.${p.maker}`; }
  bot(r, face) { return `${face ? 'f' : 'r'}.${r.core.fam}.` + ['body', 'head', 'armL', 'armR', 'legs'].map((s) => (r.parts[s] ? r.parts[s].fam + '-' + r.parts[s].maker : '')).join('.'); }
  /** An <img> that fills itself in when the picture is ready. */
  img(key, make, cls = '') { const src = this.have.get(key); if (!src && !this.todo.some((t) => t.key === key)) this.todo.push({ key, make }); return `<img class="pic ${cls}" alt="" draggable="false" data-pic="${key}" ${src ? `src="${src}"` : ''}>`; }
  part(p, cls) { return this.img(this.key(p), () => this.shoot({ core: null, glow: '#ffb02e', parts: { [{ body: 'body', head: 'head', arm: 'armL', legs: 'legs' }[kindOf(p.fam)]]: p } }, VIEW[kindOf(p.fam)], kindOf(p.fam)), cls); }
  robot(r, cls, face = false) { return this.img(this.bot(r, face), () => this.shoot(r, face ? VIEW.face : VIEW.robot, 'robot'), cls); }
  /** One part, large. */
  big(p, cls) { const k = kindOf(p.fam), v = VIEW[k]; return this.img('b' + this.key(p), () => this.shoot({ core: null, glow: '#ffb02e', parts: { [{ body: 'body', head: 'head', arm: 'armL', legs: 'legs' }[k]]: p } }, k === 'arm' ? { ...v, y: .3, tall: 1.5 } : v, k, 360), cls); }
  /** A whole robot, large, for the big moments. */
  hero(r, cls) { return this.img('h' + this.bot(r), () => this.shoot(r, r.parts.body?.fam === 'hound' ? { y: .42, tall: 1.55, yaw: 1.45 } : VIEW.robot, 'robot', 360), cls); }
  core(fam, cls) { return this.img('c.' + fam, () => this.thing('l.core', this.kit.core[fam], .62, .33), cls); }
  loot(kind, cls) { return this.img('l.' + kind, () => this.thing('l.' + kind, this.kit.loot[kind], .62, .22), cls); }
  env(tall) { return { env: { key: [-.5, 1, .35], keyCol: lin('#ffe6c4'), keyPower: 2.1, sky: lin('#7f95b8'), ground: lin('#4a3a30'), haze: lin('#101418') }, lamps: [{ at: [1.2, 1.5, -1], r: 4, c: lin('#35d0ff'), k: 2.2 }, { at: [1.5, 1.2, 1.6], r: 4, c: lin('#ffb066'), k: 1.2 }], glow: .12, tall }; }
  shoot(robot, v, kind, size = 128) { const B = this.B, p = pose(); B.clear(); p.yaw = v.yaw; p.time = .4; if (kind === 'arm') { p.aimL = .55; } const lift = kind === 'body' || kind === 'head' || kind === 'arm' ? .0 : 0; p.y = lift; const o = drawRobot(this.P, B, robot, p); void o; const e = this.env(v.tall), off = kind === 'arm' ? [.1, .32] : [0, 0]; return this.R.snap({ cam: { to: [off[0], v.y, off[1]], yaw: Math.PI / 4, pitch: .42, tall: v.tall }, env: e.env, lamps: e.lamps, glow: e.glow, batch: B, fx: null }, size); }
  thing(mesh, pal, tall, y) { const B = this.B, e = this.env(tall); B.clear(); B.add(this.kit.mesh(mesh), trs(0, 0, 0, 0, .5, 0), pal, 0, 0, -1); return this.R.snap({ cam: { to: [0, y, 0], yaw: Math.PI / 4, pitch: .5, tall }, env: e.env, lamps: e.lamps, glow: .2, batch: B, fx: null }, 96); }
  /** Makes what is waiting, for at most a few milliseconds a frame. */
  work(ms = 7) { const t = performance.now(); while (this.todo.length && performance.now() - t < ms) { const j = this.todo.shift(); let src = ''; try { src = j.make().toDataURL(); } catch { /* skip it */ } this.have.set(j.key, src); for (const i of document.querySelectorAll(`img[data-pic="${CSS.escape(j.key)}"]`)) i.src = src; } }
}
