'use strict';
// HUD and menus, drawn on the same low-resolution canvas. Buttons are immediate mode:
// calling UI.button() draws it and returns true on the frame it is activated.

const UI = {
  items: [], focus: null, mouse: { x: -99, y: -99, clicked: false, moved: false }, enter: false, nav: null, state: null,

  begin(state) {
    if (state !== this.state) {
      this.state = state;
      this.focus = null;
    }
    this.items.length = 0;
  },
  /** Register a hot area. Returns { on, hit }: focused, activated. */
  area(id, x, y, w, h, enabled = true) {
    const m = this.mouse;
    this.items.push({ id, x: x + w / 2, y: y + h / 2 });
    const over = m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
    if (over && (m.moved || m.clicked) && this.focus !== id) this.focus = id;
    let hit = false;
    if (over && m.clicked) {
      hit = true;
      m.clicked = false;
    } else if (this.focus === id && this.enter) {
      hit = true;
      this.enter = false;
    }
    if (hit && !enabled) {
      Sound.play('deny');
      hit = false;
    }
    return { on: this.focus === id, hit };
  },
  end() {
    if (this.items.length && !this.items.some((i) => i.id === this.focus)) this.focus = this.items[0].id;
    if (this.nav && this.items.length) {
      const [dx, dy] = this.nav;
      const cur = this.items.find((i) => i.id === this.focus);
      let best = null;
      let score = 1e9;
      for (const i of this.items) {
        if (i === cur) continue;
        const ax = i.x - cur.x;
        const ay = i.y - cur.y;
        const along = ax * dx + ay * dy;
        if (along < 4) continue;
        const s = along + Math.abs(ax * dy + ay * dx) * 2.2;
        if (s < score) {
          score = s;
          best = i;
        }
      }
      if (best) {
        this.focus = best.id;
        Sound.play('move');
      }
    }
    this.nav = null;
    this.enter = false;
    this.mouse.clicked = false;
    this.mouse.moved = false;
  },
  button(ctx, id, x, y, w, h, label, o = {}) {
    x = Math.round(x);
    y = Math.round(y);
    const { on, hit } = this.area(id, x, y, w, h, o.enabled !== false);
    const C = { blue: ['#1d2c66', '#3450a8', '#4f74d8', '#9ab8ff'], green: ['#12401f', '#22793a', '#37a852', '#a4f0a0'], red: ['#4a0f18', '#8f2028', '#c23a36', '#ffa890'], gold: ['#5a3408', '#a8690f', '#e0a021', '#fff3a6'], grey: ['#26283c', '#42455f', '#5a5e7c', '#a3a8c8'] }[o.enabled === false ? 'grey' : o.color || 'blue'];
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x - 1, y, w + 2, h, '#0c0812');
    r(x, y - 1, w, h + 2, '#0c0812');
    r(x, y, w, h, on ? '#ffe45c' : C[0]);
    r(x + 1, y + 1, w - 2, h - 2, C[on ? 2 : 1]);
    r(x + 1, y + 1, w - 2, 1, C[3]);
    r(x + 1, y + h - 3, w - 2, 2, C[0]);
    if (o.icon) drawSpr(ctx, o.icon, 0, x + 13, y + h / 2);
    drawText(ctx, label, x + w / 2 + (o.icon ? 8 : 0), y + Math.floor((h - 7 * (o.scale || 1)) / 2), { color: o.enabled === false ? '#8a8fae' : '#fff', shadow: '#0c0812', scale: o.scale || 1, align: 'center' });
    if (hit) Sound.play('select');
    return hit;
  },
};

function panel(ctx, x, y, w, h, fill = '#383a5c') {
  x = Math.round(x);
  y = Math.round(y);
  const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
  r(x - 1, y - 1, w + 2, h + 2, '#0c0812');
  r(x, y, w, h, '#8a5a12');
  r(x, y, w - 1, h - 1, '#ffd24a');
  r(x + 1, y + 1, w - 2, h - 2, '#c98a1c');
  r(x + 2, y + 2, w - 4, h - 4, '#0c0812');
  r(x + 3, y + 3, w - 6, h - 6, fill);
  r(x + 3, y + 3, w - 6, 1, '#5b5f8c');
  for (const [cx, cy] of [[x, y], [x + w - 5, y], [x, y + h - 5], [x + w - 5, y + h - 5]]) {
    r(cx - 1, cy - 1, 7, 7, '#0c0812');
    r(cx, cy, 5, 5, '#e0a021');
    r(cx + 1, cy + 1, 3, 3, '#b5202c');
    r(cx + 1, cy + 1, 1, 1, '#ffb0a0');
  }
}
const dim = (ctx, a = 0.55) => { ctx.fillStyle = `rgba(8,4,16,${a})`; ctx.fillRect(0, 0, G.view.w, G.view.h); };
function heading(ctx, str, y, color = '#ffd24a', scale = 2) {
  drawText(ctx, str, G.view.w / 2, y, { color, outline: '#140c1c', shadow: '#5a1420', scale, align: 'center' });
}
function iconBox(ctx, icon, x, y, s = 24, hot = false) {
  ctx.fillStyle = '#0c0812';
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = hot ? '#ffd24a' : '#6a6f9a';
  ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
  ctx.fillStyle = hot ? '#5a3a10' : '#23253e';
  ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
  if (icon) drawSpr(ctx, icon, 0, x + s / 2, y + s / 2);
}

