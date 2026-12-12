// Game state for Verdigris Vaults: vaults, the explorer, beetle wardens, sun-gears,
// the Dawn Gate, the filling map, and a run that is always timed and counted.

import { VAULTS, GEARS_PER_VAULT, START_HEARTS, WARDEN_TIME_PENALTY, SCORE } from './config.js';
import { generateMaze, findRoute, distanceField, isDeadEnd, cellKey, DIRS } from './maze.js';
import { makeRng, shuffle, clamp } from './random.js';

export class World {
  constructor(seed = 20261212) {
    this.seed = seed;
    this.state = 'title'; // title | playing | paused | clear | win | lose
    this.resetRun();
    this.loadVault(0);
  }

  resetRun() {
    this.vaultIndex = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.score = 0;
    this.hearts = START_HEARTS;
    this.flares = VAULTS[0].flares;
    this.hitsTaken = 0;
    this.gearsTotal = 0;
    this.banner = '';
    this.bannerTimer = 0;
    this.events = [];
  }

  startRun() {
    this.resetRun();
    this.loadVault(0);
    this.state = 'playing';
    this.say(`${VAULTS[0].name} — find 3 sun-gears!`);
  }

  loadVault(index) {
    const def = VAULTS[index];
    this.vaultIndex = index;
    this.def = def;
    const rng = makeRng(this.seed + index * 7919);
    this.rng = rng;
    this.maze = generateMaze(def.cols, def.rows, rng, def.braid);

    this.startCell = this.maze.at(0, def.rows - 1);
    const dist = distanceField(this.maze, this.startCell);
    const distOf = (c) => dist[c.y * def.cols + c.x];

    // The Dawn Gate stands in the farthest reachable corner of the vault.
    let gate = this.startCell;
    for (const cell of this.maze.cells) if (distOf(cell) > distOf(gate)) gate = cell;
    this.gateCell = gate;

    // Sun-gears hide in far dead ends, spread apart so no single corridor pays out.
    const deadEnds = shuffle(rng, this.maze.cells.filter(
      (c) => isDeadEnd(this.maze, c) && c !== this.startCell && c !== gate && distOf(c) >= 6));
    const farCells = shuffle(rng, this.maze.cells.filter(
      (c) => c !== this.startCell && c !== gate && distOf(c) >= 8));
    this.gears = [];
    for (const pool of [deadEnds, farCells]) {
      for (const cell of pool) {
        if (this.gears.length >= GEARS_PER_VAULT) break;
        const spread = this.gears.every((g) =>
          Math.abs(g.cell.x - cell.x) + Math.abs(g.cell.y - cell.y) >= 5);
        if (spread) this.gears.push({ cell, taken: false, spin: rng() * 6.28 });
      }
    }
    this.gearsFound = 0;
    this.gateOpen = false;

    // Small mercies in other dead ends: a flare, sometimes a heart.
    const used = new Set([cellKey(this.startCell), cellKey(gate),
      ...this.gears.map((g) => cellKey(g.cell))]);
    const mercyCells = deadEnds.filter((c) => !used.has(cellKey(c)));
    this.pickups = [];
    if (mercyCells[0]) this.pickups.push({ cell: mercyCells[0], kind: 'flare', taken: false });
    if (mercyCells[1]) this.pickups.push({ cell: mercyCells[1], kind: 'heart', taken: false });
    if (mercyCells[2]) this.pickups.push({ cell: mercyCells[2], kind: 'flare', taken: false });

    // The explorer: a brass automaton in a coral scarf.
    this.player = {
      cell: this.startCell, from: this.startCell, to: null, t: 1,
      px: this.startCell.x, py: this.startCell.y,
      facing: 'E', route: [], dashing: false, stamina: 1, invuln: 0, moving: false,
    };
    this.bufferedDir = null;
    this.hoverCell = null;
    this.hoverRoute = null;

    // Beetle wardens patrol the far half; they chase when they sense you near.
    this.wardens = [];
    const wardenCells = shuffle(rng, this.maze.cells.filter(
      (c) => distOf(c) >= Math.floor(def.cols * 0.55) && c !== gate));
    for (let i = 0; i < def.wardens && i < wardenCells.length; i++) {
      const cell = wardenCells[i * 3] || wardenCells[i];
      this.wardens.push({
        cell, from: cell, to: null, t: 1, px: cell.x, py: cell.y,
        route: [], speed: def.wardenSpeed * (0.9 + rng() * 0.25),
        chase: false, legPhase: rng() * 6.28, facing: 'W',
      });
    }

    this.explored = new Set();
    this.seenGears = new Set();
    this.seenGate = false;
    this.vaultTime = 0;
    this.vaultSteps = 0;
    this.flareTimer = 0;
    this.shake = 0;
    this.revealAround(this.startCell, 2);
  }

