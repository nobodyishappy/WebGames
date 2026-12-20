// What every tier has in common. Tiers talk to core.js only, never to each other. Mass passed
// to gain() and state.addMass() is raw: the state applies the multipliers.
import { ZERO, Big } from "../bignum.js";
import { balance, bus, state, WHITE } from "../core.js";

export class Tier {
  // Highest mass during this visit. Buying upgrades doesn't shrink your body, so the world is
  // sized against this and not against the current mass.
  bodyMass = ZERO;
  time = 0;
  failed = false;

  constructor(index, rig) {
    this.index = index;
    this.data = balance.tier(index);
    this.rig = rig;
  }
  param(key, def) {
    return balance.param(this.index, key, def);
  }

  enter() {} // build from state.local(index)
  snapshot() {
    return {}; // what to save
  }
  tick() {} // 10 times a second
  update() {} // every frame
  draw() {}
  drawOverlay() {} // text above the scene
  hint() {
    return ""; // help text at the bottom of the screen
  }
  buildPanel() {} // optional panel on the left
  updatePanel() {}

  // Input. Positions are read from input / rig.pointer(); button is 0 (left) or 2 (right).
  down() {}
  move() {}
  up() {}
  cancel() {} // a second finger arrived
  key() {}

  offlineRate() {
    return ZERO; // raw mass per second while away
  }
  upgrades() {
    return balance.upgrades(this.index);
  }
  ready() {
    return state.mass.gte(balance.threshold(this.index));
  }
  goal() {
    return ""; // line under the progress bar
  }
  // { value, max, warn: [0.7, 0.9], high: true when high values are bad, color, text }
  resource() {
    return null;
  }
  bot() {} // plays the tier in tests

  body() {
    if (state.mass.gt(this.bodyMass)) this.bodyMass = state.mass;
    return this.bodyMass;
  }
  restoreBody(s) {
    this.bodyMass = Big.from(s.body);
    this.body();
  }
  gain(raw, x, y, kind = "active", color = WHITE) {
    const got = state.addMass(raw, kind);
    if (!got.isZero()) bus.emit("float", x, y, "+" + got.format(), color);
    return got;
  }
}