// ---------------------------------------------------------------- HUD
function drawHud(ctx) {
  const { w, h } = G.view;
  const p = G.p;
  const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
  // experience bar
  r(0, 0, w, 13, '#0c0812');
  r(1, 1, w - 2, 11, '#c98a1c');
  r(2, 2, w - 4, 9, '#14101f');
  const q = clamp(p.xp / xpNeed(p.lv), 0, 1);
  const bw = Math.floor((w - 4) * q);
  const full = G.state === 'levelup';
  r(2, 2, full ? w - 4 : bw, 9, full && Math.floor(G.clock * 12) % 2 ? '#8fe3ff' : '#2f6ad8');
  r(2, 2, full ? w - 4 : bw, 3, '#6aa8ff');
  drawText(ctx, 'LV ' + p.lv, w - 6, 3, { color: '#fff', outline: '#140c1c', align: 'right' });

  drawText(ctx, fmtTime(G.time), w / 2, 18, { color: '#fff', outline: '#140c1c', scale: 2, align: 'center' });
  // kills and coins
  drawSpr(ctx, 'skull', 0, w - 10, 22);
  drawText(ctx, fmtNum(G.kills), w - 19, 19, { outline: '#140c1c', align: 'right' });
  drawSpr(ctx, 'coin', 0, w - 10, 36);
  drawText(ctx, fmtNum(G.gold), w - 19, 33, { outline: '#140c1c', color: '#ffe9a0', align: 'right' });

  // equipment
  const ids = Object.keys(p.passives);
  for (let i = 0; i < WEAPON_SLOTS; i++) {
    const x = 3 + i * 21;
    const wp = p.weapons[i];
    r(x, 16, 20, 20, 'rgba(12,8,18,0.6)');
    if (wp) {
      const f = WEAPONS[wp.id].fused;
      if (f) r(x, 16, 20, 20, 'rgba(224,160,33,0.55)');
      drawSpr(ctx, 'i_' + wp.id, 0, x + 10, 26);
      if (!f) for (let k = 0; k < MAX_WEAPON_LV; k++) r(x + 1 + k * 3, 37, 2, 2, k < wp.lv ? '#ffd24a' : '#2a2238');
      else r(x + 1, 37, 17, 2, '#ff6a3a');
    }
  }
  for (let i = 0; i < PASSIVE_SLOTS; i++) {
    const x = 3 + i * 21;
    const id = ids[i];
    if (!id) continue;
    r(x, 41, 20, 20, 'rgba(12,8,18,0.6)');
    drawSpr(ctx, 'i_' + id, 0, x + 10, 51);
    const mx = passiveMax(id);
    for (let k = 0; k < mx; k++) r(x + 1 + k * 3, 62, 2, 2, k < p.passives[id] ? '#8fe3ff' : '#2a2238');
  }

  const boss = G.enemies.find((e) => e.boss && !e.dead);
  if (boss) {
    const bw2 = Math.min(260, w - 60);
    const bx = Math.round((w - bw2) / 2);
    drawText(ctx, boss.d.name, w / 2, h - 27, { color: '#ffb0a0', outline: '#140c1c', align: 'center' });
    r(bx - 2, h - 17, bw2 + 4, 9, '#0c0812');
    r(bx - 1, h - 16, bw2 + 2, 7, '#c98a1c');
    r(bx, h - 15, bw2, 5, '#2a0a10');
    r(bx, h - 15, Math.ceil(bw2 * clamp(boss.hp / boss.maxHp, 0, 1)), 5, '#d63b2f');
    r(bx, h - 15, Math.ceil(bw2 * clamp(boss.hp / boss.maxHp, 0, 1)), 2, '#f4714a');
  }
  if (G.banner) {
    const a = clamp(Math.min(G.banner.t * 3, 1), 0, 1);
    ctx.globalAlpha = a;
    const sc = textWidth(G.banner.text, 2) > w - 20 ? 1 : 2;
    drawText(ctx, G.banner.text, w / 2, h * 0.24, { color: G.banner.color, outline: '#140c1c', scale: sc, align: 'center' });
    if (G.banner.sub) drawText(ctx, G.banner.sub, w / 2, h * 0.24 + 22, { color: '#fff', outline: '#140c1c', align: 'center' });
    ctx.globalAlpha = 1;
  }
  if (G.time < 7 && !G.won && G.state === 'play') drawText(ctx, Input.touch ? 'Drag anywhere to move. Attacks are automatic.' : 'WASD or arrows to move. Attacks are automatic.', w / 2, h - 46, { color: '#fff', outline: '#140c1c', align: 'center' });
}

// ---------------------------------------------------------------- level up
function drawLevelUp(ctx) {
  const { w, h } = G.view;
  dim(ctx, 0.45);
  const cs = G.choices;
  const pw = Math.min(w - 12, 312);
  const ch = 46;
  const ph = 34 + cs.length * (ch + 4) + 30;
  const x = Math.round((w - pw) / 2);
  const y = Math.round(Math.max(8, (h - ph) / 2 + 6));
  panel(ctx, x, y, pw, ph);
  heading(ctx, 'Level up!', y + 10);
  const ready = G.menuT > 0.3;
  if (!ready) { UI.enter = false; UI.mouse.clicked = false; }
  let chosen = null;
  cs.forEach((c, i) => {
    const cy = y + 32 + i * (ch + 4);
    const { on, hit } = UI.area('c' + i, x + 8, cy, pw - 16, ch);
    if (hit || (ready && Input.digit === i + 1)) chosen = c;
    choiceCard(ctx, c, x + 8, cy, pw - 16, ch, on);
  });
  const by = y + ph - 25;
  if (UI.button(ctx, 'reroll', x + pw / 2 - 104, by, 100, 17, `Reroll (${G.rerolls})`, { enabled: G.rerolls > 0 })) {
    G.rerolls--;
    G.choices = buildChoices();
  }
  if (UI.button(ctx, 'skip', x + pw / 2 + 4, by, 100, 17, `Skip (${G.skips})`, { enabled: G.skips > 0, color: 'red' })) {
    G.skips--;
    closeLevelUp();
    return;
  }
  if (chosen) takeChoice(chosen);
}