  say(text) { this.banner = text; this.bannerTimer = 3.2; }
  emit(type, cell, text = '') { this.events.push({ type, x: cell.x, y: cell.y, text }); }

  revealAround(cell, radius) {
    for (let y = cell.y - radius; y <= cell.y + radius; y++) {
      for (let x = cell.x - radius; x <= cell.x + radius; x++) {
        const c = this.maze.at(x, y);
        if (!c) continue;
        if (Math.abs(x - cell.x) + Math.abs(y - cell.y) > radius + 1) continue;
        this.explored.add(cellKey(c));
        if (c === this.gateCell) this.seenGate = true;
        for (const g of this.gears) if (g.cell === c && !g.taken) this.seenGears.add(cellKey(c));
      }
    }
  }

  exploredFraction() {
    return this.explored.size / (this.def.cols * this.def.rows);
  }

  objective() {
    if (this.gateOpen) return 'The Dawn Gate is OPEN — escape!';
    return `Find ${GEARS_PER_VAULT - this.gearsFound} more sun-gear${this.gearsFound === 2 ? '' : 's'} to open the Dawn Gate`;
  }

  // --- player intent -------------------------------------------------------
  pressDirection(dirName) {
    if (this.state !== 'playing') return;
    this.bufferedDir = dirName;
    this.player.route = [];
  }

  clickCell(cell) {
    if (this.state !== 'playing' || !cell) return;
    const from = this.player.to || this.player.cell;
    const route = findRoute(this.maze, from, cell);
    if (route && route.length > 0) {
      this.player.route = route;
      this.bufferedDir = null;
      this.emit('route', cell);
    }
  }

  hover(cell) {
    this.hoverCell = cell;
    if (!cell || this.state !== 'playing') { this.hoverRoute = null; return; }
    const from = this.player.to || this.player.cell;
    this.hoverRoute = findRoute(this.maze, from, cell);
  }

  fireFlare() {
    if (this.state !== 'playing' || this.flares <= 0) return false;
    this.flares--;
    this.flareTimer = 2.6;
    this.revealAround(this.player.cell, 5);
    this.emit('flare', this.player.cell, 'Flare! Map revealed');
    return true;
  }

  restartVault() {
    if (this.state === 'title') return;
    const keep = { totalTime: this.totalTime, totalSteps: this.totalSteps,
      score: this.score, hearts: this.hearts, hits: this.hitsTaken };
    this.loadVault(this.vaultIndex);
    Object.assign(this, { totalTime: keep.totalTime, totalSteps: keep.totalSteps,
      score: keep.score, hearts: Math.max(1, keep.hearts), hitsTaken: keep.hits });
    this.flares = Math.max(this.flares, this.def.flares);
    this.state = 'playing';
    this.say(`${this.def.name} — again, faster!`);
  }

  // --- simulation ----------------------------------------------------------
  update(dt, input) {
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.state !== 'playing') return;

    this.totalTime += dt;
    this.vaultTime += dt;
    if (this.flareTimer > 0) this.flareTimer -= dt;
    if (this.player.invuln > 0) this.player.invuln -= dt;

    // Dash drains stamina; walking refills it.
    const wantDash = input.dash && this.player.stamina > 0.04;
    this.player.dashing = wantDash && this.player.moving;
    if (this.player.dashing) this.player.stamina = clamp(this.player.stamina - dt * 0.55, 0, 1);
    else this.player.stamina = clamp(this.player.stamina + dt * 0.32, 0, 1);

