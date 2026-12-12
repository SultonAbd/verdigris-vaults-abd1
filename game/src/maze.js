// Maze generation and route-finding for Verdigris Vaults.
//
// A vault is a grid of cells. Each cell knows its four walls; the generator carves a
// perfect maze with an iterative recursive-backtracker, then "braids" a few dead ends
// open so a chased player has escape loops instead of certain capture. Breadth-first
// search powers click-to-walk routes, warden patrols, gear placement and par checks.

import { shuffle } from './random.js';

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'E', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'S', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'W', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];

  // Iterative recursive backtracker: a perfect maze (exactly one route between cells).
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (options.length === 0) { stack.pop(); continue; }
    const { d, next } = shuffle(rng, options)[0];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braiding: knock through some dead-end walls to create loops worth fleeing through.
  for (const cell of cells) {
    const open = DIRS.filter((d) => !cell.walls[d.wall]);
    if (open.length !== 1 || rng() > braidChance) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const d = shuffle(rng, closed)[0];
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }

  return { cols, rows, cells, at };
}

export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const next = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (next) out.push({ dir: d, cell: next });
  }
  return out;
}

export function isDeadEnd(maze, cell) {
  return openNeighbours(maze, cell).length === 1;
}

// Breadth-first distances from a start cell; -1 means unreachable (never in a vault).
export function distanceField(maze, start) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[start.y * maze.cols + start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const { cell } of openNeighbours(maze, cur)) {
      const i = cell.y * maze.cols + cell.x;
      if (dist[i] !== -1) continue;
      dist[i] = dist[cur.y * maze.cols + cur.x] + 1;
      queue.push(cell);
    }
  }
  return dist;
}

// Shortest route as a list of cells (excluding start, including goal), or null.
export function findRoute(maze, start, goal) {
  if (start === goal) return [];
  const prev = new Map();
  const seen = new Set([start]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const { cell } of openNeighbours(maze, cur)) {
      if (seen.has(cell)) continue;
      seen.add(cell);
      prev.set(cell, cur);
      if (cell === goal) {
        const route = [goal];
        let step = goal;
        while (prev.get(step) !== start) { step = prev.get(step); route.push(step); }
        return route.reverse();
      }
      queue.push(cell);
    }
  }
  return null;
}

export function cellKey(cell) { return `${cell.x},${cell.y}`; }