function choiceCard(ctx, c, x, y, w, h, on) {
  const fusion = c.kind === 'fusion';
  const r = (a, b, e, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, e, d); };
  const glow = fusion && Math.floor(G.clock * 6) % 2;
  r(x, y, w, h, '#0c0812');
  r(x + 1, y + 1, w - 2, h - 2, on ? '#ffe45c' : fusion ? (glow ? '#ffd24a' : '#e0771c') : '#6a6f9a');
  r(x + 2, y + 2, w - 4, h - 4, fusion ? '#6a2c12' : on ? '#5a5f94' : '#474b78');
  r(x + 2, y + 2, w - 4, 1, fusion ? '#c0602a' : '#7d83b8');
  let name, desc, tag, icon, tagColor = '#d8dcf8';
  if (c.kind === 'weapon' || fusion) {
    const d = WEAPONS[c.id];
    name = d.name;
    icon = 'i_' + c.id;
    desc = fusion || c.lv === 1 ? d.desc : d.ups[c.lv - 2].d;
    tag = fusion ? 'Fusion!' : c.lv === 1 ? 'New!' : 'Level ' + c.lv;
  } else if (c.kind === 'passive') {
    const d = PASSIVES[c.id];
    name = d.name;
    icon = 'i_' + c.id;
    desc = d.desc;
    tag = c.lv === 1 ? 'New!' : 'Level ' + c.lv;
  } else if (c.kind === 'gold') [name, desc, tag, icon] = ['Tip Jar', 'Gain 25 coins.', '', 'coin'];
  else [name, desc, tag, icon] = ['Staff Meal', 'Restore 30 health.', '', 'food'];
  if (tag === 'New!') tagColor = '#ffe45c';
  if (fusion) tagColor = glow ? '#ffffff' : '#ffe45c';
  iconBox(ctx, icon, x + 6, y + 6, 24, fusion);
  drawText(ctx, name, x + 36, y + 7, { color: fusion ? '#ffe9a0' : '#fff', shadow: '#1a1430' });
  drawText(ctx, tag, x + w - 8, y + 7, { color: tagColor, shadow: '#1a1430', align: 'right' });

  // which tools make this, or what this tool can become
  let pair = null;
  if (fusion) pair = WEAPONS[c.id].from;
  else if (c.kind === 'weapon' && WEAPONS[c.id].fuse) pair = [WEAPONS[c.id].fuse];
  const dw = w - 44 - (pair ? (fusion ? 48 : 34) : 0);
  wrapText(desc, dw).slice(0, 3).forEach((l, i) => drawText(ctx, l, x + 36, y + 19 + i * 9, { color: '#d8dcf8' }));
  if (!pair) return;
  if (fusion) {
    drawSpr(ctx, 'i_' + pair[0], 0, x + w - 42, y + 30);
    drawText(ctx, '+', x + w - 29, y + 27, { color: '#ffe45c' });
    drawSpr(ctx, 'i_' + pair[1], 0, x + w - 15, y + 30);
  } else {
    const have = getWeapon(pair[0]);
    if (have && Math.floor(G.clock * 3) % 2) r(x + w - 27, y + 19, 23, 23, '#e0a021');
    drawText(ctx, '+', x + w - 35, y + 27, { color: have ? '#ffe45c' : '#8a90c0' });
    ctx.globalAlpha = have ? 1 : 0.55;
    drawSpr(ctx, 'i_' + pair[0], 0, x + w - 15, y + 30);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- chest
function drawChest(ctx, dt) {
  const { w, h } = G.view;
  const c = G.chest;
  c.t += dt;
  dim(ctx, 0.6);
  const pw = Math.min(w - 12, 280);
  const ph = 246;
  const x = Math.round((w - pw) / 2);
  const y = Math.round(Math.max(6, (h - ph) / 2));
  panel(ctx, x, y, pw, ph, '#2a1c3c');
  heading(ctx, 'Chest found!', y + 10);
  const cx = w / 2;
  const cy = y + 170;
  const open = c.t > 0.7;
  if (open) {
    const cols = ['#ffe45c', '#ff8a3a', '#8fe3ff', '#ff6a8a', '#a4f0a0'];
    const n = c.items.length;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 3, y + 30, pw - 6, cy - y - 34);
    ctx.clip();
    for (let i = 0; i < n; i++) {
      const tx = cx + (i - (n - 1) / 2) * 46;
      ctx.globalAlpha = 0.34 + Math.sin(c.t * 8 + i) * 0.1;
      for (let k = 0; k < cy - y - 30; k += 2) {
        const f = k / (cy - y - 30);
        const bw = 6 + f * 26;
        ctx.fillStyle = cols[i];
        ctx.fillRect(Math.round(lerp(cx, tx, f) - bw / 2), cy - k, Math.round(bw), 2);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (Math.random() < 0.7) G.fx.length < 400 && (c.sp = (c.sp || []).concat({ x: cx, y: cy, vx: rand(-60, 60), vy: rand(-190, -80), c: pick(cols), t: 1 }).slice(-60));
    for (const s of c.sp || []) {
      s.t -= dt;
      s.vy += 260 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.t > 0) { ctx.fillStyle = s.c; ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2); }
    }
    c.items.forEach((it, i) => {
      const v = clamp((c.t - 0.8 - i * 0.25) * 4, 0, 1);
      if (v <= 0) return;
      const tx = lerp(cx, cx + (i - (n - 1) / 2) * 46, v);
      const ty = lerp(cy, y + 66, v);
      iconBox(ctx, it.kind === 'gold' ? 'coin' : 'i_' + it.id, Math.round(tx - 14), Math.round(ty - 14), 28, it.kind === 'fusion');
    });
  }
  const sh = open ? 0 : Math.sin(c.t * 60) * 2;
  drawSpr(ctx, open ? 'chestopen' : 'chest', 0, cx + sh, cy, 0, 'n', 2);
  if (c.t > 1) {
    const seen = new Set();
    const names = c.items.filter((i) => i.id && !seen.has(i.id) && seen.add(i.id)).map((i) => (WEAPONS[i.id] || PASSIVES[i.id]).name);
    const line = names.length ? names.join(', ') : 'Coins!';
    wrapText(line, pw - 24).slice(0, 2).forEach((l, i) => drawText(ctx, l, cx, y + 92 + i * 10, { color: '#fff', outline: '#140c1c', align: 'center' }));
    drawText(ctx, '+' + c.gold + ' coins', cx, y + 202, { color: '#ffd24a', outline: '#140c1c', align: 'center' });
    if (UI.button(ctx, 'ok', cx - 50, y + ph - 28, 100, 18, 'Take it', { color: 'green' })) closeChest();
  }
}

