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
  const W = 720, H = 830, TOP = 96, BOARD = 640, PAD = 40;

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
    const HH = compact ? W : H;                        // compact = board only, square
    if (canvas.width !== W || canvas.height !== HH) { canvas.width = W; canvas.height = HH; }
    ctx.fillStyle = C.page; ctx.fillRect(0, 0, W, HH);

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
      ctx.fillStyle = C.muted; ctx.font = "15px -apple-system, Segoe UI, Roboto, Helvetica, Arial";
      ctx.fillText(`goal ${Math.round(s.goal * 100)}%${s.sustain ? ` for ${s.sustain} turns` : ""}`, bx + bw + 70, by + 13);
      if (s.sustain) {
        for (let i = 0; i < s.sustain; i++) {
          circle(ctx, 640 + i * 20, 34, 6); ctx.fillStyle = i < s.streak ? C.purpleBright : C.empty; ctx.fill();
        }
      }
    }

    // ---------- board panel
    const top = compact ? 0 : TOP;
    const size = compact ? W : BOARD;
    const ox = compact ? 0 : (W - BOARD) / 2;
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
      ctx.fillStyle = c === "P" ? C.purple : c === "A" ? C.amber : C.empty; ctx.fill();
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

    // ---------- legend (only what this level contains)
    if (!compact) {
      const kinds = new Set(s.objs.map(o => o.kind));
      const items = [["dot", C.purpleBright, "Your ink"], ["dot", C.amberBright, "Rival ink"]];
      if (kinds.has("emitter")) items.push(["sq", C.purpleBright, "Emitter"]);
      if (kinds.has("relay")) items.push(["dia", null, "Relay"]);
      if (kinds.has("anchor")) items.push(["ring", null, "Anchor"]);
      if (kinds.has("sponge")) items.push(["sponge", null, "Sponge"]);
      if (kinds.has("rival")) items.push(["sq", C.amberBright, "Rival emitter"]);
      if (kinds.has("inverter")) items.push(["inv", null, "Inverter"]);
      ctx.font = "17px -apple-system, Segoe UI, Roboto, Helvetica, Arial"; ctx.textBaseline = "middle";
      let total = 0; const widths = items.map(it => ctx.measureText(it[2]).width + 34);
      for (const w of widths) total += w;
      let x = (W - total) / 2; const y = TOP + BOARD + 40;
      items.forEach((it, i) => {
        const [kind, col, label] = it;
        if (kind === "dot") { circle(ctx, x + 8, y, 7); ctx.fillStyle = col; ctx.fill(); }
        else if (kind === "sq") { rr(ctx, x + 1, y - 7, 14, 14, 3); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.white; ctx.stroke(); }
        else if (kind === "dia") { diamond(ctx, x + 8, y, 8); ctx.lineWidth = 2; ctx.strokeStyle = C.text; ctx.stroke(); }
        else if (kind === "ring") { circle(ctx, x + 8, y, 7); ctx.lineWidth = 2; ctx.strokeStyle = C.text; ctx.stroke(); }
        else if (kind === "sponge") { circle(ctx, x + 8, y, 7); ctx.fillStyle = C.sponge; ctx.fill(); }
        else if (kind === "inv") { circle(ctx, x + 8, y, 7); ctx.fillStyle = C.purpleBright; ctx.fill(); ctx.beginPath(); ctx.arc(x + 8, y, 7, -Math.PI / 2, Math.PI / 2); ctx.fillStyle = C.amberBright; ctx.fill(); }
        ctx.fillStyle = C.text; ctx.fillText(label, x + 22, y + 1);
        x += widths[i];
      });
    }
  }
  window.INK_UI = { draw, W, H };
})();
