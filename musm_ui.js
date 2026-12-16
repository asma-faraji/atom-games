// High-resolution renderer for The Museum of Strange Matter (game id "musm"), in the design doc's
// palette and the Ink Wars layout: header, chamber on the left, side panel on the right with the
// Discovery Station's task, what you carry, the objects (neutral letters only) and the controls.
// Nothing here explains what an object does.
"use strict";
(function () {
  const C = {
    page: "#0b0f19", board: "#101522", cell: "#1C2639", wall: "#0d1220", text: "#F1F5F9", muted: "#94A3B8",
    prism: "#22d3ee", mould: "#f5c542", shell: "#34d399", echo: "#ec4899", rewriter: "#a78bfa",
    station: "#94a3b8", plinth: "#26324a", light: "#e2e8f0", dark: "#020617", darkEdge: "#cbd5e1",
    good: "#34d399", bad: "#f87171", accent: "#f1f5f9",
  };
  const W = 1120, H = 796, TOP = 116, BOARD = 640, PAD = 40, SQ = 720, PX = 720, PW = 360;
  const FONT = "-apple-system, Segoe UI, Roboto, Helvetica, Arial";
  const OBJ = [["prism", "A"], ["mould", "B"], ["rack", "C"], ["echo", "D"], ["rewriter", "E"]];

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(ctx, cx, cy, r) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); }
  function diamond(ctx, cx, cy, a) { ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + a, cy); ctx.lineTo(cx, cy + a); ctx.lineTo(cx - a, cy); ctx.closePath(); }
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

  // ------------------------------------------------------------------ a specimen: shape + shade (+ shell ring)
  function specimen(ctx, cx, cy, r, sp, glow) {
    const a = r * 0.46;
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = r * 0.9; }
    if (sp.shape === "S") rr(ctx, cx - a, cy - a, 2 * a, 2 * a, a * 0.16); else circle(ctx, cx, cy, a * 1.08);
    ctx.fillStyle = sp.shade === "L" ? C.light : C.dark; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(2, r * (sp.shade === "L" ? 0.06 : 0.1)); ctx.strokeStyle = sp.shade === "L" ? "#ffffff" : C.darkEdge; ctx.stroke();
    if (sp.shell) {
      circle(ctx, cx, cy, r * 0.74); ctx.lineWidth = Math.max(2.5, r * 0.1); ctx.strokeStyle = C.shell; ctx.stroke();
    }
  }
  // ------------------------------------------------------------------ the objects (no labels, no hints)
  function plate(ctx, kind, cx, cy, r, extra) {
    ctx.lineJoin = "round";
    if (kind === "prism") {
      ctx.shadowColor = C.prism; ctx.shadowBlur = r * 0.4;
      diamond(ctx, cx, cy, r * 0.72); ctx.fillStyle = "rgba(34,211,238,0.22)"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = C.prism; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.72, cy); ctx.lineTo(cx + r * 0.72, cy); ctx.moveTo(cx, cy - r * 0.72); ctx.lineTo(cx, cy + r * 0.72);
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(34,211,238,0.5)"; ctx.stroke();
    } else if (kind === "mould") {
      rr(ctx, cx - r * 0.7, cy - r * 0.7, r * 1.4, r * 1.4, r * 0.14); ctx.fillStyle = C.mould; ctx.fill();
      circle(ctx, cx, cy, r * 0.46); ctx.fillStyle = "#3b2f0c"; ctx.fill();
    } else if (kind === "rack") {
      circle(ctx, cx, cy, r * 0.72); ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = "rgba(52,211,153,0.45)"; ctx.stroke();
      if (extra) { circle(ctx, cx, cy, r * 0.56); ctx.lineWidth = Math.max(3, r * 0.12); ctx.strokeStyle = C.shell; ctx.stroke(); }
    } else if (kind === "echo") {
      diamond(ctx, cx, cy, r * 0.72); ctx.fillStyle = "rgba(236,72,153,0.25)"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = C.echo; ctx.stroke();
      diamond(ctx, cx, cy, r * 0.42); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(236,72,153,0.6)"; ctx.stroke();
    } else if (kind === "rewriter") {
      ctx.shadowColor = C.rewriter; ctx.shadowBlur = r * 0.4;
      circle(ctx, cx, cy, r * 0.66); ctx.fillStyle = "#2e2257"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08); ctx.strokeStyle = C.rewriter; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(3, r * 0.12); ctx.beginPath();                 // its state: a bar, turned 90 degrees
      if (extra === "B") { ctx.moveTo(cx, cy - r * 0.38); ctx.lineTo(cx, cy + r * 0.38); } else { ctx.moveTo(cx - r * 0.38, cy); ctx.lineTo(cx + r * 0.38, cy); }
      ctx.stroke();
    } else if (kind === "station") {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); }
      ctx.closePath(); ctx.fillStyle = "#1f2a40"; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = extra || C.station; ctx.stroke();
      rr(ctx, cx - r * 0.34, cy - r * 0.42, r * 0.68, r * 0.22, r * 0.05); ctx.fillStyle = extra || C.station; ctx.fill();
    }
  }
  function stepIcon(ctx, st, cx, cy, r) {
    if (st === "P") plate(ctx, "prism", cx, cy, r);
    else if (st === "M") plate(ctx, "mould", cx, cy, r);
    else if (st === "E") plate(ctx, "echo", cx, cy, r);
    else if (st === "T") plate(ctx, "rewriter", cx, cy, r, "A");
    else if (st === "W") { circle(ctx, cx, cy, r * 0.14); ctx.fillStyle = C.muted; ctx.fill(); }
    else if (st === "S+" || st === "S-") {
      plate(ctx, "rack", cx, cy, r, st === "S-" ? false : true);
      ctx.fillStyle = C.text; ctx.font = `700 ${Math.round(r * 0.8)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(st === "S+" ? "+" : "−", cx, cy + 1); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    }
  }

  function geometry(s, compact) {
    const top = compact ? 0 : TOP, size = compact ? SQ : BOARD, ox = compact ? 0 : (SQ - BOARD) / 2;
    const pitch = (size - 2 * PAD) / s.n, tile = pitch * 0.92;
    return { top, size, ox, pitch, tile, X: x => ox + PAD + x * pitch + (pitch - tile) / 2, Y: y => top + PAD + y * pitch + (pitch - tile) / 2 };
  }

  function draw(canvas, s, t = 1, opts = {}) {
    const ctx = canvas.getContext("2d");
    const compact = !!opts.compact;
    const WW = compact ? SQ : W, HH = compact ? SQ : H;
    if (canvas.width !== WW || canvas.height !== HH) { canvas.width = WW; canvas.height = HH; }
    ctx.fillStyle = C.page; ctx.fillRect(0, 0, WW, HH);
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    if (!compact) header(ctx, s);
    const g = geometry(s, compact), { tile, X, Y } = g, r = tile / 2, rad = tile * 0.12;
    rr(ctx, g.ox, g.top, g.size, g.size, 34); ctx.fillStyle = C.board; ctx.fill();
    const walls = new Set(s.walls.map(([x, y]) => x + "," + y));
    for (let y = 0; y < s.n; y++) for (let x = 0; x < s.n; x++) {
      rr(ctx, X(x), Y(y), tile, tile, rad); ctx.fillStyle = walls.has(x + "," + y) ? C.wall : C.cell; ctx.fill();
    }
    const racks = new Map(s.racks.map(([x, y, h]) => [x + "," + y, h]));
    const ev = s.events || [];
    const verdict = ev.find(e => e[0] === "answer" || e[0] === "demo");
    const stationGlow = verdict && t < 1 ? (verdict[1] === "right" ? C.good : C.bad) : null;
    for (const [x, y, kind] of s.plates) plate(ctx, kind, X(x) + r, Y(y) + r, r, kind === "rack" ? racks.get(x + "," + y) : kind === "station" ? stationGlow : null);
    if (s.rewriter) plate(ctx, "rewriter", X(s.rewriter[0]) + r, Y(s.rewriter[1]) + r, r, s.mode);
    for (const [x, y, sh, sp] of s.pedestals) {
      rr(ctx, X(x) + tile * 0.1, Y(y) + tile * 0.1, tile * 0.8, tile * 0.8, tile * 0.1); ctx.fillStyle = C.plinth; ctx.fill();
      specimen(ctx, X(x) + r, Y(y) + r, r * 0.8, { shade: sh, shape: sp, shell: false });
    }
    const flipped = ev.some(e => e[0] === "flip") && t < 1;
    for (const [x, y, sp] of s.specs) specimen(ctx, X(x) + r, Y(y) + r, r * 0.82, sp, null);
    // you: a luminous white diamond, pointing where you face; what you carry floats above you
    const [px, py] = s.pos, cx = X(px) + r, cy = Y(py) + r, [fx, fy] = s.facing;
    ctx.shadowColor = "#ffffff"; ctx.shadowBlur = r * 0.6;
    diamond(ctx, cx, cy, r * 0.42); ctx.fillStyle = "rgba(241,245,249,0.92)"; ctx.fill(); ctx.shadowBlur = 0;
    circle(ctx, cx + fx * r * 0.62, cy + fy * r * 0.62, r * 0.09); ctx.fillStyle = C.text; ctx.fill();
    if (s.carry) specimen(ctx, cx + r * 0.42, cy - r * 0.42, r * 0.5, s.carry, flipped ? "#ffffff" : null);
    if (!compact) { if (opts.panel) opts.panel(ctx); else panel(ctx, s); }
  }

  function header(ctx, s) {
    ctx.fillStyle = C.text; ctx.font = `600 26px ${FONT}`;
    ctx.fillText(`Chamber ${s.level} — ${cap(s.name)}`, 40, 42);
    const bx = 40, by = 60, bw = 470;
    for (let i = 0; i < s.levels; i++) {                  // the ten chambers
      rr(ctx, bx + i * (bw / s.levels), by, bw / s.levels - 6, 12, 6);
      ctx.fillStyle = i < s.level - 1 ? C.muted : i === s.level - 1 ? C.text : C.cell; ctx.fill();
    }
    ctx.fillStyle = C.muted; ctx.font = `16px ${FONT}`;
    ctx.fillText(s.won ? "Chamber open!" : `Turn ${s.turn} · station task ${Math.min(s.task_index + 1, s.tasks)} of ${s.tasks}`, bx, by + 34);
    ctx.fillStyle = C.muted; ctx.font = `700 13px ${FONT}`; ctx.fillText("CARRYING", PX, 40);
    if (s.carry) specimen(ctx, PX + 22, 70, 26, s.carry);
    else { ctx.fillStyle = "#475569"; ctx.font = `15px ${FONT}`; ctx.fillText("nothing", PX, 74); }
  }

  function label(ctx, text, x, y) { ctx.fillStyle = C.muted; ctx.font = `700 13px ${FONT}`; ctx.fillText(text, x, y); }
  function panelBox(ctx, border) {
    rr(ctx, PX, TOP, PW, BOARD, 28); ctx.fillStyle = border ? "#132235" : "#121a2b"; ctx.fill();
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = C.good; ctx.stroke(); }
  }

  function timeline(ctx, task, x, y, w) {
    // start specimen, then one symbol per turn, then "?"
    const size = 34, gap = 6;
    let cx = x + size / 2, cy = y + size / 2;
    rr(ctx, x - 6, y - 6, w + 12, 0, 0);
    specimen(ctx, cx, cy, size * 0.9, task.start); cx += size / 2 + 18;
    ctx.fillStyle = C.muted; ctx.font = `600 18px ${FONT}`; ctx.fillText("→", cx - 10, cy + 6); cx += 12;
    let turn = 0;
    for (const st of task.steps) {
      if (cx + size / 2 > x + w) { cx = x + size / 2 + 22; cy += size + 18; }
      turn++;
      stepIcon(ctx, st, cx, cy, size / 2);
      ctx.fillStyle = "#475569"; ctx.font = `11px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(String(turn), cx, cy + size / 2 + 12); ctx.textAlign = "left";
      cx += size + gap;
    }
    if (cx + 20 > x + w) { cx = x + 22; cy += size + 18; }
    ctx.fillStyle = C.text; ctx.font = `700 26px ${FONT}`; ctx.fillText("?", cx - 6, cy + 9);
    return cy + size / 2 + 22;
  }

  function panel(ctx, s) {
    panelBox(ctx, false);
    const x = PX + 28, w = PW - 56; let y = TOP + 40;
    const task = s.task;
    label(ctx, "DISCOVERY STATION", x, y); y += 24;
    if (task && task.kind === "predict") {
      ctx.fillStyle = C.text; ctx.font = `600 16px ${FONT}`;
      y = wrap(ctx, "What will it become? Answer at a pedestal.", x, y, w, 21) + 10;
      if (task.mode === "B") { plate(ctx, "rewriter", x + 12, y + 6, 12, "B"); ctx.fillStyle = C.muted; ctx.font = `13px ${FONT}`; ctx.fillText("E starts like this", x + 30, y + 11); y += 28; }
      y = timeline(ctx, task, x, y, w);
      ctx.fillStyle = C.muted; ctx.font = `13px ${FONT}`; ctx.fillText("one symbol per turn · dot: nothing happens to it", x, y); y += 22;
      for (let i = 0; i < task.need; i++) { circle(ctx, x + 8 + i * 20, y, 6); ctx.fillStyle = i < task.streak ? C.good : C.cell; ctx.fill(); }
      ctx.fillStyle = C.muted; ctx.font = `13px ${FONT}`; ctx.fillText(`${task.need} right in a row`, x + 8 + task.need * 20, y + 5); y += 26;
      if (s.verdict === "wrong" && s.reveal) {              // the outcome, never the reason
        rr(ctx, x - 10, y - 8, w + 20, 52, 10); ctx.fillStyle = "#2a1620"; ctx.fill();
        ctx.fillStyle = C.bad; ctx.font = `600 14px ${FONT}`; ctx.fillText("Last time it really became", x, y + 12);
        specimen(ctx, x + w - 20, y + 18, 18, { shade: s.reveal.truth[0], shape: s.reveal.truth[1], shell: false });
        y += 60;
      } else if (s.verdict === "right") { ctx.fillStyle = C.good; ctx.font = `600 14px ${FONT}`; ctx.fillText("Correct.", x, y + 8); y += 26; }
    } else if (task && task.kind === "make") {
      ctx.fillStyle = C.text; ctx.font = `600 16px ${FONT}`;
      y = wrap(ctx, "Bring a specimen like this and put it on the station:", x, y, w, 21) + 10;
      rr(ctx, x, y, 70, 70, 12); ctx.fillStyle = C.plinth; ctx.fill();
      specimen(ctx, x + 35, y + 35, 34, { shade: task.target.shade, shape: task.target.shape, shell: !!task.target.shell });
      ctx.fillStyle = C.muted; ctx.font = `13px ${FONT}`;
      let ty = y + 20;
      if (task.target.shell) { ctx.fillText("with a shell", x + 86, ty); ty += 18; }
      if (task.target.settled) { ctx.fillText("and nothing still to come", x + 86, ty); ty += 18; }
      y += 86;
      if (s.verdict === "no") { ctx.fillStyle = C.bad; ctx.font = `600 14px ${FONT}`; ctx.fillText("Not this one.", x, y); y += 24; }
    }
    y += 6;
    label(ctx, "OBJECTS", x, y); y += 24;
    const present = new Set(s.plates.map(p => p[2])); if (s.rewriter) present.add("rewriter");
    let col = 0;
    for (const [k, letter] of OBJ) {
      if (!present.has(k)) continue;
      const ox = x + (col % 3) * 100, oy = y + Math.floor(col / 3) * 40;
      plate(ctx, k, ox + 14, oy, 14, k === "rack" ? true : k === "rewriter" ? s.mode : null);
      ctx.fillStyle = C.text; ctx.font = `700 16px ${FONT}`; ctx.fillText(letter, ox + 36, oy + 6);
      col++;
    }
    y += Math.ceil(col / 3) * 40 + 8;
    label(ctx, "CONTROLS", x, y); y += 23;
    ctx.font = `14px ${FONT}`;
    for (const [k, v] of [["Arrows", "move / turn"], ["Space", "pick up · put down · use"], ["X", "wait a turn"], ["R", "restart"]]) {
      if (y > TOP + BOARD - 14) break;
      ctx.fillStyle = C.text; ctx.fillText(k, x, y);
      ctx.fillStyle = C.muted; ctx.fillText(v, x + 70, y); y += 21;
    }
  }

  // ------------------------------------------------------------------ chamber open: your experiments, not the rules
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
    diamond(ctx, x + 16, y - 10, 16); ctx.fillStyle = C.text; ctx.fill();
    ctx.fillStyle = C.text; ctx.font = `700 23px ${FONT}`; ctx.fillText(c.title, x + 44, y); y += 26;
    ctx.fillStyle = C.muted; ctx.font = `15px ${FONT}`; ctx.fillText(`Chamber ${c.level} - ${cap(c.name)}`, x + 44, y); y += 42;
    label(ctx, "YOUR EXPERIMENTS", x, y); y += 26;
    ctx.fillStyle = C.text; ctx.font = `15px ${FONT}`;
    for (const l of c.lines) y = wrap(ctx, "• " + l, x, y, w, 21) + 6;
    y += 10;
    ctx.fillStyle = C.good; ctx.font = `600 15px ${FONT}`; wrap(ctx, c.score, x, y, w, 20);
    const [nx, ny, nw, nh] = BUTTONS.next, [ax, ay, aw, ah] = BUTTONS.again;
    rr(ctx, nx, ny, nw, nh, 14); ctx.fillStyle = C.good; ctx.fill();
    rr(ctx, ax, ay, aw, ah, 14); ctx.lineWidth = 2; ctx.strokeStyle = C.good; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = "#052e22"; ctx.fillText(c.last ? "Start over" : "Next chamber →", nx + nw / 2, ny + nh / 2 + 1);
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
  }

  window.MUSM_UI = { draw, celebrate, buttonAt, W, H, ANIM_MS: 450 };
  window.CUSTOM_UI = Object.assign(window.CUSTOM_UI || {}, { musm: window.MUSM_UI });
})();