// ---------------------------------------------------------------- pause
function drawPause(ctx) {
  const { w, h } = G.view;
  dim(ctx, 0.6);
  const pw = Math.min(w - 12, 330);
  const ph = 252;
  const x = Math.round((w - pw) / 2);
  const y = Math.round(Math.max(6, (h - ph) / 2));
  panel(ctx, x, y, pw, ph);
  heading(ctx, 'Paused', y + 10);
  const m = G.p.m;
  const pc = (v) => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
  const rows = [
    ['Health', Math.ceil(G.p.hp) + ' / ' + G.p.maxHp], ['Recovery', m.regen.toFixed(1) + ' /s'], ['Armor', m.armor], ['Move speed', pc(m.move - 1)],
    ['Damage', pc(m.might - 1)], ['Cooldown', pc(m.cooldown - 1)], ['Attack size', pc(m.area - 1)], ['Shot speed', pc(m.speed - 1)],
    ['Duration', pc(m.duration - 1)], ['Extra shots', '+' + m.amount], ['Luck', pc(m.luck)], ['Pickup range', pc(m.magnet - 1)], ['Experience', pc(m.growth - 1)],
  ];
  const cw = Math.floor(pw / 2) - 16;
  rows.forEach(([a, b], i) => {
    const ry = y + 36 + i * 14;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(12,8,30,0.28)'; ctx.fillRect(x + 8, ry - 3, cw, 13); }
    drawText(ctx, a, x + 12, ry, { color: '#d8dcf8' });
    drawText(ctx, b, x + 4 + cw, ry, { color: '#fff', align: 'right' });
  });
  const bx = x + pw / 2 + 4;
  const bw = pw / 2 - 14;
  if (UI.button(ctx, 'resume', bx, y + 36, bw, 22, 'Resume', { color: 'green' })) G.state = 'play';
  if (UI.button(ctx, 'recipes', bx, y + 64, bw, 18, 'Fusion recipes')) { G.back = 'paused'; G.state = 'cookbook'; }
  optionButtons(ctx, bx, y + 94, bw);
  if (UI.button(ctx, 'quit', bx, y + ph - 34, bw, 18, 'End the run', { color: 'red' })) {
    bankGold();
    G.state = 'results';
    Sound.mode = 'title';
  }
}
function optionButtons(ctx, x, y, w) {
  const o = (id, label, key, fn, i) => {
    const on = Save.data[key];
    if (UI.button(ctx, id, x, y + i * 21, w, 16, label + (on ? ': on' : ': off'), { color: on ? 'blue' : 'grey' })) {
      Save.data[key] = !on;
      if (fn) fn(!on);
      Save.write();
    }
  };
  o('mus', 'Music', 'music', (v) => { Sound.musOn = v; Sound.applyVolume(); }, 0);
  o('sfx', 'Sound effects', 'sfx', (v) => { Sound.sfxOn = v; Sound.applyVolume(); }, 1);
  o('shk', 'Screen shake', 'shake', null, 2);
  o('num', 'Damage numbers', 'numbers', null, 3);
}

