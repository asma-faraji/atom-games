// High-resolution renderer for The Silent Orchestra (game id "orch"), in the Ink Wars style:
// header with progress, dark rounded stage on the left, side panel on the right
// (goal, target pattern, pieces and controls while playing; the explanation and a choice after a win).
"use strict";
(function () {
  const C = {
    page: "#000000", board: "#0b0b0c", tile: "#1c1d21",
    gold: "#f5c84c", goldDim: "#7a6526", bulbOff: "#2c2e36",
    inst: "#2f5fb8", instOn: "#7cc4ff", gate: "#3fb950", gateXor: "#e056c8",
    split: "#9aa0ae", damp: "#e5484d", crystal: "#a78bfa", crystalHi: "#e2d6ff", cond: "#f59e0b",
    beam: "#7ee8fa", white: "#ffffff", text: "#e9e9ee", muted: "#9a9ca5", accent: "#f5c84c",
  };
  const W = 1120, H = 796, TOP = 116, BOARD = 640, PAD = 40, SQ = 720, PX = 720, PW = 360;
  const FONT = "-apple-system, Segoe UI, Roboto, Helvetica, Arial";
  const NAMES = {
    lamp: "Lamp - gold ring: should be lit", vinst: "Vertical instrument", hinst: "Horizontal instrument",
    gate: "Combination gate", splitter: "Splitter", damper: "Dampener", crystal: "Delay crystal",
    conductor: "Rule conductor",
  };
  const ORDER = ["lamp", "vinst", "hinst", "gate", "splitter", "damper", "crystal", "conductor"];
  const DIR = { "^": [0, -1], "v": [0, 1], "<": [-1, 0], ">": [1, 0] };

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
  const cap = s => s.replace(/^./, c => c.toUpperCase());

  // ------------------------------------------------------------------ one piece, centred at (cx, cy)
  function piece(ctx, o, cx, cy, size, s) {
    const r = size / 2;
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (o.kind === "lamp") {
      if (o.on) {                                       // glow
        const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.05);
        g.addColorStop(0, "rgba(245,200,76,0.55)"); g.addColorStop(1, "rgba(245,200,76,0)");
        ctx.fillStyle = g; circle(ctx, cx, cy, r * 1.05); ctx.fill();
      }
      circle(ctx, cx, cy, r * 0.42); ctx.fillStyle = o.on ? C.gold : C.bulbOff; ctx.fill();
      if (o.on) { circle(ctx, cx - r * 0.13, cy - r * 0.13, r * 0.12); ctx.fillStyle = "#fff3c4"; ctx.fill(); }
      circle(ctx, cx, cy, r * 0.62); ctx.lineWidth = Math.max(2, r * 0.09);   // the target ring
      if (o.target) { ctx.setLineDash([]); ctx.strokeStyle = C.gold; }
      else { ctx.setLineDash([r * 0.12, r * 0.14]); ctx.strokeStyle = "#5a5d66"; }
      ctx.stroke(); ctx.setLineDash([]);
    } else if (o.kind === "vinst" || o.kind === "hinst") {
      const v = o.kind === "vinst", L = r * 0.78, Wd = r * 0.3;
      if (o.on) { ctx.shadowColor = C.instOn; ctx.shadowBlur = r * 0.5; }
      rr(ctx, cx - (v ? Wd : L), cy - (v ? L : Wd), (v ? Wd : L) * 2, (v ? L : Wd) * 2, Wd);
      ctx.fillStyle = o.on ? C.instOn : C.inst; ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = o.on ? "#0b2a4a" : "#a9c7ff";          // little arrows: where its signals go
      const a = r * 0.16;
      for (const sgn of [-1, 1]) {
        const tx = v ? cx : cx + sgn * L * 0.62, ty = v ? cy + sgn * L * 0.62 : cy;
        ctx.beginPath();
        if (v) { ctx.moveTo(tx, ty + sgn * a); ctx.lineTo(tx - a, ty - sgn * a * 0.4); ctx.lineTo(tx + a, ty - sgn * a * 0.4); }
        else { ctx.moveTo(tx + sgn * a, ty); ctx.lineTo(tx - sgn * a * 0.4, ty - a); ctx.lineTo(tx - sgn * a * 0.4, ty + a); }
        ctx.closePath(); ctx.fill();
      }
    } else if (o.kind === "gate") {
      const a = r * 0.66, col = s.mode === "XOR" ? C.gateXor : C.gate;
      rr(ctx, cx - a, cy - a, 2 * a, 2 * a, a * 0.28); ctx.fillStyle = col; ctx.fill();
      if (o.out) { ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = C.white; ctx.stroke(); }
      circle(ctx, cx, cy, r * 0.16); ctx.fillStyle = o.out ? C.white : "#0b0b0c"; ctx.fill();   // lit when it is on
      const [dx, dy] = DIR[o.dir] || [0, -1], b = r * 0.2;  // output arrow
      const tx = cx + dx * (a + r * 0.16), ty = cy + dy * (a + r * 0.16);
      ctx.beginPath(); ctx.moveTo(tx + dx * b, ty + dy * b);
      ctx.lineTo(tx - dy * b - dx * b * 0.3, ty + dx * b - dy * b * 0.3);
      ctx.lineTo(tx + dy * b - dx * b * 0.3, ty - dx * b - dy * b * 0.3); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    } else if (o.kind === "splitter") {
      const a = r * 0.6;
      ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a, cy); ctx.lineTo(cx, cy + a); ctx.lineTo(cx - a, cy); ctx.closePath();
      ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = C.split; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - a * 0.5, cy - a * 0.5); ctx.lineTo(cx + a * 0.5, cy + a * 0.5);
      ctx.moveTo(cx + a * 0.5, cy - a * 0.5); ctx.lineTo(cx - a * 0.5, cy + a * 0.5); ctx.stroke();
    } else if (o.kind === "damper") {
      const a = r * 0.62;
      if (o.open) {
        ctx.lineWidth = Math.max(3, r * 0.14); ctx.strokeStyle = C.damp;
        ctx.beginPath(); ctx.moveTo(cx - a, cy - a); ctx.lineTo(cx + a, cy - a);
        ctx.moveTo(cx - a, cy + a); ctx.lineTo(cx + a, cy + a); ctx.stroke();
      } else {
        rr(ctx, cx - a, cy - a, 2 * a, 2 * a, a * 0.2); ctx.fillStyle = C.damp; ctx.fill();
        ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = "#7a1d20";
        ctx.beginPath();
        for (const k of [-0.4, 0, 0.4]) { ctx.moveTo(cx - a * 0.7, cy + k * a); ctx.lineTo(cx + a * 0.7, cy + k * a); }
        ctx.stroke();
      }
    } else if (o.kind === "crystal") {
      const a = r * 0.66, full = o.held && o.held.length;
      if (full) { ctx.shadowColor = C.crystal; ctx.shadowBlur = r * 0.7; }
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI / 6 + i * Math.PI / 3;
        ctx[i ? "lineTo" : "moveTo"](cx + a * Math.cos(ang), cy + a * Math.sin(ang));
      }
      ctx.closePath(); ctx.fillStyle = full ? C.crystalHi : C.crystal; ctx.fill(); ctx.shadowBlur = 0;
      if (full) {                                       // countdown: turns until the echo leaves
        const n = Math.min(...o.held);
        for (let i = 0; i < n; i++) { circle(ctx, cx - (n - 1) * r * 0.14 + i * r * 0.28, cy, r * 0.1); ctx.fillStyle = "#4c1d95"; ctx.fill(); }
      }
    } else if (o.kind === "conductor") {
      circle(ctx, cx, cy, r * 0.62); ctx.fillStyle = C.cond; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = "#3b2203";
      ctx.beginPath(); ctx.moveTo(cx - r * 0.3, cy + r * 0.3); ctx.lineTo(cx + r * 0.32, cy - r * 0.32); ctx.stroke();
      circle(ctx, cx + r * 0.32, cy - r * 0.32, r * 0.09); ctx.fillStyle = "#3b2203"; ctx.fill();
    }
  }

  function geometry(s, compact) {
    const top = compact ? 0 : TOP, size = compact ? SQ : BOARD, ox = compact ? 0 : (SQ - BOARD) / 2;
    const pitch = (size - 2 * PAD) / s.n, tile = pitch * 0.91;
    const gx = ox + PAD, gy = top + PAD;
    return { top, size, ox, pitch, tile, gx, gy,
             X: x => gx + x * pitch + (pitch - tile) / 2, Y: y => gy + y * pitch + (pitch - tile) / 2 };
  }

  // draw(canvas, state, t, opts) - t in [0,1]: age of this turn's signals (0 = just sent)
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
    for (let y = 0; y < s.n; y++) for (let x = 0; x < s.n; x++) {
      rr(ctx, X(x), Y(y), tile, tile, rad); ctx.fillStyle = C.tile; ctx.fill();
    }
    // this turn's signals: light travelling along the cells it crossed
    if (t < 1 && s.beams && s.beams.length) {
      const a = 1 - t;
      ctx.lineWidth = Math.max(3, tile * 0.07); ctx.setLineDash([tile * 0.18, tile * 0.12]);
      ctx.strokeStyle = `rgba(126,232,250,${0.9 * a})`; ctx.shadowColor = C.beam; ctx.shadowBlur = 10 * a;
      for (const b of s.beams) {
        if (b.cells.length < 2) continue;
        ctx.beginPath();
        b.cells.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](X(x) + tile / 2, Y(y) + tile / 2));
        ctx.stroke();
      }
      ctx.setLineDash([]); ctx.shadowBlur = 0;
    }
    for (const o of s.objs) piece(ctx, o, X(o.x) + tile / 2, Y(o.y) + tile / 2, tile, s);
    // a lamp hit by two signals at once: "x2" - it flipped twice
    for (const o of s.objs) if (o.kind === "lamp" && o.hits >= 2 && t < 1) {
      const cx = X(o.x) + tile * 0.82, cy = Y(o.y) + tile * 0.2;
      ctx.globalAlpha = Math.min(1, 1.6 * (1 - t));
      circle(ctx, cx, cy, tile * 0.17); ctx.fillStyle = C.beam; ctx.fill();
      ctx.fillStyle = "#06303a"; ctx.font = `700 ${Math.round(tile * 0.19)}px ${FONT}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(`×${o.hits}`, cx, cy + 1);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.globalAlpha = 1;
    }
    // you, the conductor: a white figure holding a baton
    const [px, py] = s.player, pcx = X(px) + tile / 2, pcy = Y(py) + tile / 2;
    circle(ctx, pcx, pcy, tile * 0.25); ctx.fillStyle = C.white; ctx.fill();
    ctx.lineWidth = Math.max(2, tile * 0.05); ctx.strokeStyle = "#0b0b0c"; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(pcx - tile * 0.1, pcy + tile * 0.1); ctx.lineTo(pcx + tile * 0.13, pcy - tile * 0.13); ctx.stroke();
    circle(ctx, pcx - tile * 0.1, pcy + tile * 0.1, tile * 0.04); ctx.fillStyle = "#0b0b0c"; ctx.fill();
    if (!compact) { if (opts.panel) opts.panel(ctx); else rulesPanel(ctx, s); }
  }

  function header(ctx, s) {
    ctx.fillStyle = C.text; ctx.font = `600 26px ${FONT}`;
    ctx.fillText(`Level ${s.level} — ${cap(s.name)}`, 40, 42);
    const bx = 40, by = 60, bw = 470, bh = 14;
    rr(ctx, bx, by, bw, bh, 7); ctx.fillStyle = C.tile; ctx.fill();
    rr(ctx, bx, by, Math.max(14, bw * s.matching / s.lamps), bh, 7); ctx.fillStyle = C.gold; ctx.fill();
    ctx.fillStyle = C.text; ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`${s.matching} / ${s.lamps}`, bx + bw + 14, by + 13);
    let msg, col = C.muted;
    const left = s.lamps - s.matching;
    if (s.won) { msg = s.sustain ? `Held for ${s.sustain} turns - pattern complete!` : "Pattern complete!"; col = C.gold; }
    else if (!left && s.sustain) { const k = s.sustain - s.streak; msg = `All lamps match - hold it ${k} more turn${k === 1 ? "" : "s"}!`; col = C.gold; }
    else msg = `${s.matching} of ${s.lamps} lamps match the pattern - ${left} to go`;
    ctx.fillStyle = col; ctx.font = `16px ${FONT}`; ctx.fillText(msg, bx, by + 34);
    if (s.sustain) for (let i = 0; i < s.sustain; i++) {
      circle(ctx, 640 + i * 20, 34, 6); ctx.fillStyle = i < s.streak ? C.gold : C.tile; ctx.fill();
    }

  }

  function panelBox(ctx, border) {
    rr(ctx, PX, TOP, PW, BOARD, 28); ctx.fillStyle = border ? "#1d1808" : "#0f0f12"; ctx.fill();
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = C.gold; ctx.stroke(); }
  }
  function label(ctx, text, x, y) { ctx.fillStyle = C.accent; ctx.font = `700 13px ${FONT}`; ctx.fillText(text, x, y); }

  // the target pattern as a little map: gold = should be lit
  function targetMap(ctx, s, x, y, size) {
    const p = size / s.n;
    rr(ctx, x - 6, y - 6, size + 12, size + 12, 10); ctx.fillStyle = "#08080a"; ctx.fill();
    for (const o of s.objs) {
      const cx = x + o.x * p + p / 2, cy = y + o.y * p + p / 2;
      if (o.kind === "lamp") {
        circle(ctx, cx, cy, p * 0.36); ctx.fillStyle = o.target ? C.gold : C.bulbOff; ctx.fill();
        if (o.on === o.target) { circle(ctx, cx, cy, p * 0.46); ctx.lineWidth = 1.5; ctx.strokeStyle = "#4fcc30"; ctx.stroke(); }
      } else { rr(ctx, cx - p * 0.2, cy - p * 0.2, p * 0.4, p * 0.4, 2); ctx.fillStyle = "#2a2c33"; ctx.fill(); }
    }
  }

  function rulesPanel(ctx, s) {
    panelBox(ctx, false);
    const x = PX + 28, w = PW - 56; let y = TOP + 40;
    label(ctx, "GOAL", x, y); y += 26;
    ctx.fillStyle = C.white; ctx.font = `600 17px ${FONT}`;
    y = wrap(ctx, `Make the lamps match this pattern${s.sustain ? ` and hold it for ${s.sustain} turns` : ""}.`, x, y, w, 23) + 8;
    const size = Math.min(132, 14 * s.n + 20);
    targetMap(ctx, s, x + 6, y, size);
    ctx.fillStyle = C.muted; ctx.font = `13px ${FONT}`;
    wrap(ctx, "Gold = lit. Green ring = already right.", x + size + 26, y + 14, w - size - 30, 18);
    y += size + 34;
    label(ctx, "ON THIS STAGE", x, y); y += 24;
    const kinds = ORDER.filter(k => s.objs.some(o => o.kind === k));
    ctx.font = `15px ${FONT}`; ctx.textBaseline = "middle";
    for (const k of kinds) {
      const demo = { kind: k, on: false, target: true, dir: ">", open: true, held: [] };
      piece(ctx, demo, x + 12, y - 5, 28, s);
      ctx.font = `15px ${FONT}`; ctx.textBaseline = "middle";
      ctx.fillStyle = C.text; ctx.fillText(NAMES[k], x + 36, y - 4); y += 29;
    }
    ctx.textBaseline = "alphabetic"; y += 6;
    label(ctx, "CONTROLS", x, y); y += 24;
    ctx.font = `15px ${FONT}`;
    for (const [k, v] of [["Arrows", "move"], ["Walk into a piece", "play / use it"], ["X", "wait a turn"], ["R", "restart"]]) {
      if (y > TOP + BOARD - 16) break;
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

  // the finished pattern stays in view: every lamp that should be lit pulses once
  function celebrate(canvas, c, t) {
    const b = Object.assign({}, c.board, { beams: [], won: true });
    const a = Math.max(0, Math.min(1, (t - 0.3) / 0.4));
    draw(canvas, b, 1, { panel: ctx => winPanel(ctx, c, a) });
    if (t < 1.2) {
      const ctx = canvas.getContext("2d"), g = geometry(b, false), k = t / 1.2;
      for (const o of b.objs) if (o.kind === "lamp" && o.on) {
        circle(ctx, g.X(o.x) + g.tile / 2, g.Y(o.y) + g.tile / 2, g.tile * (0.4 + 0.4 * k));
        ctx.lineWidth = 4; ctx.strokeStyle = `rgba(245,200,76,${1 - k})`; ctx.stroke();
      }
    }
  }

  window.ORCH_UI = { draw, celebrate, buttonAt, W, H, ANIM_MS: 700 };
  window.CUSTOM_UI = Object.assign(window.CUSTOM_UI || {}, { orch: window.ORCH_UI });
})();
