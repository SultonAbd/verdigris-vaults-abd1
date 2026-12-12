// Rendering for Verdigris Vaults: a verdigris-and-brass maze drawn on one canvas —
// raised mossy walls, a golden Dawn Gate, beetle wardens, a parchment map that fills
// in as you explore, and a HUD that always shows the timed, counted run.

import { W, H, BOARD, PANEL, PALETTE as P, CONTROLS_TEXT, formatTime, GEARS_PER_VAULT } from './config.js';
import { hash2, clamp } from './random.js';
import { cellKey } from './maze.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.toasts = [];
    this.buttons = [];
    this.time = 0;
  }

  geometry(world) {
    const cs = Math.min(BOARD.w / world.def.cols, BOARD.h / world.def.rows);
    const w = cs * world.def.cols, h = cs * world.def.rows;
    return { cs, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
  }

  cellCenter(world, cx, cy) {
    const g = this.geometry(world);
    return { x: g.x + (cx + 0.5) * g.cs, y: g.y + (cy + 0.5) * g.cs, cs: g.cs };
  }

  cellFromPoint(world, px, py) {
    const g = this.geometry(world);
    const cx = Math.floor((px - g.x) / g.cs), cy = Math.floor((py - g.y) / g.cs);
    return world.maze.at(cx, cy);
  }

  burst(x, y, colors, n = 22, speed = 130) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
        life: 0.9 + Math.random() * 0.7, age: 0, r: 2 + Math.random() * 3.5,
        color: colors[i % colors.length] });
    }
  }

  toast(x, y, text, color = P.cream) {
    this.toasts.push({ x, y, text, color, age: 0, life: 2.1 });
  }

  updateFx(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const t of this.toasts) { t.age += dt; t.y -= 26 * dt; }
    this.toasts = this.toasts.filter((t) => t.age < t.life);
  }

  draw(world, input) {
    const { ctx } = this;
    this.buttons = [];
    ctx.save();
    if (world.shake > 0) {
      const s = world.shake * 7;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    this.drawBackdrop();
    this.drawHud(world);
    this.drawBoard(world);
    this.drawPanel(world);
    this.drawFx();
    if (world.bannerTimer > 0 && world.state === 'playing') this.drawBanner(world);
    if (world.state === 'title') this.drawTitle(world);
    if (world.state === 'paused') this.drawOverlay(world, 'PAUSED', 'The vaults hold their breath.', 'RESUME');
    if (world.state === 'clear') this.drawClear(world);
    if (world.state === 'win') this.drawWin(world);
    if (world.state === 'lose') this.drawLose(world);
    ctx.restore();
  }

  // --- backdrop & HUD ------------------------------------------------------
  drawBackdrop() {
    const { ctx } = this;
    const grad = ctx.createRadialGradient(W / 2, H * 0.42, 120, W / 2, H / 2, 900);
    grad.addColorStop(0, P.deep2); grad.addColorStop(0.55, P.deep); grad.addColorStop(1, P.ink);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Faint turning gears in the corners, the vault machinery at rest.
    this.drawGearShape(58, 58, 46, this.time * 0.12, 'rgba(232,184,75,0.10)');
    this.drawGearShape(W - 52, H - 48, 58, -this.time * 0.09, 'rgba(99,195,171,0.10)');
    this.drawGearShape(W - 120, 52, 30, this.time * 0.16, 'rgba(232,184,75,0.08)');
  }

  hudStat(x, label, value, color = P.cream, valueSize = 30) {
    const { ctx } = this;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.dimText; ctx.font = '700 13px Georgia, serif';
    ctx.fillText(label, x, 34);
    ctx.fillStyle = color; ctx.font = `700 ${valueSize}px "Courier New", monospace`;
    ctx.fillText(value, x, 72);
  }

  drawHud(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(4,20,23,0.72)';
    this.roundRect(20, 14, W - 40, 88, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(232,184,75,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = P.brassLight; ctx.font = '700 25px Georgia, serif';
    ctx.fillText('VERDIGRIS VAULTS', 40, 48);
    ctx.fillStyle = P.tealText; ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText(world.def.name, 40, 76);

    this.hudStat(392, 'TIME', formatTime(world.totalTime), P.cream, 32);
    this.hudStat(548, 'STEPS', String(world.totalSteps), P.cream, 32);
    this.hudStat(664, 'SCORE', String(world.score), P.brassLight, 32);

    // Sun-gears wound so far in this vault.
    ctx.fillStyle = P.dimText; ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('SUN-GEARS', 796, 34);
    for (let i = 0; i < GEARS_PER_VAULT; i++) {
      const got = i < world.gearsFound;
      this.drawGearShape(816 + i * 40, 58, 15, this.time * (got ? 1.4 : 0.15) + i,
        got ? P.brass : 'rgba(191,232,220,0.22)');
    }
    // Hearts and flares.
    ctx.fillStyle = P.dimText; ctx.font = '700 13px Georgia, serif';
    ctx.fillText('HEARTS', 942, 34);
    ctx.font = '24px Georgia, serif';
    for (let i = 0; i < Math.max(3, world.hearts); i++) {
      ctx.fillStyle = i < world.hearts ? P.coral : 'rgba(191,232,220,0.20)';
      ctx.fillText('♥', 942 + i * 30, 68);
    }
    ctx.fillStyle = P.dimText; ctx.font = '700 13px Georgia, serif';
    ctx.fillText('FLARES  [F]', 1082, 34);
    ctx.fillStyle = P.cream; ctx.font = '700 28px "Courier New", monospace';
    ctx.fillText(`✦ ${world.flares}`, 1082, 70);
    // Stamina for dashing.
    ctx.fillStyle = 'rgba(191,232,220,0.18)';
    this.roundRect(1082, 80, 118, 8, 4); ctx.fill();
    ctx.fillStyle = world.player.stamina > 0.25 ? P.moss : P.coral;
    this.roundRect(1082, 80, 118 * clamp(world.player.stamina, 0, 1), 8, 4); ctx.fill();
  }

  // --- the maze board ------------------------------------------------------
  drawBoard(world) {
    const { ctx } = this;
    const g = this.geometry(world);
    // Brass frame.
    ctx.fillStyle = '#0a2b30';
    this.roundRect(g.x - 14, g.y - 14, g.w + 28, g.h + 28, 18); ctx.fill();
    ctx.strokeStyle = P.brassDark; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,122,0.5)'; ctx.lineWidth = 1;
    this.roundRect(g.x - 9, g.y - 9, g.w + 18, g.h + 18, 14); ctx.stroke();

    this.drawFloor(world, g);
    this.drawWalls(world, g);
    this.drawRoutePreview(world, g);
    for (const pickup of world.pickups) if (!pickup.taken) this.drawPickup(world, g, pickup);
    for (const gear of world.gears) if (!gear.taken) this.drawGear(world, g, gear);
    for (const warden of world.wardens) this.drawWarden(world, g, warden);
    this.drawGate(world, g);
    this.drawPlayer(world, g);
    if (world.flareTimer > 0) this.drawFlareLight(world, g);
    // Soft vignette inside the board so the gate glow carries.
    const vg = ctx.createRadialGradient(g.x + g.w / 2, g.y + g.h / 2, g.h * 0.34,
      g.x + g.w / 2, g.y + g.h / 2, g.h * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,12,14,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(g.x, g.y, g.w, g.h);
  }

  drawFloor(world, g) {
    const { ctx } = this;
    for (const cell of world.maze.cells) {
      const x = g.x + cell.x * g.cs, y = g.y + cell.y * g.cs;
      const explored = world.explored.has(cellKey(cell));
      ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? P.floorA : P.floorB;
      ctx.fillRect(x, y, g.cs + 0.5, g.cs + 0.5);
      // Stone speckle and the odd crack, fixed per cell so the floor never shimmers.
      const h1 = hash2(cell.x, cell.y, world.vaultIndex + 3);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.arc(x + g.cs * (0.2 + h1 * 0.6), y + g.cs * (0.25 + hash2(cell.y, cell.x, 7) * 0.5),
        Math.max(1.2, g.cs * 0.035), 0, 6.29); ctx.fill();
      if (h1 > 0.86) { // a tuft of moss in a corner
        ctx.fillStyle = 'rgba(127,208,138,0.5)';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(x + 4 + hash2(cell.x, i, 11) * 8, y + g.cs - 5 - hash2(i, cell.y, 13) * 6,
            2.4, 0, 6.29); ctx.fill();
        }
      }
      if (!explored) { // unmapped stone sits in gloom until you walk it
        ctx.fillStyle = 'rgba(3,16,19,0.46)';
        ctx.fillRect(x, y, g.cs + 0.5, g.cs + 0.5);
      }
    }
    // Entrance marker.
    const s = this.cellCenter(world, world.startCell.x, world.startCell.y);
    ctx.strokeStyle = 'rgba(191,232,220,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, g.cs * 0.34, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = P.tealText; ctx.font = `700 ${Math.max(11, g.cs * 0.3)}px Georgia, serif`;
    ctx.textAlign = 'center';
    const startLabelY = world.startCell.y >= world.def.rows - 1 ? s.y - g.cs * 0.52 : s.y + g.cs * 0.62;
    ctx.fillText('START', s.x + g.cs * 0.55, startLabelY);
  }

  drawRoutePreview(world, g) {
    const { ctx } = this;
    const route = world.player.route.length ? world.player.route : world.hoverRoute;
    if (!route || route.length === 0 || world.state !== 'playing') return;
    route.slice(0, 18).forEach((cell, i) => {
      const c = this.cellCenter(world, cell.x, cell.y);
      const r = Math.max(3.4, g.cs * 0.13) * (1 - i / (route.length + 6));
      ctx.fillStyle = 'rgba(6,28,31,0.85)';
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2.6, r) + 1.8, 0, 6.29); ctx.fill();
      ctx.fillStyle = world.player.route.length ? P.coral : P.brassLight;
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2.6, r), 0, 6.29); ctx.fill();
    });
    const goal = route[route.length - 1];
    const c = this.cellCenter(world, goal.x, goal.y);
    ctx.strokeStyle = P.brass; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, g.cs * 0.3 + Math.sin(this.time * 6) * 2, 0, 6.29); ctx.stroke();
  }

  drawWalls(world, g) {
    const { ctx } = this;
    const thick = Math.max(7, g.cs * 0.24);
    const segments = [];
    for (const cell of world.maze.cells) {
      const x = g.x + cell.x * g.cs, y = g.y + cell.y * g.cs;
      if (cell.walls.n) segments.push([x, y, x + g.cs, y]);
      if (cell.walls.w) segments.push([x, y, x, y + g.cs]);
      if (cell.x === world.def.cols - 1 && cell.walls.e) segments.push([x + g.cs, y, x + g.cs, y + g.cs]);
      if (cell.y === world.def.rows - 1 && cell.walls.s) segments.push([x, y + g.cs, x + g.cs, y + g.cs]);
    }
    ctx.lineCap = 'round';
    // Drop shadow, verdigris side, sunlit top: walls read as raised stone at a glance.
    const pass = (dy, width, style) => {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1 + dy); ctx.lineTo(x2, y2 + dy); }
      ctx.stroke();
    };
    pass(thick * 0.42, thick, 'rgba(2,14,16,0.55)');
    pass(thick * 0.2, thick, P.wallSideDark);
    pass(0, thick, P.wallSide);
    pass(-thick * 0.22, thick * 0.62, P.wallTop);
    pass(-thick * 0.34, thick * 0.3, P.wallTopLight);
    // Moss and tiny flowers along the wall tops.
    for (const cell of world.maze.cells) {
      const h = hash2(cell.x, cell.y, 29 + world.vaultIndex);
      if (h < 0.8) continue;
      const x = g.x + (cell.x + 0.15 + h * 0.7) * g.cs;
      const y = g.y + cell.y * g.cs - thick * 0.3;
      ctx.fillStyle = h > 0.9 ? P.flowerPink : P.moss;
      ctx.beginPath(); ctx.arc(x, y, h > 0.9 ? 3 : 4.2, 0, 6.29); ctx.fill();
      if (h > 0.9) { ctx.fillStyle = P.flowerWhite; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.29); ctx.fill(); }
    }
  }

  drawGate(world, g) {
    const { ctx } = this;
    const c = this.cellCenter(world, world.gateCell.x, world.gateCell.y);
    const r = g.cs * 0.52;
    const open = world.gateOpen;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.2);
    // Halo: gold and bright when open, a promise when locked.
    const halo = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, g.cs * (open ? 1.7 : 1.05));
    halo.addColorStop(0, open ? `rgba(255,205,84,${0.55 + pulse * 0.25})` : 'rgba(232,184,75,0.30)');
    halo.addColorStop(1, 'rgba(232,184,75,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(c.x, c.y, g.cs * (open ? 1.7 : 1.05), 0, 6.29); ctx.fill();
    if (open) { // light spilling out
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(this.time * 0.35);
      ctx.fillStyle = 'rgba(255,225,150,0.20)';
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(g.cs * 1.25, -g.cs * 0.13);
        ctx.lineTo(g.cs * 1.25, g.cs * 0.13); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // Arch and doors.
    ctx.fillStyle = P.brassDark;
    this.roundRect(c.x - r, c.y - r * 1.12, r * 2, r * 2.24, r * 0.7); ctx.fill();
    const doorGrad = ctx.createLinearGradient(c.x, c.y - r, c.x, c.y + r);
    if (open) { doorGrad.addColorStop(0, '#fff6cf'); doorGrad.addColorStop(1, '#ffc94d'); }
    else { doorGrad.addColorStop(0, '#c9973a'); doorGrad.addColorStop(1, '#8a6420'); }
    ctx.fillStyle = doorGrad;
    this.roundRect(c.x - r * 0.78, c.y - r * 0.92, r * 1.56, r * 1.94, r * 0.55); ctx.fill();
    ctx.strokeStyle = 'rgba(74,52,24,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - r * 0.92); ctx.lineTo(c.x, c.y + r * 1.02); ctx.stroke();
    // Sun disc above the arch; gear sockets show what the lock still wants.
    this.drawGearShape(c.x, c.y - r * 1.28, r * 0.42, this.time * (open ? 1.6 : 0.3), P.brass);
    if (!open) {
      for (let i = 0; i < GEARS_PER_VAULT; i++) {
        const got = i < world.gearsFound;
        this.drawGearShape(c.x + (i - 1) * r * 0.62, c.y + r * 0.18, r * 0.27,
          this.time * 0.6 + i, got ? P.brassLight : 'rgba(20,30,20,0.75)');
      }
    }
    // Name plate so the way out is unmistakable even shrunk to a thumbnail.
    const label = open ? '★ DAWN GATE — OPEN ★' : 'DAWN GATE';
    ctx.font = `700 ${Math.max(13, g.cs * 0.34)}px Georgia, serif`;
    const tw = ctx.measureText(label).width + 18;
    // Keep the name plate inside the board even when the gate sits in a corner.
    const lx = clamp(c.x, g.x + tw / 2 + 4, g.x + g.w - tw / 2 - 4);
    let ly = c.y - r * 1.95;
    if (ly < g.y + 20) ly = c.y + r * 2.05;
    ctx.fillStyle = open ? P.brass : 'rgba(6,28,31,0.92)';
    this.roundRect(lx - tw / 2, ly - 15, tw, 27, 8); ctx.fill();
    ctx.strokeStyle = P.brass; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = open ? P.brownInk : P.brassLight; ctx.textAlign = 'center';
    ctx.fillText(label, lx, ly + 4);
  }

  drawGearShape(x, y, r, angle, color) {
    const { ctx } = this;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      this.roundRect(-r * 0.17, -r * 1.22, r * 0.34, r * 0.5, r * 0.12); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(6,28,31,0.92)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  drawGear(world, g, gear) {
    const { ctx } = this;
    const c = this.cellCenter(world, gear.cell.x, gear.cell.y);
    const bob = Math.sin(this.time * 2.6 + gear.spin) * g.cs * 0.05;
    const halo = ctx.createRadialGradient(c.x, c.y + bob, 2, c.x, c.y + bob, g.cs * 0.75);
    halo.addColorStop(0, 'rgba(255,205,84,0.5)'); halo.addColorStop(1, 'rgba(255,205,84,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, g.cs * 0.75, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + g.cs * 0.3, g.cs * 0.24, g.cs * 0.09, 0, 0, 6.29); ctx.fill();
    this.drawGearShape(c.x, c.y + bob, g.cs * 0.3, this.time * 1.5 + gear.spin, P.brass);
    this.drawGearShape(c.x, c.y + bob, g.cs * 0.3, this.time * 1.5 + gear.spin, 'rgba(255,240,190,0.35)');
    if (Math.sin(this.time * 4 + gear.spin * 3) > 0.72) {
      ctx.fillStyle = '#fff6cf'; ctx.font = `${g.cs * 0.4}px Georgia, serif`; ctx.textAlign = 'center';
      ctx.fillText('✦', c.x + g.cs * 0.3, c.y - g.cs * 0.22 + bob);
    }
  }

  drawPickup(world, g, pickup) {
    const { ctx } = this;
    const c = this.cellCenter(world, pickup.cell.x, pickup.cell.y);
    const bob = Math.sin(this.time * 3 + pickup.cell.x) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + g.cs * 0.26, g.cs * 0.2, g.cs * 0.08, 0, 0, 6.29); ctx.fill();
    ctx.textAlign = 'center';
    if (pickup.kind === 'heart') {
      ctx.fillStyle = P.coral; ctx.font = `${g.cs * 0.62}px Georgia, serif`;
      ctx.fillText('♥', c.x, c.y + g.cs * 0.22 + bob);
    } else {
      ctx.fillStyle = P.brassLight; ctx.font = `${g.cs * 0.62}px Georgia, serif`;
      ctx.fillText('✦', c.x, c.y + g.cs * 0.22 + bob);
      ctx.fillStyle = P.tealText; ctx.font = `700 ${Math.max(10, g.cs * 0.26)}px Georgia, serif`;
      ctx.fillText('FLARE', c.x, c.y + g.cs * 0.52);
    }
  }

  drawPlayer(world, g) {
    const { ctx } = this;
    const p = world.player;
    const x = g.x + (p.px + 0.5) * g.cs, y = g.y + (p.py + 0.5) * g.cs;
    const r = g.cs * 0.34;
    const blink = p.invuln > 0 && Math.floor(this.time * 10) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    // Lantern-warm pool of light around the explorer.
    const halo = ctx.createRadialGradient(x, y, 2, x, y, g.cs * 1.25);
    halo.addColorStop(0, 'rgba(255,220,150,0.34)'); halo.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, g.cs * 1.25, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.95, r * 0.85, r * 0.32, 0, 0, 6.29); ctx.fill();

    const bob = p.moving ? Math.abs(Math.sin(this.time * (p.dashing ? 17 : 12))) * r * 0.16 : 0;
    const dirVec = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[p.facing];
    // Coral scarf streaming behind.
    ctx.strokeStyle = P.coral; ctx.lineWidth = r * 0.42; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - dirVec[0] * r * 0.4, y - bob);
    const sway = Math.sin(this.time * 7) * r * 0.3;
    ctx.quadraticCurveTo(
      x - dirVec[0] * r * 1.25 - dirVec[1] * sway, y - dirVec[1] * r * 1.25 + dirVec[0] * sway - bob,
      x - dirVec[0] * r * 1.85 - dirVec[1] * sway * 1.6,
      y - dirVec[1] * r * 1.85 + dirVec[0] * sway * 1.6 - bob + r * 0.25);
    ctx.stroke();
    // Wind-up key turning on its back.
    ctx.save(); ctx.translate(x - dirVec[0] * r * 0.55, y - r * 0.55 - bob);
    ctx.rotate(this.time * (p.moving ? 6 : 1.2));
    ctx.strokeStyle = P.brass; ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath(); ctx.moveTo(-r * 0.42, 0); ctx.lineTo(r * 0.42, 0);
    ctx.moveTo(0, -r * 0.42); ctx.lineTo(0, r * 0.42); ctx.stroke();
    ctx.fillStyle = P.brassLight;
    for (const [kx, ky] of [[-r * 0.42, 0], [r * 0.42, 0], [0, -r * 0.42], [0, r * 0.42]]) {
      ctx.beginPath(); ctx.arc(kx, ky, r * 0.17, 0, 6.29); ctx.fill();
    }
    ctx.restore();
    // Brass body, teal hood, bright eyes looking where it walks.
    const bodyGrad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4 - bob, r * 0.2, x, y - bob, r * 1.15);
    bodyGrad.addColorStop(0, '#ffe9a8'); bodyGrad.addColorStop(0.55, P.brass); bodyGrad.addColorStop(1, P.brassDark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.arc(x, y - bob, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(74,52,24,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1d7a6e';
    ctx.beginPath(); ctx.arc(x, y - r * 0.28 - bob, r * 0.82, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = P.coral;
    this.roundRect(x - r * 0.72, y + r * 0.32 - bob, r * 1.44, r * 0.34, r * 0.16); ctx.fill();
    const ex = dirVec[0] * r * 0.22, ey = dirVec[1] * r * 0.18;
    for (const side of [-1, 1]) {
      const eyeX = x + ex + side * r * 0.34 * (dirVec[1] !== 0 ? 1 : 0.72);
      const eyeY = y - r * 0.08 - bob + ey + side * r * 0.1 * (dirVec[0] !== 0 ? 1 : 0);
      ctx.fillStyle = '#12333a';
      ctx.beginPath(); ctx.arc(eyeX, eyeY, r * 0.15, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(eyeX + r * 0.05, eyeY - r * 0.05, r * 0.055, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawWarden(world, g, warden) {
    const { ctx } = this;
    const x = g.x + (warden.px + 0.5) * g.cs, y = g.y + (warden.py + 0.5) * g.cs;
    const r = g.cs * 0.36;
    if (warden.chase) {
      ctx.strokeStyle = `rgba(255,93,93,${0.55 + 0.4 * Math.sin(this.time * 9)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, 6.29); ctx.stroke();
      ctx.fillStyle = P.danger; ctx.font = `700 ${g.cs * 0.55}px Georgia, serif`; ctx.textAlign = 'center';
      ctx.fillText('!', x, y - r * 1.7);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.95, r * 0.34, 0, 0, 6.29); ctx.fill();
    const dirVec = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[warden.facing];
    const angle = Math.atan2(dirVec[1], dirVec[0]);
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    // Six scuttling legs.
    ctx.strokeStyle = '#241a33'; ctx.lineWidth = Math.max(2.4, r * 0.17); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const lx = -r * 0.5 + i * r * 0.5;
        const swing = Math.sin(warden.legPhase + i * 2.1 + (side > 0 ? Math.PI : 0)) * r * 0.3;
        ctx.beginPath(); ctx.moveTo(lx, side * r * 0.55);
        ctx.lineTo(lx + swing, side * r * 1.25); ctx.stroke();
      }
    }
    // Iridescent shell with a brass stripe and a horn.
    const shell = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r * 1.2);
    shell.addColorStop(0, '#7a5fa8'); shell.addColorStop(0.55, '#46356e'); shell.addColorStop(1, '#241a3d');
    ctx.fillStyle = shell;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.08, r * 0.88, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(10,6,20,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = P.brass; ctx.lineWidth = r * 0.2;
    ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.lineTo(r * 0.55, 0); ctx.stroke();
    ctx.fillStyle = '#33254f';
    ctx.beginPath(); ctx.arc(r * 0.82, 0, r * 0.52, 0, 6.29); ctx.fill();
    ctx.strokeStyle = P.brassLight; ctx.lineWidth = Math.max(2.4, r * 0.18);
    ctx.beginPath(); ctx.moveTo(r * 1.15, 0);
    ctx.quadraticCurveTo(r * 1.7, -r * 0.15, r * 1.95, -r * 0.55); ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = warden.chase ? '#ff3b30' : '#ffb84d';
      ctx.beginPath(); ctx.arc(r * 1.02, side * r * 0.28, r * 0.15, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }

  drawFlareLight(world, g) {
    const { ctx } = this;
    const p = world.player;
    const x = g.x + (p.px + 0.5) * g.cs, y = g.y + (p.py + 0.5) * g.cs;
    const a = clamp(world.flareTimer / 2.6, 0, 1);
    const grad = ctx.createRadialGradient(x, y, 4, x, y, g.cs * 5.2);
    grad.addColorStop(0, `rgba(255,240,190,${0.34 * a})`);
    grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, g.cs * 5.2, 0, 6.29); ctx.fill();
  }

  // --- parchment side panel: the map that fills as you go ------------------
  drawPanel(world) {
    const { ctx } = this;
    ctx.fillStyle = P.parchment;
    this.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.fill();
    ctx.strokeStyle = P.brassDark; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(122,84,32,0.5)'; ctx.lineWidth = 1.2;
    this.roundRect(PANEL.x + 8, PANEL.y + 8, PANEL.w - 16, PANEL.h - 16, 13); ctx.stroke();

    ctx.fillStyle = P.brownInk; ctx.textAlign = 'center';
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText('✦ VAULT MAP ✦', PANEL.x + PANEL.w / 2, PANEL.y + 40);
    const pct = Math.round(world.exploredFraction() * 100);
    ctx.font = 'italic 16px Georgia, serif'; ctx.fillStyle = '#7a5a28';
    ctx.fillText(`charted ${pct}% — the map fills as you walk`, PANEL.x + PANEL.w / 2, PANEL.y + 64);

    const mapBottom = this.drawMinimap(world);

    // Objective, always in words a first-time player can act on.
    let y = mapBottom + 34;
    ctx.fillStyle = world.gateOpen ? '#1d7a3a' : P.brownInk;
    ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
    for (const line of this.wrap(world.objective(), PANEL.w - 44, '700 19px Georgia, serif')) {
      ctx.fillText(line, PANEL.x + PANEL.w / 2, y); y += 24;
    }
    ctx.strokeStyle = 'rgba(122,84,32,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PANEL.x + 26, y + 2); ctx.lineTo(PANEL.x + PANEL.w - 26, y + 2); ctx.stroke();

    // Legend.
    y += 24;
    ctx.textAlign = 'left'; ctx.font = '15px Georgia, serif'; ctx.fillStyle = P.brownInk;
    const legend = [
      [P.coral, 'you, the brass explorer'],
      [P.brass, 'sun-gear / Dawn Gate'],
      ['#46356e', 'beetle warden — avoid!'],
    ];
    for (const [color, text] of legend) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(PANEL.x + 40, y - 5, 7, 0, 6.29); ctx.fill();
      ctx.fillStyle = P.brownInk; ctx.fillText(text, PANEL.x + 58, y);
      y += 21;
    }

    // Controls.
    y += 6;
    ctx.font = '700 15px Georgia, serif'; ctx.fillStyle = '#7a5a28';
    ctx.fillText('CONTROLS', PANEL.x + 30, y); y += 19;
    for (const [key, what] of CONTROLS_TEXT) {
      ctx.fillStyle = P.brownInk; ctx.font = '700 14px Georgia, serif';
      ctx.fillText(key, PANEL.x + 30, y);
      ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#6b4d20';
      ctx.fillText(what, PANEL.x + 168, y);
      y += 17.5;
    }
  }

  drawMinimap(world) {
    const { ctx } = this;
    const mapW = PANEL.w - 52, mapH = 252;
    const cs = Math.min(mapW / world.def.cols, mapH / world.def.rows);
    const w = cs * world.def.cols, h = cs * world.def.rows;
    const x0 = PANEL.x + (PANEL.w - w) / 2, y0 = PANEL.y + 80;
    ctx.fillStyle = '#20343a';
    this.roundRect(x0 - 8, y0 - 8, w + 16, h + 16, 10); ctx.fill();
    ctx.strokeStyle = P.brassDark; ctx.lineWidth = 2; ctx.stroke();

    for (const cell of world.maze.cells) {
      const x = x0 + cell.x * cs, y = y0 + cell.y * cs;
      if (!world.explored.has(cellKey(cell))) {
        ctx.fillStyle = '#16262b'; ctx.fillRect(x, y, cs, cs);
        continue;
      }
      ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? '#cfe8d8' : '#bcdcc9';
      ctx.fillRect(x, y, cs, cs);
      ctx.strokeStyle = '#1d5a54'; ctx.lineWidth = Math.max(1.6, cs * 0.2); ctx.lineCap = 'round';
      ctx.beginPath();
      if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
      if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
      if (cell.x === world.def.cols - 1 && cell.walls.e) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
      if (cell.y === world.def.rows - 1 && cell.walls.s) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
      ctx.stroke();
    }
    const dot = (cx, cy, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x0 + (cx + 0.5) * cs, y0 + (cy + 0.5) * cs, r, 0, 6.29); ctx.fill();
    };
    for (const gear of world.gears) {
      if (!gear.taken && world.seenGears.has(cellKey(gear.cell))) {
        dot(gear.cell.x, gear.cell.y, Math.max(3.4, cs * 0.3), P.brassDark);
        dot(gear.cell.x, gear.cell.y, Math.max(2, cs * 0.18), P.brassLight);
      }
    }
    if (world.seenGate) {
      const gx = x0 + (world.gateCell.x + 0.5) * cs, gy = y0 + (world.gateCell.y + 0.5) * cs;
      ctx.fillStyle = P.brass; ctx.font = `700 ${Math.max(15, cs * 1.15)}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.fillText('★', gx, gy + cs * 0.42);
      ctx.strokeStyle = P.brassDark; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(gx, gy, cs * 0.62 + Math.sin(this.time * 4) * 1.6, 0, 6.29); ctx.stroke();
    }
    for (const warden of world.wardens) {
      if (world.explored.has(cellKey(warden.cell))) dot(warden.px, warden.py, Math.max(3, cs * 0.26), '#46356e');
    }
    // The explorer, ringed so the eye finds it instantly.
    const px = x0 + (world.player.px + 0.5) * cs, py = y0 + (world.player.py + 0.5) * cs;
    ctx.strokeStyle = P.coralDark; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px, py, Math.max(6, cs * 0.5), 0, 6.29); ctx.stroke();
    dot(world.player.px, world.player.py, Math.max(3.6, cs * 0.32), P.coral);
    return y0 + h + 8;
  }

  // --- banners, overlays, buttons ------------------------------------------
  drawBanner(world) {
    const { ctx } = this;
    const a = clamp(world.bannerTimer / 0.6, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '700 24px Georgia, serif';
    const tw = ctx.measureText(world.banner).width + 52;
    const x = BOARD.x + BOARD.w / 2 - tw / 2, y = BOARD.y + 16;
    ctx.fillStyle = 'rgba(6,28,31,0.9)';
    this.roundRect(x, y, tw, 46, 23); ctx.fill();
    ctx.strokeStyle = P.brass; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = P.cream; ctx.textAlign = 'center';
    ctx.fillText(world.banner, BOARD.x + BOARD.w / 2, y + 31);
    ctx.restore();
  }

  button(id, x, y, w, h, label, primary = true) {
    const { ctx } = this;
    this.buttons.push({ id, x, y, w, h });
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    if (primary) { grad.addColorStop(0, P.brassLight); grad.addColorStop(1, P.brass); }
    else { grad.addColorStop(0, '#2a6a62'); grad.addColorStop(1, '#1d5a54'); }
    ctx.fillStyle = grad;
    this.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = primary ? P.brassDark : P.wallTopLight; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = primary ? P.brownInk : P.cream;
    ctx.font = '700 22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  }

  panelBox(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(5,24,27,0.93)';
    this.roundRect(x, y, w, h, 24); ctx.fill();
    ctx.strokeStyle = P.brass; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,122,0.45)'; ctx.lineWidth = 1.2;
    this.roundRect(x + 9, y + 9, w - 18, h - 18, 18); ctx.stroke();
  }

  drawTitle(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(3,14,16,0.42)'; ctx.fillRect(0, 0, W, H);
    const x = 150, y = 138, w = 640, h = 540;
    this.panelBox(x, y, w, h);
    const cx = x + w / 2;
    this.drawGearShape(x + 52, y + 52, 26, this.time * 0.8, P.brass);
    this.drawGearShape(x + w - 52, y + 52, 26, -this.time * 0.8, P.brass);
    ctx.textAlign = 'center';
    ctx.fillStyle = P.dimText; ctx.font = '700 17px Georgia, serif';
    ctx.fillText('A TIMED MAZE OF GEARS & WARDENS', cx, y + 58);
    ctx.fillStyle = P.brassLight; ctx.font = '700 64px Georgia, serif';
    ctx.fillText('VERDIGRIS', cx, y + 122);
    ctx.fillStyle = P.cream;
    ctx.fillText('VAULTS', cx, y + 186);
    ctx.fillStyle = P.tealText; ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Wind the three sun-gears. Dodge the beetle wardens.', cx, y + 226);
    ctx.fillText('Escape through the Dawn Gate — before your hearts run out.', cx, y + 254);

    const rules = [
      ['⚙', 'Each of 3 vaults hides 3 sun-gears in its dead ends'],
      ['★', 'All 3 gears open the golden Dawn Gate — the way out'],
      ['✦', 'Your map fills as you walk; flares chart the dark ahead'],
      ['⏱', 'Every run is timed and counted: steps, seconds, score'],
    ];
    ctx.textAlign = 'left';
    rules.forEach(([icon, text], i) => {
      const ry = y + 302 + i * 40;
      ctx.fillStyle = P.brass; ctx.font = '24px Georgia, serif';
      ctx.fillText(icon, x + 64, ry);
      ctx.fillStyle = P.cream; ctx.font = '20px Georgia, serif';
      ctx.fillText(text, x + 104, ry);
    });
    this.button('start', cx - 170, y + h - 92, 340, 58, '▶  ENTER THE VAULTS');
    ctx.fillStyle = P.dimText; ctx.font = '16px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows or click a corridor · Shift dash · F flare', cx, y + h - 14);
  }

  drawOverlay(world, title, line, buttonLabel) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(3,14,16,0.55)'; ctx.fillRect(0, 0, W, H);
    const x = 170, y = 262, w = 600, h = 270;
    this.panelBox(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = P.brassLight; ctx.font = '700 52px Georgia, serif';
    ctx.fillText(title, x + w / 2, y + 88);
    ctx.fillStyle = P.tealText; ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText(line, x + w / 2, y + 130);
    this.button('confirm', x + w / 2 - 150, y + 168, 300, 56, buttonLabel);
  }

  statLines(world, lines, cx, y) {
    const { ctx } = this;
    ctx.font = '21px Georgia, serif';
    for (const [label, value] of lines) {
      ctx.textAlign = 'right'; ctx.fillStyle = P.dimText;
      ctx.fillText(label, cx - 18, y);
      ctx.textAlign = 'left'; ctx.fillStyle = P.cream; ctx.font = '700 21px "Courier New", monospace';
      ctx.fillText(value, cx + 18, y);
      ctx.font = '21px Georgia, serif';
      y += 34;
    }
    return y;
  }

  drawClear(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(3,14,16,0.45)'; ctx.fillRect(0, 0, W, H);
    const x = 150, y = 196, w = 640, h = 420;
    this.panelBox(x, y, w, h);
    const cx = x + w / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = P.brassLight; ctx.font = '700 46px Georgia, serif';
    ctx.fillText('★ VAULT CLEAR! ★', cx, y + 72);
    ctx.fillStyle = P.tealText; ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(world.lastClear ? world.lastClear.vault : '', cx, y + 104);
    const c = world.lastClear || { time: 0, steps: 0, timeBonus: 0, stepBonus: 0, gained: 0 };
    this.statLines(world, [
      ['vault time', formatTime(c.time)],
      ['vault steps', String(c.steps)],
      ['time bonus', `+${c.timeBonus}`],
      ['step bonus', `+${c.stepBonus}`],
      ['score', String(world.score)],
    ], cx, y + 152);
    this.button('confirm', cx - 180, y + h - 84, 360, 58,
      `▶  ${world.vaultIndex + 2 <= 3 ? 'NEXT VAULT' : 'FINISH'}`);
  }

  drawWin(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(20,16,4,0.42)'; ctx.fillRect(0, 0, W, H);
    const x = 130, y = 158, w = 680, h = 492;
    this.panelBox(x, y, w, h);
    const cx = x + w / 2;
    this.drawGearShape(cx, y + 66, 30, this.time * 1.6, P.brass);
    ctx.textAlign = 'center';
    ctx.fillStyle = P.brassLight; ctx.font = '700 52px Georgia, serif';
    ctx.fillText('☀ DAWN BREAKS! ☀', cx, y + 140);
    ctx.fillStyle = P.tealText; ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('All three vaults escaped. The little explorer winds down, victorious.', cx, y + 174);
    this.statLines(world, [
      ['total time', formatTime(world.totalTime)],
      ['total steps', String(world.totalSteps)],
      ['sun-gears wound', `${world.gearsTotal} / 9`],
      ['warden catches', String(world.hitsTaken)],
      ['hearts left', String(world.hearts)],
      ['FINAL SCORE', String(world.score)],
    ], cx, y + 222);
    this.button('start', cx - 170, y + h - 84, 340, 58, '▶  PLAY AGAIN');
  }

  drawLose(world) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(16,4,6,0.55)'; ctx.fillRect(0, 0, W, H);
    const x = 150, y = 212, w = 640, h = 380;
    this.panelBox(x, y, w, h);
    const cx = x + w / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = P.coral; ctx.font = '700 48px Georgia, serif';
    ctx.fillText('THE WARDENS WIN', cx, y + 80);
    ctx.fillStyle = P.tealText; ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Your spring runs down in the dark of the vaults…', cx, y + 118);
    this.statLines(world, [
      ['reached', world.def.name.split(' — ')[0]],
      ['time survived', formatTime(world.totalTime)],
      ['steps taken', String(world.totalSteps)],
      ['score', String(world.score)],
    ], cx, y + 166);
    this.button('start', cx - 170, y + h - 84, 340, 58, '▶  WIND UP & RETRY');
  }

  drawFx() {
    const { ctx } = this;
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.toasts) {
      ctx.globalAlpha = clamp(1 - t.age / t.life, 0, 1);
      ctx.font = '700 21px Georgia, serif';
      const tw = ctx.measureText(t.text).width + 28;
      ctx.fillStyle = 'rgba(6,28,31,0.88)';
      this.roundRect(t.x - tw / 2, t.y - 24, tw, 36, 18); ctx.fill();
      ctx.strokeStyle = P.brass; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  wrap(text, maxWidth, font) {
    const { ctx } = this;
    ctx.font = font;
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
      else line = trial;
    }
    if (line) lines.push(line);
    return lines;
  }

  roundRect(x, y, w, h, r) {
    const { ctx } = this;
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