// ---------------------------------------------------------------- results
function drawResults(ctx) {
  const { w, h } = G.view;
  dim(ctx, 0.7);
  const list = Object.keys(G.dmgBy).filter((id) => WEAPONS[id]).sort((a, b) => G.dmgBy[b] - G.dmgBy[a]).slice(0, 8);
  const pw = Math.min(w - 12, 340);
  const ph = 112 + Math.max(3, list.length) * 18;
  const x = Math.round((w - pw) / 2);
  const y = Math.round(Math.max(6, (h - ph) / 2));
  panel(ctx, x, y, pw, ph);
  heading(ctx, G.won ? 'Inspection passed!' : 'Kitchen closed', y + 10, G.won ? '#ffd24a' : '#ff6a5a');
  const cell = (pw - 20) / 4;
  [['Time', fmtTime(G.time)], ['Level', G.p.lv], ['Cooked', fmtNum(G.kills)], ['Coins', '+' + fmtNum(G.gold)]].forEach(([a, b], i) => {
    const cx = x + 10 + cell * (i + 0.5);
    drawText(ctx, a, cx, y + 34, { color: '#a8aee0', align: 'center' });
    drawText(ctx, b, cx, y + 45, { color: i === 3 ? '#ffd24a' : '#fff', align: 'center' });
  });
  drawText(ctx, 'Tool', x + 34, y + 61, { color: '#a8aee0' });
  drawText(ctx, 'Damage', x + pw - 62, y + 61, { color: '#a8aee0', align: 'right' });
  drawText(ctx, 'DPS', x + pw - 14, y + 61, { color: '#a8aee0', align: 'right' });
  list.forEach((id, i) => {
    const ry = y + 72 + i * 18;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(12,8,30,0.28)'; ctx.fillRect(x + 8, ry, pw - 16, 18); }
    drawSpr(ctx, 'i_' + id, 0, x + 20, ry + 9);
    const lv = getWeapon(id);
    drawText(ctx, WEAPONS[id].name, x + 34, ry + 6, { color: WEAPONS[id].fused ? '#ffe45c' : '#fff' });
    if (lv && !WEAPONS[id].fused && w > 380) drawText(ctx, 'Lv ' + lv.lv, x + pw - 130, ry + 6, { color: '#d8dcf8', align: 'center' });
    drawText(ctx, fmtNum(G.dmgBy[id]), x + pw - 62, ry + 6, { align: 'right' });
    drawText(ctx, fmtNum(G.dmgBy[id] / Math.max(1, G.time - (G.gotAt[id] || 0))), x + pw - 14, ry + 6, { align: 'right' });
  });
  const by = y + ph - 28;
  const bw = G.won ? 98 : 110;
  const n = G.won ? 3 : 2;
  const bx = w / 2 - (n * (bw + 6) - 6) / 2;
  const chef = G.p.chef;
  if (UI.button(ctx, 'again', bx, by, bw, 18, 'Cook again', { color: 'green' })) return newGame(chef);
  if (UI.button(ctx, 'menu', bx + bw + 6, by, bw, 18, 'Main menu')) return void (G.state = 'title');
  if (G.won && UI.button(ctx, 'endless', bx + 2 * (bw + 6), by, bw, 18, 'Overtime', { color: 'red' })) continueEndless();
}