    this.stepPlayer(dt, input);
    for (const warden of this.wardens) this.stepWarden(dt, warden);
    this.checkWardenTouch();
  }

  stepPlayer(dt, input) {
    const p = this.player;
    if (!p.to) {
      // Held keys steer continuously; a tap buffers one turn at the next junction.
      const held = input.dir;
      const wanted = held || this.bufferedDir;
      let next = null;
      if (wanted) {
        const d = DIRS.find((dd) => dd.name === wanted);
        if (d && !p.cell.walls[d.wall]) next = this.maze.at(p.cell.x + d.dx, p.cell.y + d.dy);
        else if (held && !this.bufferedDir) this.emit('bump', p.cell);
        if (next) { p.facing = wanted; this.bufferedDir = null; p.route = []; }
        else if (!held) this.bufferedDir = null;
      }
      if (!next && p.route.length > 0) {
        next = p.route.shift();
        p.facing = next.x > p.cell.x ? 'E' : next.x < p.cell.x ? 'W' : next.y > p.cell.y ? 'S' : 'N';
      }
      if (next) {
        p.from = p.cell; p.to = next; p.t = 0; p.moving = true;
      } else {
        p.moving = false;
      }
    }
    if (p.to) {
      const speed = input.dash && p.stamina > 0.04 ? 9.5 : 5.6; // cells per second
      p.t += dt * speed;
      if (p.t >= 1) {
        p.cell = p.to; p.from = p.to; p.to = null; p.t = 1;
        p.px = p.cell.x; p.py = p.cell.y;
        this.totalSteps++; this.vaultSteps++;
        this.revealAround(p.cell, 2);
        this.emit('step', p.cell);
        this.arriveAt(p.cell);
      } else {
        p.px = p.from.x + (p.to.x - p.from.x) * p.t;
        p.py = p.from.y + (p.to.y - p.from.y) * p.t;
      }
    }
  }

  arriveAt(cell) {
    for (const gear of this.gears) {
      if (!gear.taken && gear.cell === cell) {
        gear.taken = true;
        this.gearsFound++; this.gearsTotal++;
        this.score += SCORE.gear;
        this.emit('gear', cell, `Sun-gear ${this.gearsFound}/3  +${SCORE.gear}`);
        if (this.gearsFound >= GEARS_PER_VAULT && !this.gateOpen) {
          this.gateOpen = true;
          this.seenGate = true;
          this.explored.add(cellKey(this.gateCell));
          this.emit('gateOpen', this.gateCell, 'THE DAWN GATE IS OPEN!');
          this.say('The Dawn Gate is OPEN — escape through the gold gate!');
        } else {
          this.say(`Sun-gear ${this.gearsFound} of 3 — ${this.objective()}`);
        }
      }
    }
    for (const pickup of this.pickups) {
      if (!pickup.taken && pickup.cell === cell) {
        pickup.taken = true;
        if (pickup.kind === 'flare') {
          this.flares++; this.score += SCORE.flarePickup;
          this.emit('pickup', cell, '+1 flare');
        } else {
          this.hearts = Math.min(5, this.hearts + 1); this.score += SCORE.heartPickup;
          this.emit('pickup', cell, '+1 heart');
        }
      }
    }
    if (cell === this.gateCell) {
      if (this.gateOpen) this.clearVault();
      else {
        this.emit('locked', cell, `Locked — ${GEARS_PER_VAULT - this.gearsFound} gears missing`);
        this.say(`The Dawn Gate is locked. ${this.objective()}.`);
      }
    }
  }

  clearVault() {
    const timeBonus = Math.max(0, Math.round((this.def.parTime - this.vaultTime)) * SCORE.timeBonusPerSecond);
    const stepBonus = Math.max(0, (this.def.parSteps - this.vaultSteps)) * SCORE.stepBonus;
    const gained = SCORE.vaultClear + timeBonus + stepBonus;
    this.score += gained;
    this.lastClear = { vault: this.def.name, time: this.vaultTime, steps: this.vaultSteps,
      timeBonus, stepBonus, gained };
    this.emit('clear', this.gateCell, `Vault clear! +${gained}`);
    if (this.vaultIndex >= VAULTS.length - 1) {
      if (this.hitsTaken === 0) this.score += SCORE.noHitBonus;
      this.state = 'win';
      this.emit('win', this.gateCell);
    } else {
      this.state = 'clear';
    }
  }

  nextVault() {
    if (this.state !== 'clear') return;
    this.loadVault(this.vaultIndex + 1);
    this.flares = Math.max(this.flares, this.def.flares);
    this.state = 'playing';
    this.say(`${this.def.name} — find 3 sun-gears!`);
  }

  stepWarden(dt, warden) {
    if (!warden.to) {
      if (warden.route.length === 0) warden.route = this.wardenRoute(warden);
      const next = warden.route.shift();
      if (next) {
        warden.from = warden.cell; warden.to = next; warden.t = 0;
        warden.facing = next.x > warden.cell.x ? 'E' : next.x < warden.cell.x ? 'W'
          : next.y > warden.cell.y ? 'S' : 'N';
      }
    }
    if (warden.to) {
      warden.t += dt * warden.speed * (warden.chase ? 1.22 : 1);
      warden.legPhase += dt * 14;
      if (warden.t >= 1) {
        warden.cell = warden.to; warden.from = warden.to; warden.to = null; warden.t = 1;
        warden.px = warden.cell.x; warden.py = warden.cell.y;
        // Re-plan at every junction: chase if the explorer is sensed nearby.
        warden.route = this.wardenRoute(warden);
      } else {
        warden.px = warden.from.x + (warden.to.x - warden.from.x) * warden.t;
        warden.py = warden.from.y + (warden.to.y - warden.from.y) * warden.t;
      }
    }
  }

  wardenRoute(warden) {
    const playerCell = this.player.to || this.player.cell;
    const dist = distanceField(this.maze, warden.cell);
    const toPlayer = dist[playerCell.y * this.def.cols + playerCell.x];
    warden.chase = toPlayer >= 0 && toPlayer <= 4 && this.player.invuln <= 0;
    if (warden.chase) {
      const route = findRoute(this.maze, warden.cell, playerCell);
      if (route && route.length > 0) return route.slice(0, 3);
    }
    // Patrol: wander to a far cell, preferring junctions and dead ends worth guarding.
    const candidates = this.maze.cells.filter((c) => {
      const d = dist[c.y * this.def.cols + c.x];
      return d >= 5 && d <= 12 && c !== this.gateCell;
    });
    if (candidates.length === 0) return [];
    const goal = candidates[Math.floor(this.rng() * candidates.length)];
    return findRoute(this.maze, warden.cell, goal) || [];
  }

  checkWardenTouch() {
    const p = this.player;
    if (p.invuln > 0) return;
    for (const warden of this.wardens) {
      const dx = warden.px - p.px, dy = warden.py - p.py;
      if (dx * dx + dy * dy < 0.32) { this.caught(warden); return; }
    }
  }

  caught(warden) {
    this.hearts--;
    this.hitsTaken++;
    this.totalTime += WARDEN_TIME_PENALTY;
    this.vaultTime += WARDEN_TIME_PENALTY;
    this.shake = 1;
    this.emit('caught', this.player.cell,
      `Caught! -1 heart, +${WARDEN_TIME_PENALTY}s`);
    if (this.hearts <= 0) {
      this.state = 'lose';
      this.emit('lose', this.player.cell);
      return;
    }
    // Knocked back to the vault entrance; gears already wound stay wound.
    const p = this.player;
    p.cell = this.startCell; p.from = this.startCell; p.to = null; p.t = 1;
    p.px = this.startCell.x; p.py = this.startCell.y;
    p.route = []; p.invuln = 2.5; p.moving = false;
    warden.route = [];
    this.say(`A beetle warden caught you! +${WARDEN_TIME_PENALTY}s — back to the entrance.`);
  }
}
