// The interface around the game: readouts, upgrades, settings, and the prestige screen.
import { Big } from "./bignum.js";
import { balance, bus, state, saves, view, clamp, lighter, MAX_TIER } from "./core.js";
import { css } from "./fx.js";
import { el, button, setText } from "./dom.js";

const $ = (id) => document.getElementById(id);
const hm = (s) => `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;

export const ui = {
  tier: null,
  mode: 1,
  rows: [],
  toastT: 0,
  refreshT: 0,

  init() {
    for (const m of [1, 10, -1]) {
      const b = button($("modes"), m > 0 ? `x${m}` : "max", () => {
        ui.mode = m;
        for (const x of $("modes").children) x.setAttribute("aria-pressed", x === b);
        ui.refreshRows();
      });
      b.setAttribute("aria-pressed", m === 1);
    }
    const toggle = () => {
      const closed = $("upgrades").classList.toggle("closed");
      $("collapse").textContent = closed ? "+" : "–";
      $("collapse").setAttribute("aria-expanded", !closed);
      open.setAttribute("aria-pressed", !closed);
    };
    $("collapse").addEventListener("click", toggle);
    const open = button($("menu"), "Upgrades", toggle);
    open.id = "open-upgrades";
    open.setAttribute("aria-pressed", true);
    if (view.narrow) toggle(); // on phones the list covers part of the game
    for (const tab of ["Settings", "Stats", "Save"]) button($("menu"), tab, () => openSettings(tab));
    $("evolve").addEventListener("click", () => bus.emit(state.tier >= MAX_TIER ? "bigBang" : "evolve"));
    // A click must not leave the focus on a button, or Space would press it again.
    addEventListener("click", (e) => {
      const b = e.target.closest?.("#hud button");
      if (b && e.detail > 0) b.blur();
    });

    bus.on("tierLoaded", (t) => ui.load(t));
    bus.on("bought", () => ui.refreshRows());
    bus.on("toast", (text) => {
      setText($("toast"), text);
      ui.toastT = 2.5;
    });
    bus.on("threshold", (t) =>
      bus.emit("toast", t < MAX_TIER ? "Threshold reached! Evolve whenever you're ready." : "The universe is yours. The Big Bang awaits.")
    );
    bus.on("transition", (on) => $("hud").classList.toggle("off", on));
    bus.on("settings", () => {
      const k = clamp(Number(state.settings.ui_scale) || 1, 0.8, 1.6);
      document.body.style.setProperty("--text", `${1.5 * k}rem`);
      document.body.style.setProperty("--ui", k);
      ui.refreshRows();
    });
  },

  load(tier) {
    ui.tier = tier;
    const d = tier.data;
    setText($("tier"), `Tier ${d.tier} · ${d.display_name} · ${d.verb}`);
    $("tier").style.color = css(lighter(d.color, 0.2));
    $("hud").style.setProperty("--tier", css(d.color));
    ui.rows = [];
    $("upgrade-list").replaceChildren();
    $("upgrade-list").scrollTop = 0;
    for (const u of tier.upgrades()) ui.rows.push(upgradeRow($("upgrade-list"), u, () => ui.mode));
    setText($("hint"), "");
    $("side").replaceChildren();
    const panel = el("section", "panel");
    tier.buildPanel(panel);
    if (panel.childNodes.length) $("side").append(panel);
    ui.refreshT = 0;
    ui.update(0);
  },
  refreshRows() {
    for (const r of ui.rows) r.refresh();
  },

  update(dt) {
    const t = ui.tier;
    if (!t) return;
    setText($("mass"), state.mass.format());
    setText($("rate"), state.income.format() + " /s");
    ui.resource(t.resource());
    if (ui.toastT > 0 || dt === 0) {
      ui.toastT -= dt;
      $("toast").style.opacity = clamp(ui.toastT, 0, 1);
    }
    ui.refreshT -= dt;
    if (ui.refreshT > 0) return;
    ui.refreshT = 0.1;
    ui.refreshRows();
    t.updatePanel();
    const hint = t.failed ? "" : t.hint();
    if (hint) setText($("hint"), hint);
    $("hint").classList.toggle("on", !!hint);

    const last = state.tier >= MAX_TIER;
    const next = last ? "Big Bang" : balance.tier(state.tier + 1).display_name;
    setText($("goal-text"), `→ ${next}  (${state.mass} / ${balance.threshold(state.tier)})`);
    const p = state.progress() * 100;
    $("progress").firstElementChild.style.width = p + "%";
    setText($("progress").lastElementChild, Math.floor(p) + "%");
    setText($("goal-hint"), t.goal());
    $("evolve").hidden = !t.ready();
    setText($("evolve"), last ? `Big Bang  (+${state.projectedSp()} SP)` : `Evolve → ${next}`);
  },
  resource(d) {
    const box = $("resource");
    box.hidden = !d;
    if (!d) return;
    const f = clamp(d.value / d.max, 0, 1);
    const [a, b] = d.warn;
    const danger = d.high ? f : 1 - f;
    const level = a === undefined ? 0 : danger >= b ? 2 : danger >= a ? 1 : 0;
    const cb = state.settings.colorblind;
    const color = level === 2 ? (cb ? "#f259e6" : "#ff4033") : level === 1 ? "#ffbf33" : css(d.color);
    const [label, bar] = box.children;
    setText(label, ["", "▲ ", "!! "][level] + d.text);
    label.style.color = level ? color : "";
    bar.firstElementChild.style.cssText = `width:${f * 100}%;background:${color}`;
    const marks = d.warn.map((w) => (d.high ? w : 1 - w) * 100).join();
    if (bar.dataset.marks !== marks) {
      bar.dataset.marks = marks;
      bar.querySelectorAll("u").forEach((u) => u.remove());
      for (const m of marks ? marks.split(",") : []) el("u", "", bar).style.left = m + "%";
    }
  },

  // True while a window is open: keys belong to it then.
  busy: () => !!document.querySelector("dialog[open]"),

  offline(seconds, gained, collect) {
    const d = el("dialog", "message", $("dialogs"));
    el("h2", "", d, "Welcome back");
    const eff = Math.round(balance.offlineEfficiency() * 100);
    el("p", "", d, `You were away for ${hm(seconds)}.\nYour gravity kept working at ${eff}% efficiency.\n\n+${gained} mass`);
    button(d, "Collect", () => d.close());
    d.addEventListener("close", () => {
      collect();
      d.remove();
    });
    d.showModal();
  },
  prestige: (gained, confirm) => openPrestige(gained, confirm),
};

// --- upgrades ----------------------------------------------------------------------------------
function upgradeRow(parent, u, mode, after) {
  const b = button(parent, "", () => {
    state.buy(u, mode());
    after?.();
  }, "upgrade");
  const name = el("b", "", b);
  const cost = el("em", "", b);
  const desc = el("small", "", b);
  return {
    refresh() {
      b.hidden = !state.unlocked(u);
      const lv = state.levelOf(u);
      setText(name, `${u.display_name}  Lv ${lv}${u.max_level >= 0 ? ` / ${u.max_level}` : ""}`);
      setText(desc, lv > 0 ? balance.describe(u, lv) : "Next: " + balance.describe(u, 1));
      if (balance.isMaxed(u, lv)) {
        setText(cost, "MAX");
        b.disabled = true;
        return;
      }
      const q = state.quote(u, mode());
      setText(cost, (q.n > 1 ? `x${q.n}  ` : "") + q.cost + (u.tier === 0 ? " SP" : ""));
      b.disabled = !q.ok;
    },
  };
}

// --- settings, stats and saves --------------------------------------------------------------------
function openSettings(tab) {
  const d = el("dialog", "settings", $("dialogs"));
  d.setAttribute("aria-label", "Settings, stats and save");
  const tabs = el("div", "tabs", d);
  const page = el("div", "page", d);
  button(d, "Close", () => d.close());
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => e.target === d && d.close());
  const pages = { Settings: settingsPage, Stats: statsPage, Save: savePage };
  const show = (name) => {
    for (const b of tabs.children) b.setAttribute("aria-pressed", b.textContent === name);
    page.replaceChildren();
    pages[name](page, d);
  };
  for (const name of Object.keys(pages)) button(tabs, name, () => show(name));
  show(tab);
  d.showModal();
}

function settingsPage(page) {
  const check = (text, target, key, done) => {
    const l = el("label", "", page);
    const c = el("input", "", l);
    c.type = "checkbox";
    c.checked = !!target[key];
    l.append(text);
    c.addEventListener("change", () => {
      target[key] = c.checked;
      done?.();
    });
  };
  const slide = (text, key, min, max) => {
    const l = el("label", "", page);
    el("span", "", l, text);
    const s = el("input", "", l);
    Object.assign(s, { type: "range", min, max, step: 0.05, value: state.settings[key] });
    s.addEventListener("change", () => {
      state.settings[key] = Number(s.value);
      state.applySettings();
    });
  };
  check("Always scientific notation", state.settings, "always_scientific", state.applySettings);
  check("Reduce motion (short transitions, no shake)", state.settings, "reduce_motion", state.applySettings);
  check("Colour-blind-safe warning palette", state.settings, "colorblind", state.applySettings);
  check("Mute all audio", state.settings, "mute", state.applySettings);
  slide("Music volume", "music_volume", 0, 1);
  slide("SFX volume", "sfx_volume", 0, 1);
  slide("UI font scale", "ui_scale", 0.8, 1.6);
  check("Auto-Evolve (needs permanent upgrade)", state.toggles, "auto_evolve");
  check("Auto-Buy (needs permanent upgrade)", state.toggles, "auto_buy");
}

function statsPage(page) {
  const s = state.stats;
  const t = Math.floor(s.play_time);
  const names = state.active_constants.map((id) => balance.constants.find((c) => c.id === id).display_name);
  el("p", "stats", page, [
    `Play time: ${hm(t)} ${t % 60}s`,
    `Total mass gathered: ${s.total_mass}`,
    `Peak mass this universe: ${state.peak_mass}`,
    `Best peak ever: ${Big.max(s.best_peak, state.peak_mass)}`,
    `Evolutions: ${s.evolutions}`,
    `Failures: ${s.failures}`,
    `Resilience: ${state.resilience}   Stardust: ${state.stardust}`,
    `Income multiplier: x${state.incomeMult().toFixed(2)}`,
    `Universes created: ${state.universes}`,
    `Singularity Points: ${state.sp}`,
    `Galaxies merged (all time): ${s.galaxies_merged_total + state.galaxies_merged}`,
    `Active constants: ${names.join(", ") || "none"}`,
  ].join("\n"));
}

function savePage(page, dialog) {
  const row = el("div", "row", page);
  const text = el("textarea");
  text.placeholder = "Paste a save string here and press Import.";
  text.setAttribute("aria-label", "Save string");
  text.spellcheck = false;
  const status = el("p");
  status.setAttribute("role", "status");
  button(row, "Save now", () => setText(status, saves.save() ? "Saved." : "This browser isn't letting the game save. Use Export to keep your progress."));
  button(row, "Export", async () => {
    text.value = saves.exportString();
    text.select();
    try {
      await navigator.clipboard.writeText(text.value);
      setText(status, "Exported and copied to the clipboard.");
    } catch {
      setText(status, "Exported. Copy the text above to keep it.");
    }
  });
  button(row, "Import", () => {
    if (saves.importString(text.value)) dialog.close();
    else setText(status, "Import failed: not a valid save string.");
  });
  let armed = false;
  const reset = button(row, "Hard reset", () => {
    if (!armed) {
      armed = true;
      setText(reset, "Click again to WIPE");
      return;
    }
    saves.hardReset();
    dialog.close();
  });
  page.append(text, status);
}

// --- prestige -------------------------------------------------------------------------------------------
function openPrestige(gained, confirm) {
  const chosen = new Set();
  const d = el("dialog", "prestige", $("dialogs"));
  el("h2", "", d, `Universe ${state.universes + 1}`);
  const points = el("p", "", d);
  const cols = el("div", "columns", d);
  const column = (title) => {
    const s = el("section", "panel", cols);
    el("h3", "", s, title);
    return s;
  };
  const shop = el("div", "", column("Permanent upgrades"));
  const rows = balance.upgrades(0).map((u) => upgradeRow(shop, u, () => 1, () => refresh()));
  const side = column("Physical constants for the next universe");
  const slots = el("p", "dim", side);
  const list = el("div", "", side);
  const buttons = balance.constants.map((c) => {
    const b = button(list, "", () => {
      if (!state.unlocked_constants.includes(c.id)) state.unlockConstant(c.id);
      else if (!chosen.delete(c.id) && chosen.size < balance.constantSlots(state.universes)) chosen.add(c.id);
      refresh();
    }, "constant");
    const head = el("b", "", b);
    el("small", "", b, `+ ${c.upside}   − ${c.downside}`);
    return { c, b, head };
  });
  const refresh = () => {
    setText(points, `+${gained} Singularity Points this Big Bang   ·   ${state.sp} SP available`);
    for (const r of rows) r.refresh();
    setText(slots, `Choose up to ${balance.constantSlots(state.universes)} (${chosen.size} chosen). Unlock a constant once with SP, then switch it on.`);
    for (const { c, b, head } of buttons) {
      const owned = state.unlocked_constants.includes(c.id);
      setText(head, (chosen.has(c.id) ? "[ON] " : "") + c.display_name + (owned ? "" : `   (unlock: ${c.unlock_cost} SP)`));
      b.setAttribute("aria-pressed", chosen.has(c.id));
      b.classList.toggle("far", !owned && state.sp < c.unlock_cost);
    }
  };
  refresh();
  const go = button(d, "Begin new universe", () => {
    d.remove();
    confirm([...chosen]);
  }, "go");
  // Escape must not skip the choice.
  d.addEventListener("cancel", (e) => e.preventDefault());
  d.addEventListener("close", () => d.isConnected && d.showModal());
  d.showModal();
  go.blur();
}
