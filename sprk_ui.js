// High-resolution renderer for The Last Spark (game id "sprk"), in the Ink Wars style:
// header with turns survived and the heat meter, dark rounded board on the left, side panel on the right
// (goal, where your heat went last turn, pieces and controls while playing; the explanation and a choice after a win).
"use strict";
(function () {
  const C = {
    page: "#000000", board: "#0b0b0c", tile: "#1c1d21", frost: "#123049", frostLine: "#7dd3fc",
    lantern: "#fbbf24", lanternGlow: "rgba(251,191,36,0.35)", used: "#3a3b42", hut: "#a16207", hutRoof: "#ca8a04",
    cloud: "#cbd5e1", aura: "rgba(125,211,252,0.18)", shield: "#60a5fa", clockA: "#fbbf24", clockB: "#a78bfa",
    spark: "#ffb347", sparkHot: "#fff1c2", sparkCold: "#b91c1c", warn: "#ff6b6f", good: "#4ade80",
    white: "#ffffff", text: "#e9e9ee", muted: "#9a9ca5", accent: "#ffb347",
  };
  const W = 1120, H = 796, TOP = 116, BOARD = 640, PAD = 40, SQ = 720, PX = 720, PW = 360;
  const FONT = "-apple-system, Segoe UI, Roboto, Helvetica, Arial";
  const NAMES = {
    lantern: "Lantern", frost: "Frost tile", shelter: "Shelter (dots = turns left)", cloud: "Frost cloud",
    shield: "Heat shield", clock: "Eclipse clock",
  };
  const LABEL = { cold: "cold", frost: "frost", cloud: "cloud", lantern: "lantern", wasted: "wasted (over 8)",
                  sheltered: "sheltered", shielded: "shield blocked the cloud", shield: "picked up a shield", eclipse: "the clock turned!" };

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
  const ease = t => 1 - Math.pow(1 - t, 3);
  function heatColour(h) { return h >= 6 ? C.sparkHot : h >= 3 ? C.spark : C.sparkCold; }

  // ------------------------------------------------------------------ pieces
  function lantern(ctx, cx, cy, r, lit) {
    if (lit) { const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); g.addColorStop(0, C.lanternGlow); g.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = g; circle(ctx, cx, cy, r); ctx.fill(); }
    rr(ctx, cx - r * 0.28, cy - r * 0.42, r * 0.56, r * 0.78, r * 0.12);
    ctx.fillStyle = lit ? C.lantern : C.used; ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = lit ? "#7c4a03" : "#55575f"; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.18, cy - r * 0.5); ctx.lineTo(cx + r * 0.18, cy - r * 0.5); ctx.stroke();
    if (lit) { circle(ctx, cx, cy - r * 0.04, r * 0.12); ctx.fillStyle = "#fff7d6"; ctx.fill(); }
  }
  function hut(ctx, cx, cy, r, left, max) {
    const on = left > 0;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.62, cy - r * 0.02); ctx.lineTo(cx, cy - r * 0.6); ctx.lineTo(cx + r * 0.62, cy - r * 0.02); ctx.closePath();
    ctx.fillStyle = on ? C.hutRoof : C.used; ctx.fill();
    rr(ctx, cx - r * 0.46, cy - r * 0.04, r * 0.92, r * 0.5, r * 0.06); ctx.fillStyle = on ? C.hut : "#2c2d33"; ctx.fill();
    rr(ctx, cx - r * 0.12, cy + r * 0.12, r * 0.24, r * 0.34, r * 0.05); ctx.fillStyle = "#1c1209"; ctx.fill();
    const n = Math.min(left, 20), step = Math.min(r * 0.16, (r * 1.5) / Math.max(1, n));
    for (let i = 0; i < n; i++) { circle(ctx, cx - (n - 1) * step / 2 + i * step, cy + r * 0.66, r * 0.05); ctx.fillStyle = C.white; ctx.fill(); }
  }
  function cloud(ctx, cx, cy, r, look) {
    ctx.fillStyle = C.cloud;
    for (const [dx, dy, k] of [[-0.32, 0.08, 0.34], [0.32, 0.08, 0.34], [0, -0.14, 0.42], [0, 0.18, 0.36]]) {
      circle(ctx, cx + dx * r, cy + dy * r, k * r); ctx.fill();
    }
    const [lx, ly] = look;                               // two little eyes that watch you
    for (const sx of [-0.16, 0.16]) {
      circle(ctx, cx + sx * r + lx * r * 0.07, cy + ly * r * 0.07, r * 0.07); ctx.fillStyle = "#334155"; ctx.fill();
    }
  }
  function shieldIcon(ctx, cx, cy, r) {
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.55); ctx.lineTo(cx + r * 0.45, cy - r * 0.32); ctx.lineTo(cx + r * 0.38, cy + r * 0.2);
    ctx.lineTo(cx, cy + r * 0.58); ctx.lineTo(cx - r * 0.38, cy + r * 0.2); ctx.lineTo(cx - r * 0.45, cy - r * 0.32); ctx.closePath();
    ctx.fillStyle = C.shield; ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = "#dbeafe"; ctx.stroke();
  }
  function clockIcon(ctx, cx, cy, r, regime, toFlip) {
    const col = regime === "A" ? C.clockA : C.clockB;
    circle(ctx, cx, cy, r * 0.62); ctx.fillStyle = "#15161a"; ctx.fill();
    ctx.lineWidth = Math.max(3, r * 0.1); ctx.strokeStyle = "#2c2e36"; ctx.stroke();
    if (toFlip !== null && toFlip !== undefined) {          // arc: how long until the rule flips
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * toFlip / 10);
      ctx.strokeStyle = col; ctx.stroke();
    }
    if (regime === "A") {
      circle(ctx, cx, cy, r * 0.22); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.06); ctx.strokeStyle = col; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3); ctx.lineTo(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42); }
      ctx.stroke();
    } else {
      circle(ctx, cx, cy, r * 0.32); ctx.fillStyle = col; ctx.fill();
      circle(ctx, cx + r * 0.14, cy - r * 0.1, r * 0.28); ctx.fillStyle = "#15161a"; ctx.fill();
    }
  }
  function spark(ctx, cx, cy, r, heat, max, shieldCharge) {
    const k = Math.max(0.15, heat / max), col = heatColour(heat);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * (0.5 + 0.5 * k));
    g.addColorStop(0, "rgba(255,200,120,0.55)"); g.addColorStop(1, "rgba(255,160,60,0)");
    ctx.fillStyle = g; circle(ctx, cx, cy, r * (0.5 + 0.5 * k)); ctx.fill();
    circle(ctx, cx, cy, r * (0.16 + 0.2 * k)); ctx.fillStyle = col; ctx.fill();
    circle(ctx, cx - r * 0.06, cy - r * 0.06, r * 0.07 * (0.5 + k)); ctx.fillStyle = "#fffaf0"; ctx.fill();
    if (shieldCharge > 0) {
      circle(ctx, cx, cy, r * 0.7); ctx.lineWidth = Math.max(3, r * 0.08); ctx.strokeStyle = C.shield; ctx.stroke();
    }
  }

  function geometry(s, compact) {
    const top = compact ? 0 : TOP, size = compact ? SQ : BOARD, ox = compact ? 0 : (SQ - BOARD) / 2;
    const pitch = (size - 2 * PAD) / s.n, tile = pitch * 0.91;
    return { top, size, ox, pitch, tile, X: x => ox + PAD + x * pitch + (pitch - tile) / 2, Y: y => top + PAD + y * pitch + (pitch - tile) / 2 };
  }

  // draw(canvas, state, t, opts) - t in [0,1]: how far this turn's movement has played (0 = just happened)
  function draw(canvas, s, t = 1, opts = {}) {
    const ctx = canvas.getContext("2d");
    const compact = !!opts.compact;
    const WW = compact ? SQ : W, HH = compact ? SQ : H;
    if (canvas.width !== WW || canvas.height !== HH) { canvas.width = WW; canvas.height = HH; }
    ctx.fillStyle = C.page; ctx.fillRect(0, 0, WW, HH);
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    if (!compact) header(ctx, s);
    const g = geometry(s, compact), { tile, X, Y, pitch } = g, rad = tile * 0.12, r = tile / 2;
    rr(ctx, g.ox, g.top, g.size, g.size, 34); ctx.fillStyle = C.board; ctx.fill();
    const frost = new Set(s.frost.map(([x, y]) => x + "," + y));
    for (let y = 0; y < s.n; y++) for (let x = 0; x < s.n; x++) {
      rr(ctx, X(x), Y(y), tile, tile, rad);
      const f = frost.has(x + "," + y);
      ctx.fillStyle = f ? C.frost : C.tile; ctx.fill();
      if (f) {                                               // a frost crystal
        const cx = X(x) + r, cy = Y(y) + r;
        ctx.strokeStyle = C.frostLine; ctx.lineWidth = Math.max(1.5, tile * 0.03); ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.moveTo(cx - Math.cos(a) * r * 0.4, cy - Math.sin(a) * r * 0.4); ctx.lineTo(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.4); }
        ctx.stroke();
      }
    }
    const e = ease(t);
    const cloudPos = s.clouds.map((c, i) => {
      const mv = s.cloud_moves && s.cloud_moves[i];
      return mv ? [mv[0][0] + (mv[1][0] - mv[0][0]) * e, mv[0][1] + (mv[1][1] - mv[0][1]) * e] : c;
    });
    // where each cloud's cold reaches: the 8 tiles around it (kept inside the board)
    ctx.save(); rr(ctx, g.ox, g.top, g.size, g.size, 34); ctx.clip();
    for (const [x, y] of cloudPos) {
      rr(ctx, X(x) - pitch + 3, Y(y) - pitch + 3, tile + 2 * pitch - 6, tile + 2 * pitch - 6, rad * 2);
      ctx.fillStyle = C.aura; ctx.fill();
      ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(125,211,252,0.45)"; ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    for (const [x, y, left] of s.shelters) hut(ctx, X(x) + r, Y(y) + r, r, left);
    for (const [x, y, lit] of s.lanterns) lantern(ctx, X(x) + r, Y(y) + r, r, lit);
    for (const [x, y] of s.shields) shieldIcon(ctx, X(x) + r, Y(y) + r, r);
    if (s.clock) clockIcon(ctx, X(s.clock[0]) + r, Y(s.clock[1]) + r, r, s.regime, s.to_flip);
    const [px, py] = s.pos;
    for (const [x, y] of cloudPos) {
      const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) || 1;
      cloud(ctx, X(x) + r, Y(y) + r, r, [dx / d, dy / d]);
    }
    spark(ctx, X(px) + r, Y(py) + r, r, s.heat, s.max_heat, s.shield);
    // this turn's heat changes float up from the spark
    if (t < 1 && s.log && s.log.length) {
      ctx.textAlign = "center"; ctx.font = `700 ${Math.round(tile * 0.22)}px ${FONT}`;
      let k = 0;
      for (const [label, v] of s.log) {
        if (!v && !["sheltered", "shielded", "shield", "eclipse"].includes(label)) continue;
        const txt = v ? `${v > 0 ? "+" : ""}${v} ${label === "wasted" ? "wasted" : label}` : (label === "eclipse" ? "the clock turned!" : label);
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.fillStyle = v > 0 ? C.lantern : v < 0 ? (label === "cold" ? C.muted : C.frostLine) : C.good;
        ctx.fillText(txt, X(px) + r, Y(py) - tile * 0.08 - k * tile * 0.26 - t * tile * 0.35);
        k++;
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
    rr(ctx, bx, by, Math.max(14, bw * Math.min(1, s.turn / s.goal)), bh, 7); ctx.fillStyle = C.accent; ctx.fill();
    ctx.fillStyle = C.text; ctx.font = `600 18px ${FONT}`; ctx.fillText(`Turn ${s.turn} / ${s.goal}`, bx + bw + 14, by + 13);
    let msg, col = C.muted;
    if (s.won) { msg = "You survived!"; col = C.accent; }
    else if (s.notice) { msg = "Your spark went out - the level restarted. Try again!"; col = C.warn; }
    else {
      const left = s.goal - s.turn;
      msg = `Survive ${left} more turn${left === 1 ? "" : "s"}`;
      if (s.heat <= 2) { msg += " - your spark is nearly out!"; col = C.warn; }
    }
    ctx.fillStyle = col; ctx.font = `16px ${FONT}`; ctx.fillText(msg, bx, by + 34);
    // the heat meter: 8 flames
    ctx.fillStyle = C.muted; ctx.font = `700 13px ${FONT}`; ctx.fillText(`HEAT  ${s.heat} / ${s.max_heat}`, PX, 40);
    for (let i = 0; i < s.max_heat; i++) {
      const x = PX + i * 30 + 10, y = 70, on = i < s.heat;
      ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.quadraticCurveTo(x + 10, y - 2, x + 6, y + 8); ctx.quadraticCurveTo(x, y + 13, x - 6, y + 8);
      ctx.quadraticCurveTo(x - 10, y - 2, x, y - 14); ctx.closePath();
      ctx.fillStyle = on ? heatColour(s.heat) : "#26272d"; ctx.fill();
    }
    if (s.shield > 0) {
      shieldIcon(ctx, PX + 262, 64, 22);
      ctx.fillStyle = C.shield; ctx.font = `700 16px ${FONT}`; ctx.fillText(`×${s.shield}`, PX + 278, 70);
    }
  }

  function panelBox(ctx, border) {
    rr(ctx, PX, TOP, PW, BOARD, 28); ctx.fillStyle = border ? "#1f1405" : "#0f0f12"; ctx.fill();
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = C.accent; ctx.stroke(); }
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
      ctx.fillStyle = C.text; ctx.font = `15px ${FONT}`; y = wrap(ctx, s.notice.text, x, y, w - 8, 21) + 30;
    }
    label(ctx, "GOAL", x, y); y += 26;
    ctx.fillStyle = C.white; ctx.font = `600 17px ${FONT}`;
    y = wrap(ctx, `Survive ${s.goal} turns. If your heat reaches 0, your spark goes out.`, x, y, w, 23) + 12;
    if (s.turn > 0 && !s.notice) {                       // where your heat went last turn
      label(ctx, "LAST TURN", x, y); y += 24;
      const parts = s.log.filter(([, v]) => v).map(([l, v]) => `${v > 0 ? "+" : ""}${v} ${l === "wasted" ? "wasted" : l}`);
      const notes = s.log.filter(([l, v]) => !v).map(([l]) => LABEL[l] || l);
      ctx.font = `600 16px ${FONT}`; ctx.fillStyle = C.text;
      ctx.fillText(`Heat ${s.prev_heat} → ${s.heat}`, x, y);
      ctx.font = `15px ${FONT}`; ctx.fillStyle = C.muted;
      y = wrap(ctx, [parts.join(", ") || "no change", ...notes].join(" · "), x + 110, y, w - 110, 20) + 10;
    }
    label(ctx, "IN THIS WORLD", x, y); y += 22;
    const kinds = [];
    if (s.lanterns.length) kinds.push("lantern");
    if (s.frost.length) kinds.push("frost");
    if (s.shelters.length) kinds.push("shelter");
    if (s.clouds.length) kinds.push("cloud");
    if (s.shields.length || s.shield) kinds.push("shield");
    if (s.clock) kinds.push("clock");
    ctx.textBaseline = "middle";
    for (const k of kinds) {
      const cx = x + 14, cy = y - 4, rr2 = 15;
      if (k === "lantern") lantern(ctx, cx, cy, rr2, true);
      else if (k === "frost") { rr(ctx, cx - 12, cy - 12, 24, 24, 4); ctx.fillStyle = C.frost; ctx.fill(); }
      else if (k === "shelter") hut(ctx, cx, cy, rr2, 3);
      else if (k === "cloud") cloud(ctx, cx, cy, rr2, [0, 0]);
      else if (k === "shield") shieldIcon(ctx, cx, cy, rr2);
      else if (k === "clock") clockIcon(ctx, cx, cy, rr2, s.regime, null);
      ctx.font = `15px ${FONT}`; ctx.fillStyle = C.text; ctx.fillText(NAMES[k], x + 38, y - 3); y += 30;
    }
    ctx.textBaseline = "alphabetic"; y += 6;
    label(ctx, "CONTROLS", x, y); y += 23;
    ctx.font = `15px ${FONT}`;
    for (const [k, v] of [["Arrows", "move"], ["Walk into a lantern", "light it"], ["X", "wait a turn"], ["R", "restart"]]) {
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
    circle(ctx, x + 16, y - 10, 16); ctx.fillStyle = C.accent; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.white; ctx.stroke();
    ctx.fillStyle = C.white; ctx.font = `700 22px ${FONT}`; ctx.fillText(c.title, x + 44, y); y += 26;
    ctx.fillStyle = C.muted; ctx.font = `15px ${FONT}`; ctx.fillText(`Level ${c.level} - ${cap(c.name)}`, x + 44, y); y += 40;
    label(ctx, "DISCOVERY", x, y); y += 26;
    ctx.fillStyle = C.white; ctx.font = `600 16px ${FONT}`; y = wrap(ctx, c.rule, x, y, w, 22) + 16;
    label(ctx, "WHAT HAPPENED", x, y); y += 25;
    ctx.fillStyle = C.text; ctx.font = `14px ${FONT}`;
    for (const l of c.lines) y = wrap(ctx, "• " + l, x, y, w, 20) + 5;
    y += 8;
    label(ctx, "RESULT", x, y); y += 23;
    ctx.fillStyle = C.accent; ctx.font = `600 15px ${FONT}`; wrap(ctx, c.score, x, y, w, 20);
    const [nx, ny, nw, nh] = BUTTONS.next, [ax, ay, aw, ah] = BUTTONS.again;
    rr(ctx, nx, ny, nw, nh, 14); ctx.fillStyle = C.accent; ctx.fill();
    rr(ctx, ax, ay, aw, ah, 14); ctx.lineWidth = 2; ctx.strokeStyle = C.accent; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = "#1f1405"; ctx.fillText(c.last ? "Start over" : "Next level →", nx + nw / 2, ny + nh / 2 + 1);
    ctx.fillStyle = C.text; ctx.fillText("↻ Play again", ax + aw / 2, ay + ah / 2 + 1);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = C.muted;
    ctx.fillText("Enter", nx + nw / 2, ny + nh + 16); ctx.fillText("R", ax + aw / 2, ay + ah + 16);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.restore();
  }
  function celebrate(canvas, c, t) {
    const b = Object.assign({}, c.board, { log: [], cloud_moves: [], won: true });
    const a = Math.max(0, Math.min(1, (t - 0.3) / 0.4));
    draw(canvas, b, 1, { panel: ctx => winPanel(ctx, c, a) });
    if (t < 1.2) {                                     // the spark flares
      const ctx = canvas.getContext("2d"), g = geometry(b, false), k = t / 1.2;
      circle(ctx, g.X(b.pos[0]) + g.tile / 2, g.Y(b.pos[1]) + g.tile / 2, g.tile * (0.5 + 1.2 * k));
      ctx.lineWidth = 5; ctx.strokeStyle = `rgba(255,179,71,${1 - k})`; ctx.stroke();
    }
  }

  window.SPRK_UI = { draw, celebrate, buttonAt, W, H, ANIM_MS: 550 };
  window.CUSTOM_UI = Object.assign(window.CUSTOM_UI || {}, { sprk: window.SPRK_UI });
})();