// ---------------------------------------------------------------- title
let titleBg = null;
let logoCache = null;
function buildTitleBg(w, h) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const sky = ['#170b24', '#221030', '#34143a', '#4d1a3e', '#6e223c', '#963038', '#c04a34', '#e06a36'];
  const hz = Math.round(h * 0.78);
  for (let y = 0; y < hz; y++) {
    const t = (y / hz) * (sky.length - 1);
    const i = Math.floor(t);
    g.fillStyle = sky[i];
    g.fillRect(0, y, w, 1);
    // ordered dither between bands
    g.fillStyle = sky[Math.min(i + 1, sky.length - 1)];
    const f = t - i;
    const b = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y & 3];
    for (let x = 0; x < w; x++) if (f > (b[x & 3] + 0.5) / 16) g.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = i % 5 ? '#b090b8' : '#ffffff';
    g.fillRect((hash2(i, 1) * w) | 0, (hash2(i, 2) * hz * 0.5) | 0, 1, 1);
  }
  const mx = Math.round(w * 0.5);
  const my = Math.round(h * 0.36);
  const mr = Math.min(h * 0.33, w * 0.36);
  pxEllipse(g, mx, my, mr + 6, mr + 6, 'rgba(255,170,90,0.14)');
  pxEllipse(g, mx, my, mr + 2, mr + 2, 'rgba(255,190,110,0.25)');
  pxEllipse(g, mx, my, mr, mr, '#f0a050');
  pxEllipse(g, mx - mr * 0.06, my - mr * 0.06, mr * 0.92, mr * 0.92, '#ffc878');
  for (const [a, b, r] of [[-0.4, -0.35, 0.15], [0.35, 0.2, 0.2], [-0.15, 0.45, 0.12], [0.45, -0.4, 0.09], [-0.55, 0.15, 0.08]]) pxEllipse(g, mx + a * mr, my + b * mr, r * mr, r * mr, '#f0a050');

  // haunted restaurant skyline
  const sil = '#1c0c20';
  const lit = '#ffd24a';
  const r = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)); };
  const roof = (x, y, bw, bh, col) => { for (let i = 0; i < bh; i++) r(x + (i / bh) * (bw / 2), y - i, bw - (i / bh) * bw, 1, col); };
  for (let i = -1; i < w / 70 + 1; i++) {
    const bh = 30 + hash2(i, 9) * 46;
    const bx = i * 70 + hash2(i, 8) * 20;
    r(bx, hz - bh, 46, bh, '#3a1430');
    roof(bx - 4, hz - bh, 54, 20 + hash2(i, 7) * 18, '#3a1430');
  }
  const tower = (x, tw, th) => {
    r(x, hz - th, tw, th, sil);
    roof(x - 5, hz - th, tw + 10, 34, sil);
    r(x + tw / 2 - 3, hz - th + 12, 6, 12, lit);
    r(x + tw / 2 - 3, hz - th + 40, 6, 12, hash2(x | 0, 3) < 0.6 ? lit : '#5a2030');
    r(x + tw / 2 - 1, hz - th + 12, 1, 40, sil);
  };
  tower(w * 0.04, 34, 120);
  tower(w * 0.15, 24, 84);
  tower(w * 0.8, 26, 92);
  tower(w * 0.9, 34, 134);
  r(0, hz, w, h - hz, '#241226');
  r(0, hz, w, 2, '#5a2438');
  for (let y = hz + 4; y < h; y += 9) for (let x = ((y - hz) % 18 ? 0 : 14) - 10; x < w; x += 28) { r(x, y, 26, 7, hash2(x, y) < 0.5 ? '#351a34' : '#3c1e3a'); r(x, y, 26, 1, '#502a48'); }
  return c;
}
function drawTitleScene(ctx, dimmed) {
  const { w, h } = G.view;
  if (!titleBg || titleBg.width !== w || titleBg.height !== h) titleBg = buildTitleBg(w, h);
  ctx.drawImage(titleBg, 0, 0);
  const t = G.clock;
  for (let i = 0; i < 5; i++) {
    const x = ((t * (14 + i * 5) + i * 190) % (w + 80)) - 40;
    drawSpr(ctx, 'bat', Math.floor(t * 8 + i), w - x, h * (0.1 + i * 0.05) + Math.sin(t * 2 + i) * 8, 1);
  }
  // endless chase along the cobbles
  const base = h * 0.78 + 14;
  const L = w + 420;
  const lead = ((t * 52 + w * 0.8) % L) - 40;
  const chefs = ['auguste', 'nonna', 'jo', 'ren'];
  const chef = chefs[Math.floor((t * 52 + w * 0.8) / L) % 4];
  const run = (n, x, dy, f) => {
    const s = SPR[n];
    if (x < -50 || x > w + 50) return;
    drawShadow(ctx, x, base + dy, s.w * 0.36);
    drawSpr(ctx, n, f, x, base + dy - s.h / 2 + 1);
  };
  run(chef, lead, 0, Math.floor(t * 9));
  ['tomato', 'carrot', 'tomato', 'mushroom', 'onion', 'eggplant', 'mustard', 'broccoli', 'steak', 'tomato', 'onionling'].forEach((n, i) => run(n, lead - 60 - i * 31, (i * 7) % 13 - 3, Math.floor(t * 8 + i)));
  if (dimmed) dim(ctx, dimmed);
}
function drawLogo(ctx, y, maxS) {
  if (!logoCache) {
    const ramp = ['#fff8d0', '#ffe45c', '#ffb020', '#f07a1c', '#d63b2f', '#a01c28'];
    logoCache = [buildLogoWord('CHEF', ramp), buildLogoWord('SURVIVORS', ramp)];
  }
  const { w } = G.view;
  const [a, b] = logoCache;
  const s2 = Math.min(maxS, Math.max(1, Math.floor((w - 20) / b.width)));
  const s1 = Math.min(maxS + 1, s2 + 1);
  ctx.drawImage(a, Math.round((w - a.width * s1) / 2), y, a.width * s1, a.height * s1);
  ctx.drawImage(b, Math.round((w - b.width * s2) / 2), y + 13 * s1, b.width * s2, b.height * s2);
  drawSpr(ctx, 'i_cleaver', 0, w / 2 - (a.width * s1) / 2 - 22, y + 24, 0, 'n', 2);
  drawSpr(ctx, 'i_knife', 0, w / 2 + (a.width * s1) / 2 + 22, y + 24, 1, 'n', 2);
  return y + 13 * s1 + 17 * s2;
}
function coinBadge(ctx) {
  const { w } = G.view;
  const s = fmtNum(Save.data.gold);
  const tw = textWidth(s) + 26;
  panel(ctx, w - tw - 8, 6, tw, 20, '#23253e');
  drawSpr(ctx, 'coin', 0, w - tw + 4, 16);
  drawText(ctx, s, w - 14, 13, { color: '#ffd24a', align: 'right' });
}

function drawTitle(ctx) {
  const { w, h } = G.view;
  drawTitleScene(ctx);
  const ly = drawLogo(ctx, Math.round(h * 0.06), h > 340 ? 3 : 2);
  let y = Math.max(ly + 10, h * 0.42);
  if (UI.button(ctx, 'start', w / 2 - 70, y, 140, 30, 'START', { color: 'green', scale: 2 })) G.state = 'chefs';
  y += 38;
  if (UI.button(ctx, 'shop', w / 2 - 70, y, 140, 19, 'Upgrades', { color: 'gold' })) G.state = 'shop';
  y += 25;
  if (UI.button(ctx, 'cook', w / 2 - 70, y, 140, 19, 'Fusion recipes')) { G.back = 'title'; G.state = 'cookbook'; }
  coinBadge(ctx);
  const tog = (id, label, key, x) => {
    const on = Save.data[key];
    if (UI.button(ctx, id, x, h - 22, 70, 15, label + (on ? ': on' : ': off'), { color: on ? 'blue' : 'grey' })) {
      Save.data[key] = !on;
      Sound.musOn = Save.data.music;
      Sound.sfxOn = Save.data.sfx;
      Sound.applyVolume();
      Save.write();
    }
  };
  tog('tm', 'Music', 'music', 8);
  tog('ts', 'Sound', 'sfx', 84);
  if (Save.data.best) drawText(ctx, 'Best ' + fmtTime(Save.data.best) + (Save.data.wins ? '  Wins ' + Save.data.wins : ''), w - 10, h - 18, { color: '#ffe9c0', outline: '#140c1c', align: 'right' });
}

