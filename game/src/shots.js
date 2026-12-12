// Staged screenshot scenes for Verdigris Vaults (?shot=cover|title|deep|win&seed=N).
// Each scene drives the real world into a representative moment — a mid-run vault with
// the map half charted, the title, the third vault with the gate open, and the dawn
// victory — so screenshots are honest renders of the game's own code.

import { findRoute, distanceField, cellKey } from './maze.js';

function walkRoute(world, goal, steps) {
  const route = findRoute(world.maze, world.player.cell, goal) || [];
  for (const cell of route.slice(0, steps)) {
    world.player.cell = cell;
    world.player.from = cell;
    world.player.px = cell.x; world.player.py = cell.y;
    world.totalSteps++; world.vaultSteps++;
    world.revealAround(cell, 2);
  }
  return route;
}

function chartFraction(world, fraction) {
  // Chart cells nearest the start until the map shows the wanted coverage.
  const dist = distanceField(world.maze, world.startCell);
  const sorted = world.maze.cells.slice().sort(
    (a, b) => dist[a.y * world.def.cols + a.x] - dist[b.y * world.def.cols + b.x]);
  const target = Math.floor(sorted.length * fraction);
  for (let i = 0; i < target; i++) {
    world.explored.add(cellKey(sorted[i]));
    if (sorted[i] === world.gateCell) world.seenGate = true;
    for (const g of world.gears) if (g.cell === sorted[i]) world.seenGears.add(cellKey(sorted[i]));
  }
}

function collectGears(world, count) {
  world.gears.slice(0, count).forEach((gear) => {
    gear.taken = true;
    world.gearsFound++; world.gearsTotal++;
    world.score += 250;
    world.explored.add(cellKey(gear.cell));
  });
  if (world.gearsFound >= 3) {
    world.gateOpen = true;
    world.seenGate = true;
    world.explored.add(cellKey(world.gateCell));
  }
}

export function stageShot(world, name) {
  if (name === 'title') {
    world.loadVault(0);
    chartFraction(world, 0.55);
    world.state = 'title';
    return { scene: name, state: world.state };
  }

  if (name === 'cover') {
    // Mid-run in Vault II: two gears wound, map half charted, a route previewed,
    // wardens on patrol, the locked Dawn Gate waiting in gold.
    world.startRun();
    world.loadVault(1);
    world.state = 'playing';
    world.totalTime = 96.4; world.vaultTime = 41.2;
    world.score = 740; world.hearts = 3; world.flares = 2;
    collectGears(world, 2);
    chartFraction(world, 0.58);
    const goal = world.gears[2].cell;
    walkRoute(world, goal, 26);
    world.totalSteps = 187; world.vaultSteps = 74;
    world.player.facing = 'E';
    world.hoverRoute = findRoute(world.maze, world.player.cell, goal);
    world.say('Sun-gear 2 of 3 — one more opens the Dawn Gate');
    return { scene: name, state: world.state, steps: world.totalSteps,
      explored: Math.round(world.exploredFraction() * 100) };
  }

  if (name === 'deep') {
    // Vault III with every gear wound: gate open and blazing, flare just fired.
    world.startRun();
    world.loadVault(2);
    world.state = 'playing';
    world.totalTime = 214.7; world.vaultTime = 88.3;
    world.totalSteps = 402; world.score = 2980; world.hearts = 2; world.flares = 1;
    collectGears(world, 3);
    chartFraction(world, 0.78);
    walkRoute(world, world.gateCell, 34);
    world.player.facing = 'E';
    world.flareTimer = 2.2;
    world.revealAround(world.player.cell, 5);
    world.player.route = findRoute(world.maze, world.player.cell, world.gateCell) || [];
    world.say('THE DAWN GATE IS OPEN — escape!');
    return { scene: name, state: world.state, steps: world.totalSteps,
      explored: Math.round(world.exploredFraction() * 100) };
  }

  if (name === 'win') {
    world.startRun();
    world.loadVault(2);
    chartFraction(world, 0.92);
    collectGears(world, 3);
    world.totalTime = 263.8; world.totalSteps = 486;
    world.gearsTotal = 9; world.hitsTaken = 1; world.hearts = 2; world.score = 4120;
    world.player.cell = world.gateCell;
    world.player.px = world.gateCell.x; world.player.py = world.gateCell.y;
    world.state = 'win';
    return { scene: name, state: world.state, score: world.score };
  }

  return { scene: name, state: world.state };
}
