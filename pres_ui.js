// High-resolution renderer for Preservation (game id "pres"), in the same style as Ink Wars:
// header with progress, dark rounded board on the left, side panel on the right
// (goal, pieces and controls while playing; the explanation and a choice after a win).
"use strict";
(function () {
  const C = {
    page: "#000000", board: "#0b0b0c", empty: "#1c1d21", emptyHi: "#2a2c33",
    blue: "#3b82f6", blueLight: "#93c5fd", red: "#e5484d", redLight: "#ff9b9e",
    grey: "#9aa0ae", greyLight: "#c9cdd6", orange: "#c97a30", orangeDark: "#5a3412",
    purple: "#8b5cf6", yellow: "#e8c547", green: "#3fb950",
    white: "#ffffff", text: "#e9e9ee", muted: "#9a9ca5", accent: "#60a5fa", warn: "#ff6b6f",
  };
  const W = 1120, H = 796, TOP = 116, BOARD = 640, PAD = 40, SQ = 720;
  const PX = 720, PW = 360;
  const FONT = "-apple-system, Segoe UI, Roboto, Helvetica, Arial";
  const NAMES = {
    blue: "Blue circle - protect these", rc: "Red circle", rt: "Red triangle",
    bar: "Grey square - yours", tbar: "Orange square - yours", dia: "Purple diamond - yours",
    rein: "Yellow cross - yours", mod: "Green piece - click to use",
  };
  const HOLD = { bar: "a grey square", tbar: "an orange square", dia: "a purple diamond", rein: "a yellow cross" };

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
    for (const w of text.split(" ")) {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > maxW && line) { n++; line = w; } else line = t;
    }
    return n;
  }
  const ease = t => 1 - Math.pow(1 - t, 3);

  // ------------------------------------------------------------------ pieces
  function piece(ctx, p, cx, cy, size, s) {
    const r = size / 2;
    ctx.lineJoin = "round";
    if (p.kind === "blue") {
      circle(ctx, cx, cy, r * 0.66); ctx.fillStyle = C.blue; ctx.fill();
      circle(ctx, cx - r * 0.22, cy - r * 0.22, r * 0.16); ctx.fillStyle = C.blueLight; ctx.fill();
    } else if (p.kind === "rc") {
      const hunting = s.hunting && !s.suppress, calmed = s.hunting && s.suppress;
      if (hunting || calmed) {
        circle(ctx, cx, cy, r * 0.84); ctx.lineWidth = r * 0.12;
        ctx.setLineDash(calmed ? [r * 0.2, r * 0.18] : []);
        ctx.strokeStyle = calmed ? C.green : C.redLight; ctx.stroke(); ctx.setLineDash([]);
      }
      circle(ctx, cx, cy, r * 0.62); ctx.fillStyle = C.red; ctx.fill();
      circle(ctx, cx - r * 0.2, cy - r * 0.2, r * 0.14); ctx.fillStyle = hunting ? C.white : C.redLight; ctx.fill();
    } else if (p.kind === "rt") {
      const d = p.dir || 1, h = r * 0.62;               // points the way it is moving
      ctx.beginPath(); ctx.moveTo(cx, cy + d * h); ctx.lineTo(cx + h, cy - d * h * 0.8); ctx.lineTo(cx - h, cy - d * h * 0.8);
      ctx.closePath(); ctx.fillStyle = C.red; ctx.fill();
    } else if (p.kind === "bar" || p.kind === "tbar") {
      const a = r * 0.68;
      rr(ctx, cx - a, cy - a, 2 * a, 2 * a, a * 0.22);
      ctx.fillStyle = p.kind === "bar" ? C.grey : C.orange; ctx.fill();
      if (p.kind === "bar") { rr(ctx, cx - a, cy - a, 2 * a, a * 0.35, a * 0.18); ctx.fillStyle = C.greyLight; ctx.fill(); }
      if (p.kind === "tbar" && p.dur < 2) {             // cracked: one more hit breaks it
        ctx.beginPath(); ctx.moveTo(cx - a * 0.6, cy - a * 0.7); ctx.lineTo(cx - a * 0.1, cy - a * 0.1);
        ctx.lineTo(cx - a * 0.3, cy + a * 0.25); ctx.lineTo(cx + a * 0.4, cy + a * 0.75);
        ctx.moveTo(cx - a * 0.1, cy - a * 0.1); ctx.lineTo(cx + a * 0.55, cy - a * 0.3);
        ctx.lineWidth = Math.max(2, a * 0.1); ctx.strokeStyle = C.orangeDark; ctx.stroke();
      }
    } else if (p.kind === "dia") {
      const a = r * 0.74;
      ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a, cy); ctx.lineTo(cx, cy + a); ctx.lineTo(cx - a, cy); ctx.closePath();
      ctx.fillStyle = C.purple; ctx.fill();
    } else if (p.kind === "rein") {
      const a = r * 0.66, b = r * 0.22;
      rr(ctx, cx - b, cy - a, 2 * b, 2 * a, b * 0.6); ctx.fillStyle = C.yellow; ctx.fill();
      rr(ctx, cx - a, cy - b, 2 * a, 2 * b, b * 0.6); ctx.fill();
    } else if (p.kind === "mod") {
      const a = r * 0.64;
      ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a, cy - a * 0.15); ctx.lineTo(cx + a * 0.7, cy + a);
      ctx.lineTo(cx - a * 0.7, cy + a); ctx.lineTo(cx - a, cy - a * 0.15); ctx.closePath();
      ctx.fillStyle = C.green; ctx.fill();
    }
  }

  function geometry(s, compact) {
    const top = compact ? 0 : TOP, size = compact ? SQ : BOARD, ox = compact ? 0 : (SQ - BOARD) / 2;
    const pitch = (size - 2 * PAD) / Math.max(s.w, s.h), tile = pitch * 0.91;
    const gx = ox + (size - pitch * s.w) / 2, gy = top + (size - pitch * s.h) / 2;
    return { top, size, ox, pitch, tile, gx, gy,
             X: x => gx + x * pitch + (pitch - tile) / 2, Y: y => gy + y * pitch + (pitch - tile) / 2 };
  }

  // draw(canvas, state, t, opts) - t in [0,1]: how far this turn's moves have played (0 = just moved)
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
    const occ = new Set(s.pieces.map(p => p.x + "," + p.y));
    const fog = new Set((s.fog || []).map(([x, y]) => x + "," + y));
    const holding = s.holding;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const hover = opts.hover && opts.hover[0] === x && opts.hover[1] === y;
      const dark = fog.has(x + "," + y);
      rr(ctx, X(x), Y(y), tile, tile, rad);
      ctx.fillStyle = dark ? (hover ? "#15161a" : "#060607") : hover ? C.emptyHi : C.empty; ctx.fill();
      if (dark) {                                        // fog: you cannot see this tile
        ctx.save(); rr(ctx, X(x), Y(y), tile, tile, rad); ctx.clip();
        ctx.strokeStyle = "#16171b"; ctx.lineWidth = 2; ctx.beginPath();
        for (let k = -tile; k < tile; k += tile / 4) { ctx.moveTo(X(x) + k, Y(y) + tile); ctx.lineTo(X(x) + k + tile, Y(y)); }
        ctx.stroke(); ctx.restore();
      }
      if (holding && !occ.has(x + "," + y)) {           // where the held piece can go
        circle(ctx, X(x) + tile / 2, Y(y) + tile / 2, tile * 0.06); ctx.fillStyle = dark ? "#2c2e34" : "#4a4d55"; ctx.fill();
      }
    }
    // a blue circle caught this turn: a fading ring where it was
    for (const [x, y] of s.lost_now || []) {
      const a = 1 - t;
      circle(ctx, X(x) + tile / 2, Y(y) + tile / 2, tile * (0.33 + 0.25 * t));
      ctx.lineWidth = 4; ctx.strokeStyle = `rgba(59,130,246,${0.9 * a})`; ctx.stroke();
    }
    const e = ease(t);
    for (const p of s.pieces) {
      const fx = p.fx + (p.x - p.fx) * e, fy = p.fy + (p.y - p.fy) * e;
      const cx = X(fx) + tile / 2, cy = Y(fy) + tile / 2;
      if ((p.fx !== p.x || p.fy !== p.y) && t < 1) {     // a trail showing where it came from
        ctx.setLineDash([6, 7]); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(229,72,77,${0.7 * (1 - t)})`;
        ctx.beginPath(); ctx.moveTo(X(p.fx) + tile / 2, Y(p.fy) + tile / 2); ctx.lineTo(cx, cy); ctx.stroke(); ctx.setLineDash([]);
      }
      if (holding === "rein" && p.kind === "tbar") {     // a cross can repair this
        rr(ctx, X(p.x) - 3, Y(p.y) - 3, tile + 6, tile + 6, rad + 3); ctx.lineWidth = 3; ctx.strokeStyle = C.yellow; ctx.stroke();
      }
      if (p.held) {
        rr(ctx, X(p.x) - 4, Y(p.y) - 4, tile + 8, tile + 8, rad + 4); ctx.lineWidth = 4; ctx.strokeStyle = C.white; ctx.stroke();
      }
      piece(ctx, p, cx, cy, tile, s);
    }
    if (!compact) {
      if (opts.panel) opts.panel(ctx); else rulesPanel(ctx, s);
    }
  }

  function header(ctx, s) {
    ctx.fillStyle = C.text; ctx.font = `600 26px ${FONT}`;
    ctx.fillText(`Level ${s.level} — ${s.name.replace(/^./, c => c.toUpperCase())}`, 40, 42);
    const bx = 40, by = 60, bw = 470, bh = 14;
    rr(ctx, bx, by, bw, bh, 7); ctx.fillStyle = C.empty; ctx.fill();
    rr(ctx, bx, by, Math.max(14, bw * Math.min(1, s.turn / s.turns)), bh, 7); ctx.fillStyle = C.blue; ctx.fill();
    ctx.fillStyle = C.text; ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`Turn ${s.turn} / ${s.turns}`, bx + bw + 14, by + 13);
    let msg, col = C.muted;
    const left = s.turns - s.turn;
    if (s.won) { msg = `${s.turns} turns survived - circles preserved!`; col = C.accent; }
    else if (s.notice) { msg = "Too many circles were caught - the level restarted. Try again!"; col = C.warn; }
    else msg = `${s.alive} of ${s.original} blue circles safe - keep at least ${s.keep} for ${left} more turn${left === 1 ? "" : "s"}`;
    ctx.fillStyle = col; ctx.font = `16px ${FONT}`; ctx.fillText(msg, bx, by + 34);
    // blue circles left, with a mark at the number you must keep
    ctx.fillStyle = C.muted; ctx.font = `700 13px ${FONT}`; ctx.fillText("BLUE CIRCLES", PX, 40);
    const step = Math.min(26, (PW - 10) / s.original);
    for (let i = 0; i < s.original; i++) {
      const cx = PX + 9 + i * step;
      circle(ctx, cx, 62, 8); ctx.fillStyle = i < s.alive ? C.blue : C.empty; ctx.fill();
      if (i === s.keep - 1) { ctx.fillStyle = C.white; ctx.fillRect(cx - 8, 77, 16, 3); }
    }
    if (s.switch) {
      const hunting = s.hunting && !s.suppress;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillStyle = hunting ? C.warn : s.hunting ? C.green : C.muted;
      ctx.fillText(hunting ? "Red circles: hunting!" : s.hunting ? `Red circles: calmed (${s.suppress} turns)` : "Red circles: wandering",
                   PX, 100);
    }
  }

  function panelBox(ctx, border) {
    rr(ctx, PX, TOP, PW, BOARD, 28); ctx.fillStyle = border ? "#0f1a2e" : "#0f0f12"; ctx.fill();
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = C.blue; ctx.stroke(); }
  }
  function label(ctx, text, x, y) { ctx.fillStyle = C.accent; ctx.font = `700 13px ${FONT}`; ctx.fillText(text, x, y); }

  function rulesPanel(ctx, s) {
    panelBox(ctx, false);
    const x = PX + 28, w = PW - 56; let y = TOP + 40;
    if (s.notice) {                                     // why the last attempt failed
      ctx.font = `15px ${FONT}`;
      const lines = countLines(ctx, s.notice.text, w - 8);
      rr(ctx, x - 12, y - 26, w + 24, 46 + lines * 21, 12); ctx.fillStyle = "#2a1113"; ctx.fill();
      ctx.fillStyle = C.warn; ctx.font = `700 13px ${FONT}`; ctx.fillText("TRY AGAIN", x, y); y += 24;
      ctx.fillStyle = C.text; ctx.font = `15px ${FONT}`; y = wrap(ctx, s.notice.text, x, y, w - 8, 21) + 34;
    }
    label(ctx, "GOAL", x, y); y += 28;
    ctx.fillStyle = C.white; ctx.font = `600 18px ${FONT}`;
    y = wrap(ctx, `Keep at least ${s.keep} of the ${s.original} blue circles safe for ${s.turns} turns.`, x, y, w, 25) + 16;
    if (s.fog_on) {
      ctx.fillStyle = C.muted; ctx.font = `14px ${FONT}`;
      y = wrap(ctx, "You only see 2 tiles around your circles and pieces. Red pieces in the dark are hidden.", x, y - 6, w, 19) + 12;
    }
    label(ctx, "ON THIS BOARD", x, y); y += 26;
    const kinds = []; for (const k of ["blue", "rc", "rt", "bar", "tbar", "dia", "rein", "mod"])
      if (s.pieces.some(p => p.kind === k)) kinds.push(k);
    ctx.font = `16px ${FONT}`; ctx.textBaseline = "middle";
    for (const k of kinds) {
      piece(ctx, { kind: k, dir: -1, dur: 2 }, x + 11, y - 5, 26, { hunting: false });
      ctx.fillStyle = C.text; ctx.fillText(NAMES[k], x + 34, y - 4); y += 30;
    }
    ctx.textBaseline = "alphabetic"; y += 8;
    if (s.holding) {                                    // what you can do with the piece in hand
      ctx.font = `15px ${FONT}`;
      const tip = s.holding === "rein"
        ? "Holding a yellow cross: click an orange square to repair it, or an empty tile to move it."
        : `Holding ${HOLD[s.holding]}: click an empty tile to put it there (this is your move). Click it again to put it back.`;
      rr(ctx, x - 10, y - 6, w + 20, 76, 12); ctx.fillStyle = "#1d2433"; ctx.fill();
      ctx.fillStyle = C.text; wrap(ctx, tip, x, y + 16, w - 4, 20);
      y += 86;
    }
    label(ctx, "CONTROLS", x, y); y += 26;
    ctx.font = `15px ${FONT}`;
    const rows = [["Click your piece", "pick it up (free)"], ["Click an empty tile", "move it there"],
                  ["Space", "skip your turn"], ["R", "restart"]];
    for (const [k, v] of rows) {
      ctx.fillStyle = C.text; ctx.fillText(k, x, y);
      ctx.fillStyle = C.muted; ctx.fillText(v, x + ctx.measureText(k + "  ").width, y); y += 23;
    }
    ctx.fillStyle = C.muted; ctx.font = `14px ${FONT}`;
    wrap(ctx, "After each move or skip, every red piece moves once.", x, TOP + BOARD - 26, w, 18);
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
  // board cell under the pointer -> [x, y] cell, or null
  function cellAt(canvas, clientX, clientY, s) {
    if (!s || canvas.width !== W) return null;
    const r = canvas.getBoundingClientRect();
    const px = (clientX - r.left) * canvas.width / r.width, py = (clientY - r.top) * canvas.height / r.height;
    const g = geometry(s, false);
    const x = Math.floor((px - g.gx) / g.pitch), y = Math.floor((py - g.gy) / g.pitch);
    return x >= 0 && x < s.w && y >= 0 && y < s.h ? [x, y] : null;
  }
  // the game's own click coordinates (64x64 frame) for a board cell
  const clickPoint = ([x, y]) => [2 + 5 * (x + 1) + 2, 5 * (y + 1) + 2];

  function winPanel(ctx, c, a) {
    panelBox(ctx, true);
    ctx.save(); ctx.globalAlpha = a;
    const x = PX + 28, w = PW - 56; let y = TOP + 60;
    circle(ctx, x + 16, y - 10, 16); ctx.fillStyle = C.blue; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.white; ctx.stroke();
    ctx.fillStyle = C.white; ctx.font = `700 24px ${FONT}`; ctx.fillText(c.title, x + 44, y); y += 26;
    ctx.fillStyle = C.muted; ctx.font = `15px ${FONT}`;
    ctx.fillText(`Level ${c.level} - ${c.name.replace(/^./, ch => ch.toUpperCase())}`, x + 44, y); y += 42;
    label(ctx, "DISCOVERY", x, y); y += 27;
    ctx.fillStyle = C.white; ctx.font = `600 17px ${FONT}`; y = wrap(ctx, c.rule, x, y, w, 23) + 18;
    label(ctx, "WHAT HAPPENED", x, y); y += 26;
    ctx.fillStyle = C.text; ctx.font = `15px ${FONT}`;
    for (const l of c.lines) y = wrap(ctx, "• " + l, x, y, w, 21) + 6;
    y += 10;
    label(ctx, "RESULT", x, y); y += 24;
    ctx.fillStyle = C.accent; ctx.font = `600 15px ${FONT}`; wrap(ctx, c.score, x, y, w, 21);
    const [nx, ny, nw, nh] = BUTTONS.next, [ax, ay, aw, ah] = BUTTONS.again;
    rr(ctx, nx, ny, nw, nh, 14); ctx.fillStyle = C.blue; ctx.fill();
    rr(ctx, ax, ay, aw, ah, 14); ctx.lineWidth = 2; ctx.strokeStyle = C.accent; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = C.white; ctx.fillText(c.last ? "Start over" : "Next level →", nx + nw / 2, ny + nh / 2 + 1);
    ctx.fillStyle = C.text; ctx.fillText("↻ Play again", ax + aw / 2, ay + ah / 2 + 1);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = C.muted;
    ctx.fillText("Enter", nx + nw / 2, ny + nh + 16); ctx.fillText("R", ax + aw / 2, ay + ah + 16);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.restore();
  }

  // the won board stays in view on the left: its blue circles pulse once; the explanation fills the panel
  function celebrate(canvas, c, t) {
    const b = Object.assign({}, c.board, { holding: null, lost_now: [], won: true,
      pieces: c.board.pieces.map(p => Object.assign({}, p, { fx: p.x, fy: p.y, held: false })) });
    const a = Math.max(0, Math.min(1, (t - 0.3) / 0.4));
    draw(canvas, b, 1, { panel: ctx => winPanel(ctx, c, a) });
    if (t < 1.2) {                                      // a ring of light around every saved circle
      const ctx = canvas.getContext("2d"), g = geometry(b, false), k = t / 1.2;
      for (const p of b.pieces) if (p.kind === "blue") {
        circle(ctx, g.X(p.x) + g.tile / 2, g.Y(p.y) + g.tile / 2, g.tile * (0.35 + 0.35 * k));
        ctx.lineWidth = 4; ctx.strokeStyle = `rgba(147,197,253,${1 - k})`; ctx.stroke();
      }
    }
  }

  window.PRES_UI = { draw, celebrate, buttonAt, cellAt, clickPoint, W, H, ANIM_MS: 420 };
  window.CUSTOM_UI = Object.assign(window.CUSTOM_UI || {}, { pres: window.PRES_UI });
})();