function drawChefs(ctx) {
  const { w, h } = G.view;
  drawTitleScene(ctx, 0.6);
  heading(ctx, 'Choose your chef', 14);
  const ids = Object.keys(CHEFS);
  const cols = w >= 560 ? 4 : 2;
  const cw = Math.min(134, Math.floor((w - 12) / cols) - 6);
  const rows = 4 / cols;
  const ch = Math.min(178, Math.floor((h - 78) / rows) - 6);
  const x0 = (w - (cw + 6) * cols + 6) / 2;
  const y0 = Math.round(Math.max(38, (h - 34 - (ch + 6) * rows) / 2 + 10));
  const tight = ch < 150;
  ids.forEach((id, i) => {
    const c = CHEFS[id];
    const x = Math.round(x0 + (i % cols) * (cw + 6));
    const y = y0 + Math.floor(i / cols) * (ch + 6);
    const { on, hit } = UI.area(id, x, y, cw, ch);
    panel(ctx, x, y, cw, ch, on ? '#54598c' : '#383a5c');
    if (on) { ctx.fillStyle = '#ffe45c'; ctx.fillRect(x + 3, y + 3, cw - 6, 1); ctx.fillRect(x + 3, y + ch - 4, cw - 6, 1); }
    const sc = tight ? 1 : 2;
    const sy = y + (tight ? 26 : 45);
    drawShadow(ctx, x + cw / 2, sy + 15 * sc, 9 * sc);
    drawSpr(ctx, id, on ? Math.floor(G.clock * 7) : 0, x + cw / 2, sy, 0, 'n', sc);
    let ty = sy + 17 * sc + 6;
    drawText(ctx, c.name, x + cw / 2, ty, { color: '#ffe45c', shadow: '#1a1430', align: 'center' });
    if (!tight) drawText(ctx, c.title, x + cw / 2, (ty += 11), { color: '#a8aee0', align: 'center' });
    ty += 12;
    if (!tight) {
      iconBox(ctx, 'i_' + c.weapon, Math.round(x + cw / 2 - 12), ty, 24);
      ty += 28;
    }
    wrapText(WEAPONS[c.weapon].name, cw - 10).forEach((l) => { drawText(ctx, l, x + cw / 2, ty, { align: 'center' }); ty += 10; });
    wrapText(c.bonus, cw - 10).forEach((l) => { drawText(ctx, l, x + cw / 2, ty + 2, { color: '#a4f0a0', align: 'center' }); ty += 10; });
    if (hit) {
      Sound.play('select');
      G.chef = id;
      G.state = 'maps';
    }
  });
  if (G.state === 'chefs' && UI.button(ctx, 'back', 10, h - 26, 70, 17, 'Back')) G.state = 'title';
}

/** Small picture of a map for the select screen. */
const mapThumbs = {};
function mapThumb(id) {
  if (mapThumbs[id]) return mapThumbs[id];
  const m = MAPS[id];
  const c = makeCanvas(134, 98);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (m.walk) {
    const r = ([x, y, w, h], col) => { g.fillStyle = col; g.fillRect(Math.round(67 + x / 15), Math.round(50 + y / 15), Math.round(w / 15), Math.round(h / 15)); };
    r([-1005, -750, 2010, 1500], '#17121d'); r([-950, -700, 1900, 1430], '#352f40'); r([-1005, -750, 2010, 60], '#b4bfbd');
    m.walk.slice(0, 6).forEach((q) => { r([q[0], q[1] + q[3] - 2, q[2], 40], '#2f5156'); });
    m.walk.slice(0, 6).forEach((q) => r(q, '#8b6548'));
    m.walk.slice(6).forEach((q) => r(q, '#d0a068'));
    m.solid.forEach((q) => r(q, '#c5d0de'));
    r([-900, -142, 216, 280], '#191a24'); r([-860, -100, 60, 60], '#e2582c'); r([-770, 30, 60, 60], '#e2582c');
  } else {
    g.drawImage(FLOORS[m.floor](0, 0), 0, 0, 134, 98, 0, 0, 134, 98);
    m.props.slice(0, 4).forEach((q, i) => g.drawImage(SPR[q.s].f[0].n[0], [8, 84, 50, 66][i], [44, 4, 2, 58][i]));
  }
  return (mapThumbs[id] = c);
}
function drawMaps(ctx) {
  const { w, h } = G.view;
  drawTitleScene(ctx, 0.6);
  heading(ctx, 'Choose a kitchen', 14);
  const ids = Object.keys(MAPS);
  const cw = 156;
  const ch = Math.min(170, h - 80);
  const x0 = Math.round(w / 2 - (ids.length * (cw + 8) - 8) / 2);
  const y = Math.round(Math.max(38, (h - ch) / 2));
  ids.forEach((id, i) => {
    const m = MAPS[id];
    const x = x0 + i * (cw + 8);
    const { on, hit } = UI.area(id, x, y, cw, ch);
    panel(ctx, x, y, cw, ch, on ? '#54598c' : '#383a5c');
    ctx.fillStyle = on ? '#ffe45c' : '#0c0812';
    ctx.fillRect(x + 10, y + 10, 136, 100);
    ctx.drawImage(mapThumb(id), x + 11, y + 11);
    drawText(ctx, m.name, x + cw / 2, y + 118, { color: '#ffe45c', shadow: '#1a1430', align: 'center' });
    wrapText(m.desc, cw - 16).forEach((l, k) => drawText(ctx, l, x + cw / 2, y + 132 + k * 10, { color: '#d8dcf8', align: 'center' }));
    if (hit) {
      Sound.play('select');
      G.map = id;
      newGame(G.chef);
    }
  });
  if (G.state === 'maps' && UI.button(ctx, 'back', 10, h - 26, 70, 17, 'Back')) G.state = 'chefs';
}

