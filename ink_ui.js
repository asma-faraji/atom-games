// High-resolution renderer for Ink Wars (game id "inkw").
// Draws the state returned by the game's ui_state() in the "illustrative game board" style:
// dark rounded board, rounded purple / amber tiles, diamond relays with dashed pulses,
// ring anchors, grey sponge, white-framed emitters, legend underneath.
"use strict";
(function () {
  const C = {
    page: "#000000", board: "#0b0b0c", empty: "#1c1d21",
    purple: "#4f3a8d", amber: "#7a4b22",
    purpleBright: "#6a3fe0", purpleLight: "#a48bf0", purpleLine: "#8b5cf6",
    amberBright: "#c97a30", amberLight: "#e8a25a", amberLine: "#e8963d",
    sponge: "#667089", white: "#ffffff", dim: "#4a4d55", text: "#e9e9ee", muted: "#9a9ca5",
  };
  // board on the left, a side panel on the right (rules during play, the explanation after a win)
  const W = 1120, H = 796, TOP = 116, BOARD = 640, PAD = 40, SQ = 720;
  const PX = 720, PW = 360;                            // side panel x / width
  const FONT = "-apple-system, Segoe UI, Roboto, Helvetica, Arial";

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function diamond(ctx, cx, cy, r) {
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
  }
  function circle(ctx, cx, cy, r) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); }

  // draw(canvas, state, t) - t in [0,1] is the age of this turn's pulses (0 = just fired)
  function draw(canvas, s, t = 1, opts = {}) {
    const ctx = canvas.getContext("2d");
    const compact = !!opts.compact;
    const WW = compact ? SQ : W, HH = compact ? SQ : H;   // compact = board only, square
    if (canvas.width !== WW || canvas.height !== HH) { canvas.width = WW; canvas.height = HH; }
    ctx.fillStyle = C.page; ctx.fillRect(0, 0, WW, HH);

    // ---------- header: title, purple share bar with goal mark, streak, rival timer
    if (!compact) {
      ctx.fillStyle = C.text; ctx.font = "600 26px -apple-system, Segoe UI, Roboto, Helvetica, Arial";
      ctx.textBaseline = "alphabetic";
      const title = `Level ${s.level} — ${s.name.replace(/^./, c => c.toUpperCase())}`;
      ctx.fillText(title, 40, 42);
      const bx = 40, by = 60, bw = 470, bh = 14;
      rr(ctx, bx, by, bw, bh, 7); ctx.fillStyle = C.empty; ctx.fill();
      rr(ctx, bx, by, Math.max(14, bw * s.share), bh, 7); ctx.fillStyle = C.purpleBright; ctx.fill();
      const gx = bx + bw * s.goal;
      ctx.fillStyle = C.white; ctx.fillRect(gx - 1.5, by - 6, 3, bh + 12);
      ctx.fillStyle = C.text; ctx.font = "600 18px -apple-system, Segoe UI, Roboto, Helvetica, Arial";
      ctx.fillText(`${Math.round(s.share * 100)}%`, bx + bw + 14, by + 13);
      // plain-language progress under the bar
      const need = Math.max(0, Math.ceil(s.goal * s.cells - 1e-9) - s.mine);
      const above = need === 0;
      let msg, col = C.muted;
      if (s.won) { msg = s.sustain ? `Held for ${s.sustain} turns - canvas conquered!` : "Canvas conquered!"; col = C.purpleLine; }
      else if (s.sustain) {
        if (above) { const left = s.sustain - s.streak; msg = `Above the goal - hold it ${left} more turn${left === 1 ? "" : "s"}!`; col = C.purpleLine; }
        else msg = `${s.mine} of ${s.cells} tiles are yours - reach ${Math.round(s.goal * 100)}% and hold it for ${s.sustain} turns`;
      } else {
        msg = above ? "Canvas conquered!" : `${s.mine} of ${s.cells} tiles are yours - ${need} more to go`;
        if (above) col = C.purpleLine;
      }
      ctx.fillStyle = col; ctx.font = "16px -apple-system, Segoe UI, Roboto, Helvetica, Arial";
      ctx.fillText(msg, bx, by + 34);
      if (s.sustain) {
        for (let i = 0; i < s.sustain; i++) {
          circle(ctx, 640 + i * 20, 34, 6); ctx.fillStyle = i < s.streak ? C.purpleBright : C.empty; ctx.fill();
        }
      }
    }

    // ---------- board panel
    const top = compact ? 0 : TOP;
    const size = compact ? SQ : BOARD;
    const ox = compact ? 0 : (SQ - BOARD) / 2;
    rr(ctx, ox, top, size, size, 34); ctx.fillStyle = C.board; ctx.fill();
    const n = s.n, inner = size - 2 * PAD, pitch = inner / n, tile = pitch * 0.91, rad = tile * 0.1;
    const X = x => ox + PAD + x * pitch + (pitch - tile) / 2;
    const Y = y => top + PAD + y * pitch + (pitch - tile) / 2;
    const CX = x => X(x) + tile / 2, CY = y => Y(y) + tile / 2;

    const ink = {}; for (const [x, y, c] of s.ink) ink[x + "," + y] = c;
    const prot = new Set(s.protected.map(([x, y]) => x + "," + y));
    const objAt = {}; for (const o of s.objs) objAt[o.x + "," + o.y] = o;

    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = ink[x + "," + y];
      rr(ctx, X(x), Y(y), tile, tile, rad);
      let fill = c === "P" ? C.purple : c === "A" ? C.amber : C.empty;
      if (opts.wave !== undefined && c === "P") {             // conquest wave from the drop outward
        const d = Math.hypot(x - s.player[0], y - s.player[1]) / (n * 1.2);
        const a = Math.max(0, 1 - Math.abs(opts.wave - d) * 6);
        if (a > 0) fill = a > 0.5 ? "#b69cff" : C.purpleBright;
      }
      ctx.fillStyle = fill; ctx.fill();
      if (c && prot.has(x + "," + y)) {                       // anchored ink: bright inner edge
        rr(ctx, X(x) + 5, Y(y) + 5, tile - 10, tile - 10, rad * 0.7);
        ctx.lineWidth = 3; ctx.strokeStyle = c === "P" ? C.purpleLine : C.amberLight; ctx.stroke();
      }
    }

    // ---------- pulses (dashed lines from each source to its 4 neighbours), fading out
    const fade = Math.max(0, 1 - t);
    if (fade > 0 && s.pulses.length) {
      ctx.save(); ctx.globalAlpha = fade; ctx.lineWidth = Math.max(3, tile * 0.06); ctx.setLineDash([tile * 0.09, tile * 0.09]);
      for (const [x, y, c] of s.pulses) {
        ctx.strokeStyle = c === "P" ? C.purpleLine : C.amberLine;
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
          ctx.beginPath();
          ctx.moveTo(CX(x) + dx * tile * 0.32, CY(y) + dy * tile * 0.32);
          ctx.lineTo(CX(nx) - dx * tile * 0.05, CY(ny) - dy * tile * 0.05); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ---------- objects
    const charged = {}; for (const [x, y, c] of s.charged) charged[x + "," + y] = c;
    for (const o of s.objs) {
      const cx = CX(o.x), cy = CY(o.y), k = o.kind;
      if (k === "emitter" || k === "rival") {
        const m = tile * 0.16, sz = tile - 2 * m;
        rr(ctx, X(o.x) + m, Y(o.y) + m, sz, sz, sz * 0.18);
        ctx.fillStyle = k === "emitter" ? C.purpleBright : C.amberBright; ctx.fill();
        ctx.lineWidth = Math.max(3, tile * 0.07); ctx.strokeStyle = C.white; ctx.stroke();
        if (k === "rival" && s.rival_in) {                    // turns until it fires
          for (let i = 0; i < 3; i++) {
            circle(ctx, cx - tile * 0.12 + i * tile * 0.12, cy, tile * 0.035);
            ctx.fillStyle = i < s.rival_in ? C.white : "rgba(255,255,255,.25)"; ctx.fill();
          }
        }
      } else if (k === "relay") {
        const ch = charged[o.x + "," + o.y], r = tile * 0.36;
        diamond(ctx, cx, cy, r);
        ctx.fillStyle = ch === "P" ? C.purpleLight : ch === "A" ? C.amberLight : "#2a2c33"; ctx.fill();
        ctx.lineWidth = Math.max(3, tile * 0.055);
        ctx.strokeStyle = ch === "A" ? C.amberBright : ch === "P" ? C.purpleBright : "#8a8fa0"; ctx.stroke();
        if (ch) {                                             // about to fire: dashed stubs
          ctx.save(); ctx.setLineDash([tile * 0.08, tile * 0.08]); ctx.lineWidth = Math.max(3, tile * 0.05);
          ctx.strokeStyle = ch === "P" ? C.purpleLine : C.amberLine;
          for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
            ctx.beginPath(); ctx.moveTo(cx + dx * r * 1.15, cy + dy * r * 1.15); ctx.lineTo(cx + dx * tile * 0.95, cy + dy * tile * 0.95); ctx.stroke();
          }
          ctx.restore();
        }
      } else if (k === "anchor") {
        circle(ctx, cx, cy, tile * 0.27);
        ctx.lineWidth = Math.max(4, tile * 0.08);
        ctx.strokeStyle = o.on ? (o.colour === "P" ? C.purpleLine : C.amberLine) : C.dim;
        if (!o.on) ctx.setLineDash([tile * 0.07, tile * 0.07]);
        ctx.stroke(); ctx.setLineDash([]);
      } else if (k === "sponge") {
        circle(ctx, cx, cy, tile * 0.3); ctx.fillStyle = C.sponge; ctx.fill();
        ctx.fillStyle = C.white; rr(ctx, cx - tile * 0.12, cy - tile * 0.03, tile * 0.24, tile * 0.06, tile * 0.03); ctx.fill();
      } else if (k === "inverter") {
        const r = tile * 0.31, swap = s.inverted;
        ctx.save(); circle(ctx, cx, cy, r); ctx.clip();
        ctx.fillStyle = swap ? C.amberBright : C.purpleBright; ctx.fillRect(cx - r, cy - r, r, 2 * r);
        ctx.fillStyle = swap ? C.purpleBright : C.amberBright; ctx.fillRect(cx, cy - r, r, 2 * r);
        ctx.restore();
        circle(ctx, cx, cy, r); ctx.lineWidth = swap ? Math.max(5, tile * 0.09) : Math.max(3, tile * 0.05);
        ctx.strokeStyle = C.white; ctx.stroke();
        ctx.fillStyle = C.white; ctx.font = `700 ${Math.round(tile * 0.26)}px -apple-system, Segoe UI, Roboto, Arial`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("⇄", cx, cy + 1); ctx.textAlign = "left";
      }
    }

    // ---------- the player: purple drop with a white ring
    const [px, py] = s.player;
    circle(ctx, CX(px), CY(py), tile * 0.29); ctx.fillStyle = C.purpleBright; ctx.fill();
    ctx.lineWidth = Math.max(4, tile * 0.075); ctx.strokeStyle = C.white; ctx.stroke();

    // ---------- side panel: what to do on this canvas (or, after a win, what happened)
    if (!compact) {
      if (opts.panel) opts.panel(ctx);
      else rulesPanel(ctx, s);
    }
  }

  function panelBox(ctx, border) {
    rr(ctx, PX, TOP, PW, BOARD, 28); ctx.fillStyle = border ? "#151027" : "#0f0f12"; ctx.fill();
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = C.purpleBright; ctx.stroke(); }
  }
  function label(ctx, text, x, y) {
    ctx.fillStyle = C.purpleLine; ctx.font = `700 13px ${FONT}`; ctx.fillText(text, x, y);
  }
  function icon(ctx, kind, x, y) {
    if (kind === "mine") { circle(ctx, x + 8, y, 8); ctx.fillStyle = C.purpleBright; ctx.fill(); }
    else if (kind === "theirs") { circle(ctx, x + 8, y, 8); ctx.fillStyle = C.amberBright; ctx.fill(); }
    else if (kind === "you") { circle(ctx, x + 8, y, 8); ctx.fillStyle = C.purpleBright; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.white; ctx.stroke(); }
    else if (kind === "emitter" || kind === "rival") { rr(ctx, x, y - 8, 16, 16, 3); ctx.fillStyle = kind === "rival" ? C.amberBright : C.purpleBright; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.white; ctx.stroke(); }
    else if (kind === "relay") { diamond(ctx, x + 8, y, 9); ctx.lineWidth = 2; ctx.strokeStyle = C.text; ctx.stroke(); }
    else if (kind === "anchor") { circle(ctx, x + 8, y, 8); ctx.lineWidth = 2; ctx.strokeStyle = C.text; ctx.stroke(); }
    else if (kind === "sponge") { circle(ctx, x + 8, y, 8); ctx.fillStyle = C.sponge; ctx.fill(); }
    else if (kind === "inverter") { circle(ctx, x + 8, y, 8); ctx.fillStyle = C.purpleBright; ctx.fill(); ctx.beginPath(); ctx.arc(x + 8, y, 8, -Math.PI / 2, Math.PI / 2); ctx.fillStyle = C.amberBright; ctx.fill(); }
  }

  function rulesPanel(ctx, s) {
    panelBox(ctx, false);
    const x = PX + 28, w = PW - 56; let y = TOP + 44;
    ctx.textBaseline = "alphabetic";
    label(ctx, "GOAL", x, y); y += 30;
    ctx.fillStyle = C.white; ctx.font = `600 19px ${FONT}`;
    y = wrap(ctx, `Paint ${Math.round(s.goal * 100)}% of the tiles purple${s.sustain ? ` and hold it for ${s.sustain} turns` : ""}.`, x, y, w, 26) + 20;
    label(ctx, "ON THIS CANVAS", x, y); y += 30;
    const kinds = new Set(s.objs.map(o => o.kind));
    const rows = [["you", "You (the purple drop)"], ["mine", "Your ink"], ["theirs", "Rival ink"]];
    for (const [k, t] of [["emitter", "Emitter"], ["relay", "Relay"], ["anchor", "Anchor"], ["sponge", "Sponge"],
                          ["rival", "Rival emitter"], ["inverter", "Inverter"]]) if (kinds.has(k)) rows.push([k, t]);
    ctx.font = `17px ${FONT}`; ctx.textBaseline = "middle";
    for (const [k, t] of rows) { icon(ctx, k, x + 2, y - 6); ctx.fillStyle = C.text; ctx.fillText(t, x + 32, y - 5); y += 32; }
    ctx.textBaseline = "alphabetic"; y += 10;
    label(ctx, "CONTROLS", x, y); y += 28;
    ctx.font = `16px ${FONT}`;
    for (const [k, t] of [["Arrows", "move"], ["Walk into a piece", "use it"], ["X", "wait a turn"], ["R", "restart"]]) {
      ctx.fillStyle = C.text; ctx.fillText(k, x, y);
      ctx.fillStyle = C.muted; ctx.fillText(t, x + ctx.measureText(k + "  ").width, y); y += 26;
    }
  }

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

  // the win, explained: the conquest wave runs over the board, the explanation fills the side panel
  // (t in seconds since the win). The board is never covered.
  function winPanel(ctx, c, a) {
    panelBox(ctx, true);
    ctx.save(); ctx.globalAlpha = a;
    const x = PX + 28, w = PW - 56; let y = TOP + 60;
    circle(ctx, x + 16, y - 10, 16); ctx.fillStyle = C.purpleBright; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.white; ctx.stroke();
    ctx.textBaseline = "alphabetic"; ctx.fillStyle = C.white; ctx.font = `700 25px ${FONT}`;
    ctx.fillText(c.title, x + 44, y); y += 26;
    ctx.fillStyle = C.muted; ctx.font = `15px ${FONT}`;
    ctx.fillText(`Level ${c.level} - ${c.name.replace(/^./, ch => ch.toUpperCase())}`, x + 44, y); y += 44;
    label(ctx, "DISCOVERY", x, y); y += 28;
    ctx.fillStyle = C.white; ctx.font = `600 18px ${FONT}`;
    y = wrap(ctx, c.rule, x, y, w, 25) + 22;
    label(ctx, "WHAT HAPPENED", x, y); y += 28;
    ctx.fillStyle = C.text; ctx.font = `16px ${FONT}`;
    for (const l of c.lines) y = wrap(ctx, "• " + l, x, y, w, 23) + 8;
    y += 14;
    label(ctx, "RESULT", x, y); y += 26;
    ctx.fillStyle = C.purpleLine; ctx.font = `600 16px ${FONT}`;
    wrap(ctx, c.score, x, y, w, 22);
    // the choice: go on, or play this canvas again
    const [nx, ny, nw, nh] = BUTTONS.next, [ax, ay, aw, ah] = BUTTONS.again;
    rr(ctx, nx, ny, nw, nh, 14); ctx.fillStyle = C.purpleBright; ctx.fill();
    rr(ctx, ax, ay, aw, ah, 14); ctx.lineWidth = 2; ctx.strokeStyle = C.purpleLine; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = C.white; ctx.fillText(c.last ? "Start over" : "Next level \u2192", nx + nw / 2, ny + nh / 2 + 1);
    ctx.fillStyle = C.text; ctx.fillText("\u21bb Play again", ax + aw / 2, ay + ah / 2 + 1);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = C.muted;
    ctx.fillText("Enter", nx + nw / 2, ny + nh + 16); ctx.fillText("R", ax + aw / 2, ay + ah + 16);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.restore();
  }

  // where the win buttons sit (canvas pixels): [x, y, w, h]
  const BUTTONS = { next: [PX + 28, TOP + BOARD - 100, 146, 50], again: [PX + 186, TOP + BOARD - 100, 146, 50] };
  function buttonAt(canvas, clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x = (clientX - r.left) * canvas.width / r.width, y = (clientY - r.top) * canvas.height / r.height;
    for (const [name, [bx, by, bw, bh]] of Object.entries(BUTTONS))
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) return name;
    return null;
  }

  function celebrate(canvas, c, t) {
    const b = c.board;
    b.mine = b.mine ?? 0; b.cells = b.cells ?? 1;
    const a = Math.max(0, Math.min(1, (t - 0.3) / 0.4));
    draw(canvas, Object.assign({}, b, { pulses: [], charged: [] }), 1,
         { wave: Math.min(1.4, t / 0.9), panel: ctx => winPanel(ctx, c, a) });
  }
  window.INK_UI = { draw, celebrate, buttonAt, W, H };
  window.CUSTOM_UI = Object.assign(window.CUSTOM_UI || {}, { inkw: window.INK_UI });
})();
