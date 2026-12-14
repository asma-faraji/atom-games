// High-resolution renderer for The Bank of Tomorrow (game id "bank"), in the Ink Wars style:
// header with the vault's progress, dark rounded board on the left, side panel on the right
// (goal, what you carry, pieces and controls while playing; the explanation and a choice after a win).
"use strict";
(function () {
  const C = {
    page: "#000000", board: "#0b0b0c", tile: "#1c1d21", soil: "#221d33", soilOn: "#2c2545",
    small: "#5eead4", large: "#38bdf8", gold: "#f5c84c", conv: "#fb923c", inc: "#4ade80", incDark: "#14532d",
    colony: "#a78bfa", dormant: "#55585f", boost: "#f472b6", sw: "#e2e8f0", warn: "#ff6b6f",
    white: "#ffffff", text: "#e9e9ee", muted: "#9a9ca5", accent: "#f5c84c",
  };
  const W = 1120, H = 796, TOP = 116, BOARD = 640, PAD = 40, SQ = 720, PX = 720, PW = 360;
  const FONT = "-apple-system, Segoe UI, Roboto, Helvetica, Arial";
  const NAMES = {
    small: "Small crystal", large: "Large crystal", vault: "Vault", converter: "Converter (dots = uses left)",
    incubator: "Incubator", colony: "Colony heart (its 8 tiles are soil)", booster: "Booster", switch: "Policy switch",
  };
  const ORDER = ["small", "large", "vault", "converter", "incubator", "colony", "booster", "switch"];

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(ctx, cx, cy, r) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); }
  function wrap(ctx, text, x, y, maxW, lh) {
    const words = text.split(" "); let line = "";
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; }
      else line = t;
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }
  function countLines(ctx, text, maxW) {
    let n = 1, line = "";
    for (const w of text.split(" ")) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { n++; line = w; } else line = t; }
    return n;
  }
  const cap = s => s.replace(/^./, c => c.toUpperCase());

  function gem(ctx, cx, cy, r, big) {
    const a = big ? r * 0.62 : r * 0.36, col = big ? C.large : C.small;
    ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a * 0.8, cy - a * 0.2); ctx.lineTo(cx, cy + a);
    ctx.lineTo(cx - a * 0.8, cy - a * 0.2); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a * 0.8, cy - a * 0.2); ctx.lineTo(cx, cy - a * 0.05);
    ctx.lineTo(cx - a * 0.8, cy - a * 0.2); ctx.closePath(); ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fill();
  }
  function policyMark(ctx, cx, cy, r, pol) {     // the switch's symbol: a sun (first policy) or a moon (second)
    if (pol === "A") {
      circle(ctx, cx, cy, r * 0.32); ctx.fillStyle = C.gold; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = C.gold; ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.moveTo(cx + Math.cos(a) * r * 0.44, cy + Math.sin(a) * r * 0.44);
        ctx.lineTo(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6);
      }
      ctx.stroke();
    } else {
      circle(ctx, cx, cy, r * 0.46); ctx.fillStyle = "#93c5fd"; ctx.fill();
      circle(ctx, cx + r * 0.2, cy - r * 0.12, r * 0.4); ctx.fillStyle = "#2a2c33"; ctx.fill();
    }
  }

  // ------------------------------------------------------------------ one machine, centred at (cx, cy)
  function machine(ctx, o, cx, cy, size, s) {
    const r = size / 2;
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (o.kind === "vault") {
      rr(ctx, cx - r * 0.7, cy - r * 0.6, r * 1.4, r * 1.2, r * 0.18); ctx.fillStyle = C.gold; ctx.fill();
      circle(ctx, cx, cy, r * 0.3); ctx.fillStyle = "#5c4a1a"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = C.gold; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.26, cy + Math.sin(a) * r * 0.26); }
      ctx.stroke();
    } else if (o.kind === "converter") {
      rr(ctx, cx - r * 0.66, cy - r * 0.66, r * 1.32, r * 1.32, r * 0.2);
      ctx.fillStyle = o.uses > 0 ? C.conv : "#4a3523"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = "#3b1d06";       // two arrows chasing round
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.05, r * 0.32, Math.PI * 0.15, Math.PI * 0.95); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.05, r * 0.32, Math.PI * 1.15, Math.PI * 1.95); ctx.stroke();
      const n = o.uses || 0, step = Math.min(r * 0.24, (r * 1.1) / Math.max(1, n));
      for (let i = 0; i < n; i++) { circle(ctx, cx - (n - 1) * step / 2 + i * step, cy + r * 0.48, r * 0.07); ctx.fillStyle = C.white; ctx.fill(); }
    } else if (o.kind === "incubator") {
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.5, r * 0.64, 0, 0, Math.PI * 2);
      ctx.fillStyle = o.ready ? C.inc : o.timer ? "#2f7a4b" : C.incDark; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = C.inc; ctx.stroke();
      if (o.timer) {                                   // countdown ring: one segment per turn left
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, -Math.PI / 2 + i * Math.PI / 2 + 0.12, -Math.PI / 2 + (i + 1) * Math.PI / 2 - 0.12);
          ctx.strokeStyle = i < o.timer ? C.inc : "#1f3a29"; ctx.lineWidth = Math.max(3, r * 0.1); ctx.stroke();
        }
      }
      if (o.ready) {
        for (let i = 0; i < o.ready; i++) gem(ctx, cx - (o.ready - 1) * r * 0.16 + i * r * 0.32, cy, r * 0.55, false);
      }
    } else if (o.kind === "colony") {
      const col = o.dormant ? C.dormant : C.colony;
      for (let i = 0; i < 5; i++) {                    // a flower: the heart of the colony
        const a = i * Math.PI * 2 / 5 - Math.PI / 2;
        circle(ctx, cx + Math.cos(a) * r * 0.32, cy + Math.sin(a) * r * 0.32, r * 0.24); ctx.fillStyle = col; ctx.fill();
      }
      circle(ctx, cx, cy, r * 0.22); ctx.fillStyle = o.dormant ? "#2a2c33" : "#f5f3ff"; ctx.fill();
      ctx.fillStyle = o.dormant ? C.muted : "#3b1f73"; ctx.font = `700 ${Math.round(r * 0.26)}px ${FONT}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(`${o.count}/${o.cap}`, cx, cy + 1);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    } else if (o.kind === "booster") {
      const col = o.used ? C.dormant : C.boost, a = r * 0.6;
      ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a * 0.8, cy + a * 0.1); ctx.lineTo(cx + a * 0.3, cy + a * 0.1);
      ctx.lineTo(cx + a * 0.3, cy + a); ctx.lineTo(cx - a * 0.3, cy + a); ctx.lineTo(cx - a * 0.3, cy + a * 0.1);
      ctx.lineTo(cx - a * 0.8, cy + a * 0.1); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    } else if (o.kind === "switch") {
      circle(ctx, cx, cy, r * 0.7); ctx.fillStyle = "#2a2c33"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = C.sw; ctx.stroke();
      policyMark(ctx, cx, cy, r, s.policy);
    }
  }

  function geometry(s, compact) {
    const top = compact ? 0 : TOP, size = compact ? SQ : BOARD, ox = compact ? 0 : (SQ - BOARD) / 2;
    const pitch = (size - 2 * PAD) / s.n, tile = pitch * 0.91;
    return { top, size, ox, pitch, tile,
             X: x => ox + PAD + x * pitch + (pitch - tile) / 2, Y: y => top + PAD + y * pitch + (pitch - tile) / 2 };
  }

  // draw(canvas, state, t, opts) - t in [0,1]: age of this turn's events (0 = just happened)
  function draw(canvas, s, t = 1, opts = {}) {
    const ctx = canvas.getContext("2d");
    const compact = !!opts.compact;
    const WW = compact ? SQ : W, HH = compact ? SQ : H;
    if (canvas.width !== WW || canvas.height !== HH) { canvas.width = WW; canvas.height = HH; }
    ctx.fillStyle = C.page; ctx.fillRect(0, 0, WW, HH);
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    if (!compact) header(ctx, s);
    const g = geometry(s, compact), { tile, X, Y } = g, rad = tile * 0.12;
    rr(ctx, g.ox, g.top, g.size, g.size, 34); ctx.fillStyle = C.board; ctx.fill();
    const soil = new Map();
    for (const o of s.objs) if (o.kind === "colony") for (const [x, y] of o.soil) soil.set(x + "," + y, o);
    for (let y = 0; y < s.n; y++) for (let x = 0; x < s.n; x++) {
      const col = soil.get(x + "," + y);
      rr(ctx, X(x), Y(y), tile, tile, rad); ctx.fillStyle = col ? (col.dormant ? "#1f1f24" : C.soil) : C.tile; ctx.fill();
    }
    for (const [x, y, v] of s.gems) gem(ctx, X(x) + tile / 2, Y(y) + tile / 2, tile / 2, v > 1);
    for (const o of s.objs) machine(ctx, o, X(o.x) + tile / 2, Y(o.y) + tile / 2, tile, s);
    // you, the collector: a white ring carrying a crystal
    const [px, py] = s.player, pcx = X(px) + tile / 2, pcy = Y(py) + tile / 2;
    circle(ctx, pcx, pcy, tile * 0.28); ctx.fillStyle = "#2a2d36"; ctx.fill();
    ctx.lineWidth = Math.max(4, tile * 0.07); ctx.strokeStyle = C.white; ctx.stroke();
    if (s.carry) gem(ctx, pcx, pcy, tile * 0.36, false);
    // this turn's events float up and fade: +3, -2 +3, ...
    if (t < 1 && s.events) {
      ctx.font = `700 ${Math.round(tile * 0.26)}px ${FONT}`; ctx.textAlign = "center";
      for (const [kind, x, y, a, b] of s.events) {
        if (x < 0) continue;
        const LABEL = { pick: `+${a}`, deposit: `+${a} banked`, convert: `−${a} +${b}`, invest: "−1", collect: `+${a}`,
                        hatch: "ready!", grow: "+1", plant: "−1", boost: "cap 8", policy: "rule!", dormant: "dormant", wake: "awake" }[kind];
        if (!LABEL || kind === "grow") continue;
        const colr = { deposit: C.gold, convert: C.conv, invest: C.inc, collect: C.inc, hatch: C.inc, dormant: C.warn,
                       boost: C.boost, policy: C.sw }[kind] || C.small;
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.fillStyle = colr; ctx.fillText(LABEL, X(x) + tile / 2, Y(y) - tile * 0.05 - t * tile * 0.4);
      }
      ctx.globalAlpha = 1; ctx.textAlign = "left";
    }
    if (!compact) { if (opts.panel) opts.panel(ctx); else rulesPanel(ctx, s); }
  }

  function header(ctx, s) {
    ctx.fillStyle = C.text; ctx.font = `600 26px ${FONT}`;
    ctx.fillText(`Level ${s.level} — ${cap(s.name)}`, 40, 42);
    const bx = 40, by = 60, bw = 470, bh = 14;
    rr(ctx, bx, by, bw, bh, 7); ctx.fillStyle = C.tile; ctx.fill();
    rr(ctx, bx, by, Math.max(14, bw * Math.min(1, s.vault / s.goal)), bh, 7); ctx.fillStyle = C.gold; ctx.fill();
    ctx.fillStyle = C.text; ctx.font = `600 18px ${FONT}`; ctx.fillText(`${s.vault} / ${s.goal}`, bx + bw + 14, by + 13);
    let msg, col = C.muted;
    if (s.won) { msg = "Vault filled!"; col = C.gold; }
    else if (s.notice) { msg = "Time ran out - the level restarted. Try again!"; col = C.warn; }
    else {
      const left = s.turns ? s.turns - s.turn : null;
      msg = `In the vault: ${s.vault} of ${s.goal}` + (left !== null ? ` - ${left} turn${left === 1 ? "" : "s"} left` : "");
      if (left !== null && left <= 8) col = C.warn;
    }
    ctx.fillStyle = col; ctx.font = `16px ${FONT}`; ctx.fillText(msg, bx, by + 34);
    // what you carry (top right)
    ctx.fillStyle = C.muted; ctx.font = `700 13px ${FONT}`; ctx.fillText("CARRYING", PX, 40);
    gem(ctx, PX + 12, 70, 16, false);
    ctx.fillStyle = C.white; ctx.font = `700 30px ${FONT}`; ctx.fillText(`${s.carry}`, PX + 32, 81);
    if (s.has_policy) {
      ctx.fillStyle = C.muted; ctx.font = `700 13px ${FONT}`; ctx.fillText("POLICY", PX + 170, 40);
      circle(ctx, PX + 186, 68, 16); ctx.fillStyle = "#2a2c33"; ctx.fill();
      policyMark(ctx, PX + 186, 68, 24, s.policy);
    }
  }

  function panelBox(ctx, border) {
    rr(ctx, PX, TOP, PW, BOARD, 28); ctx.fillStyle = border ? "#1d1808" : "#0f0f12"; ctx.fill();
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = C.gold; ctx.stroke(); }
  }
  function label(ctx, text, x, y) { ctx.fillStyle = C.accent; ctx.font = `700 13px ${FONT}`; ctx.fillText(text, x, y); }

  function rulesPanel(ctx, s) {
    panelBox(ctx, false);
    const x = PX + 28, w = PW - 56; let y = TOP + 40;
    if (s.notice) {
      ctx.font = `15px ${FONT}`;
      const lines = countLines(ctx, s.notice.text, w - 8);
      rr(ctx, x - 12, y - 26, w + 24, 46 + lines * 21, 12); ctx.fillStyle = "#2a1113"; ctx.fill();
      ctx.fillStyle = C.warn; ctx.font = `700 13px ${FONT}`; ctx.fillText("TRY AGAIN", x, y); y += 24;
      ctx.fillStyle = C.text; ctx.font = `15px ${FONT}`; y = wrap(ctx, s.notice.text, x, y, w - 8, 21) + 34;
    }
    label(ctx, "GOAL", x, y); y += 26;
    ctx.fillStyle = C.white; ctx.font = `600 17px ${FONT}`;
    y = wrap(ctx, `Put ${s.goal} crystal units in the vault${s.turns ? ` within ${s.turns} turns` : ""}.`, x, y, w, 23) + 14;
    label(ctx, "IN THIS WORLD", x, y); y += 24;
    const present = new Set(s.objs.map(o => o.kind));
    if (s.gems.some(g => g[2] === 1)) present.add("small");
    if (s.gems.some(g => g[2] > 1)) present.add("large");
    ctx.textBaseline = "middle";
    for (const k of ORDER) {
      if (!present.has(k)) continue;
      const cx = x + 13, cy = y - 5;
      if (k === "small" || k === "large") gem(ctx, cx, cy, 15, k === "large");
      else machine(ctx, { kind: k, uses: 3, timer: 0, ready: 0, count: 2, cap: 4, used: false, dormant: false }, cx, cy, 30, s);
      ctx.font = `15px ${FONT}`; ctx.fillStyle = C.text; ctx.fillText(NAMES[k], x + 38, y - 4); y += 31;
    }
    ctx.textBaseline = "alphabetic"; y += 6;
    label(ctx, "CONTROLS", x, y); y += 24;
    ctx.font = `15px ${FONT}`;
    for (const [k, v] of [["Arrows", "move"], ["Walk onto a crystal", "pick it up"], ["Walk into a machine", "use it"], ["X", "wait a turn"], ["R", "restart"]]) {
      if (y > TOP + BOARD - 14) break;
      ctx.fillStyle = C.text; ctx.fillText(k, x, y);
      ctx.fillStyle = C.muted; ctx.fillText(v, x + ctx.measureText(k + "  ").width, y); y += 22;
    }
  }

  // ------------------------------------------------------------------ the win, explained
  const BUTTONS = { next: [PX + 28, TOP + BOARD - 100, 146, 50], again: [PX + 186, TOP + BOARD - 100, 146, 50] };
  function buttonAt(canvas, clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x = (clientX - r.left) * canvas.width / r.width, y = (clientY - r.top) * canvas.height / r.height;
    for (const [name, [bx, by, bw, bh]] of Object.entries(BUTTONS))
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) return name;
    return null;
  }

  function winPanel(ctx, c, a) {
    panelBox(ctx, true);
    ctx.save(); ctx.globalAlpha = a;
    const x = PX + 28, w = PW - 56; let y = TOP + 60;
    circle(ctx, x + 16, y - 10, 16); ctx.fillStyle = C.gold; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.white; ctx.stroke();
    ctx.fillStyle = C.white; ctx.font = `700 23px ${FONT}`; ctx.fillText(c.title, x + 44, y); y += 26;
    ctx.fillStyle = C.muted; ctx.font = `15px ${FONT}`; ctx.fillText(`Level ${c.level} - ${cap(c.name)}`, x + 44, y); y += 40;
    label(ctx, "DISCOVERY", x, y); y += 26;
    ctx.fillStyle = C.white; ctx.font = `600 16px ${FONT}`; y = wrap(ctx, c.rule, x, y, w, 22) + 16;
    label(ctx, "WHAT HAPPENED", x, y); y += 25;
    ctx.fillStyle = C.text; ctx.font = `14px ${FONT}`;
    for (const l of c.lines) y = wrap(ctx, "• " + l, x, y, w, 20) + 5;
    y += 8;
    label(ctx, "RESULT", x, y); y += 23;
    ctx.fillStyle = C.gold; ctx.font = `600 15px ${FONT}`; wrap(ctx, c.score, x, y, w, 20);
    const [nx, ny, nw, nh] = BUTTONS.next, [ax, ay, aw, ah] = BUTTONS.again;
    rr(ctx, nx, ny, nw, nh, 14); ctx.fillStyle = C.gold; ctx.fill();
    rr(ctx, ax, ay, aw, ah, 14); ctx.lineWidth = 2; ctx.strokeStyle = C.gold; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = "#1d1808"; ctx.fillText(c.last ? "Start over" : "Next level →", nx + nw / 2, ny + nh / 2 + 1);
    ctx.fillStyle = C.text; ctx.fillText("↻ Play again", ax + aw / 2, ay + ah / 2 + 1);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = C.muted;
    ctx.fillText("Enter", nx + nw / 2, ny + nh + 16); ctx.fillText("R", ax + aw / 2, ay + ah + 16);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.restore();
  }

  function celebrate(canvas, c, t) {
    const b = Object.assign({}, c.board, { events: [], won: true });
    const a = Math.max(0, Math.min(1, (t - 0.3) / 0.4));
    draw(canvas, b, 1, { panel: ctx => winPanel(ctx, c, a) });
    if (t < 1.2) {                                     // the vault glows
      const ctx = canvas.getContext("2d"), g = geometry(b, false), k = t / 1.2;
      for (const o of b.objs) if (o.kind === "vault") {
        circle(ctx, g.X(o.x) + g.tile / 2, g.Y(o.y) + g.tile / 2, g.tile * (0.5 + 0.6 * k));
        ctx.lineWidth = 5; ctx.strokeStyle = `rgba(245,200,76,${1 - k})`; ctx.stroke();
      }
    }
  }

  window.BANK_UI = { draw, celebrate, buttonAt, W, H, ANIM_MS: 600 };
  window.CUSTOM_UI = Object.assign(window.CUSTOM_UI || {}, { bank: window.BANK_UI });
})();
