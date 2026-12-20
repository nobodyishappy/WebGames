// Sounds made in code: short effects and a slow drone for each tier.
import { bus, state, clamp, TAU } from "./core.js";
import { seeded } from "./galaxy-art.js";

const RATE = 22050;
// name: [frequency, seconds, sweep, volume, wave]
const SOUNDS = {
  blip: [880, 0.08, 0, 0.35, "sine"],
  gold: [1320, 0.18, 400, 0.35, "sine"],
  buy: [660, 0.12, 330, 0.3, "square"],
  evolve: [220, 2.2, 880, 0.45, "saw"],
  shatter: [180, 0.6, -120, 0.6, "noise"],
  nova: [120, 1.6, -80, 0.7, "noise"],
  quasar: [90, 1.4, 600, 0.55, "saw"],
  big_bang: [40, 4, 400, 0.8, "noise"],
  capture: [520, 0.25, 260, 0.35, "sine"],
  launch: [200, 0.25, 300, 0.4, "saw"],
  merge: [150, 0.9, 300, 0.6, "sine"],
};

let ctx = null;
let master, music, effects;
let tier = 0;
let drone = null;
let playing = 0;
let budget = 12; // collection blips per second
const buffers = {};

function tone([freq, dur, sweep, vol, wave]) {
  const n = Math.floor(RATE * dur);
  const buf = ctx.createBuffer(1, n, RATE);
  const out = buf.getChannelData(0);
  const rnd = seeded(freq);
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const f = freq + sweep * t;
    phase += f / RATE;
    let s;
    if (wave === "square") s = phase % 1 < 0.5 ? 0.5 : -0.5;
    else if (wave === "saw") s = (phase % 1) - 0.5;
    else if (wave === "noise") {
      lp += (rnd() * 2 - 1 - lp) * clamp(f / 2000, 0.02, 1);
      s = lp * 2;
    } else s = Math.sin(phase * TAU);
    out[i] = clamp(s * Math.min(1, t * 40) * (1 - t) ** 2 * vol, -1, 1);
  }
  return buf;
}

// Deeper and slower with each tier. Frequencies are rounded so the 8 s loop has no seam.
function droneBuffer(t) {
  const dur = 8;
  const base = 110 / Math.pow(1.25, t - 1);
  const fit = (f) => (TAU * Math.round(f * dur)) / dur;
  const [f1, f2, f3] = [fit(base), fit(base * 1.5), fit(base * 2.01)];
  const wob = (TAU * Math.max(Math.round((0.25 / t) * dur), 1)) / dur;
  const buf = ctx.createBuffer(1, RATE * dur, RATE);
  const out = buf.getChannelData(0);
  for (let i = 0; i < out.length; i++) {
    const x = i / RATE;
    out[i] = 0.5 * (Math.sin(f1 * x) * 0.5 + Math.sin(f2 * x) * 0.25 * (0.6 + 0.4 * Math.sin(wob * x)) + Math.sin(f3 * x) * 0.12);
  }
  return buf;
}

function startDrone() {
  if (!ctx || !tier) return;
  const t = ctx.currentTime;
  if (drone) {
    drone.gain.gain.cancelScheduledValues(t);
    drone.gain.gain.setTargetAtTime(0, t, 0.5);
    drone.src.stop(t + 3);
  }
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.2, t + 2);
  const src = ctx.createBufferSource();
  src.buffer = droneBuffer(tier);
  src.loop = true;
  src.connect(gain).connect(music);
  src.start();
  drone = { src, gain };
}

function volumes() {
  if (!ctx) return;
  const s = state.settings;
  master.gain.value = s.mute ? 0 : 1;
  music.gain.value = Number(s.music_volume) || 0;
  effects.gain.value = Number(s.sfx_volume) || 0;
}

export const sfx = {
  // Browsers only allow sound after a click or key press.
  unlock() {
    if (!ctx) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      master = ctx.createGain();
      music = ctx.createGain();
      effects = ctx.createGain();
      music.connect(master);
      effects.connect(master);
      master.connect(ctx.destination);
      volumes();
      startDrone();
    }
    if (ctx.state === "suspended" && !document.hidden) ctx.resume();
  },
  pause(on) {
    if (ctx) on ? ctx.suspend() : ctx.resume();
  },
  update(dt) {
    budget = Math.min(12, budget + dt * 12);
  },
  setTier(t) {
    if (t === tier) return;
    tier = t;
    startDrone();
  },
};

bus.on("settings", volumes);
bus.on("sfx", (name, pitch = 1) => {
  if (!ctx || ctx.state !== "running") return;
  if (name === "blip" || name === "gold") {
    if (budget < 1) return;
    budget--;
  }
  if (playing >= 10) return;
  playing++;
  const src = ctx.createBufferSource();
  src.buffer = buffers[name] ??= tone(SOUNDS[name]);
  src.playbackRate.value = clamp(pitch, 0.25, 4);
  const gain = ctx.createGain();
  gain.gain.value = name === "blip" ? 0.5 : 1;
  src.connect(gain).connect(effects);
  src.onended = () => playing--;
  src.start();
});