const shopCost = (id) => Math.round(SHOP[id].cost * (1 + (Save.data.shop[id] || 0) * 1.1));
function drawShop(ctx) {
  const { w, h } = G.view;
  drawTitleScene(ctx, 0.6);
  heading(ctx, 'Upgrades', 14);
  coinBadge(ctx);
  const ids = Object.keys(SHOP);
  const pw = Math.min(w - 12, 420);
  const rh = 34;
  const ph = 5 * rh + 44;
  const x = Math.round((w - pw) / 2);
  const y = Math.round(Math.max(34, (h - ph) / 2));
  panel(ctx, x, y, pw, ph);
  const cw = Math.floor((pw - 20) / 2);
  let info = '';
  ids.forEach((id, i) => {
    const s = SHOP[id];
    const lv = Save.data.shop[id] || 0;
    const cx = x + 8 + (i % 2) * (cw + 4);
    const cy = y + 8 + Math.floor(i / 2) * rh;
    const maxed = lv >= s.max;
    const cost = shopCost(id);
    const can = !maxed && Save.data.gold >= cost;
    const { on, hit } = UI.area(id, cx, cy, cw, rh - 3, can);
    ctx.fillStyle = on ? '#ffe45c' : '#14101f';
    ctx.fillRect(cx, cy, cw, rh - 3);
    ctx.fillStyle = on ? '#5a5f94' : '#474b78';
    ctx.fillRect(cx + 1, cy + 1, cw - 2, rh - 5);
    iconBox(ctx, s.icon, cx + 3, cy + 3, 25, maxed);
    drawText(ctx, s.name, cx + 33, cy + 5, { shadow: '#1a1430' });
    for (let k = 0; k < s.max; k++) { ctx.fillStyle = '#14101f'; ctx.fillRect(cx + 33 + k * 8, cy + 17, 7, 7); ctx.fillStyle = k < lv ? '#ffd24a' : '#2a2c4a'; ctx.fillRect(cx + 34 + k * 8, cy + 18, 5, 5); }
    drawText(ctx, maxed ? 'Max' : cost, cx + cw - 6, cy + 18, { color: maxed ? '#a4f0a0' : can ? '#ffd24a' : '#d88080', align: 'right' });
    if (on) info = s.desc;
    if (hit) {
      Save.data.gold -= cost;
      Save.data.shop[id] = lv + 1;
      Save.write();
      Sound.play('coin');
    }
  });
  drawText(ctx, info, x + 12, y + ph - 22, { color: '#fff' });
  const spent = Object.keys(Save.data.shop).length > 0;
  if (UI.button(ctx, 'refund', x + pw - 92, y + ph - 27, 82, 17, 'Refund all', { enabled: spent, color: 'red' })) {
    let back = 0;
    for (const id in Save.data.shop) while (Save.data.shop[id] > 0) { Save.data.shop[id]--; back += shopCost(id); }
    Save.data.shop = {};
    Save.data.gold += back;
    Save.write();
  }
  if (UI.button(ctx, 'back', 10, h - 26, 70, 17, 'Back')) G.state = 'title';
}

function drawCookbook(ctx) {
  const { w, h } = G.view;
  if (G.back === 'paused') dim(ctx, 0.75);
  else drawTitleScene(ctx, 0.6);
  const ids = Object.keys(WEAPONS).filter((id) => WEAPONS[id].fused);
  const pw = Math.min(w - 12, 420);
  const rh = Math.min(38, Math.floor((h - 88) / 6));
  const ph = ids.length * rh + 14;
  const x = Math.round((w - pw) / 2);
  const y = Math.round(Math.max(52, (h - ph) / 2 + 6));
  heading(ctx, 'Fusion recipes', y - 44);
  drawText(ctx, w > 430 ? 'Max out both tools (level 6), then pick the fusion on level up or open a chest.' : 'Max both tools (level 6) to fuse them.', w / 2, y - 18, { color: '#fff', outline: '#140c1c', align: 'center' });
  panel(ctx, x, y, pw, ph);
  ids.forEach((id, i) => {
    const d = WEAPONS[id];
    const ry = y + 7 + i * rh;
    const own = (k) => G.back === 'paused' && G.p && getWeapon(k);
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(12,8,30,0.28)'; ctx.fillRect(x + 6, ry, pw - 12, rh); }
    const iy = ry + Math.floor((rh - 24) / 2);
    iconBox(ctx, 'i_' + d.from[0], x + 10, iy, 24, own(d.from[0]));
    drawText(ctx, '+', x + 37, iy + 9, { color: '#ffe45c' });
    iconBox(ctx, 'i_' + d.from[1], x + 45, iy, 24, own(d.from[1]));
    drawText(ctx, '=', x + 72, iy + 9, { color: '#ffe45c' });
    iconBox(ctx, 'i_' + id, x + 80, iy, 24, true);
    drawText(ctx, d.name, x + 110, ry + 4, { color: Save.data.fused[id] ? '#ffe45c' : '#fff', shadow: '#1a1430' });
    wrapText(d.desc, pw - 122).slice(0, 2).forEach((l, k) => drawText(ctx, l, x + 110, ry + 15 + k * 9, { color: '#c8cdf0' }));
  });
  if (UI.button(ctx, 'back', 10, h - 26, 70, 17, 'Back')) G.state = G.back || 'title';
}
