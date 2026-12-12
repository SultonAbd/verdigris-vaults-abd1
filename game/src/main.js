// Verdigris Vaults — entry point. Wires the world, renderer, input and sound into
// one requestAnimationFrame loop; translates world events into particles, toasts
// and chimes; and stages the screenshot scenes when ?shot= asks for one.

import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { VaultAudio } from './audio.js';
import { stageShot } from './shots.js';
import { PALETTE as P } from './config.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const shot = params.get('shot');

const world = new World(seed);
const renderer = new Renderer(canvas);
const audio = new VaultAudio();

function confirm() {
  audio.ensure();
  if (world.state === 'title' || world.state === 'win' || world.state === 'lose') {
    world.startRun(); audio.gateOpen();
  } else if (world.state === 'clear') {
    world.nextVault(); audio.pickup();
  } else if (world.state === 'paused') {
    world.state = 'playing';
  }
}

const input = new Input(canvas, {
  onDir: (dir) => { audio.ensure(); world.pressDirection(dir); },
  cellFromPoint: (x, y) => renderer.cellFromPoint(world, x, y),
  onHoverCell: (cell) => world.hover(cell),
  onClick: (point, cell) => {
    audio.ensure();
    for (const b of renderer.buttons) {
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        if (b.id === 'start') { world.startRun(); audio.gateOpen(); }
        else confirm();
        return;
      }
    }
    if (world.state === 'playing' && cell) world.clickCell(cell);
    else if (world.state !== 'playing') confirm();
  },
  onAction: (action) => {
    audio.ensure();
    if (action === 'confirm') confirm();
    else if (action === 'pause') {
      if (world.state === 'playing') world.state = 'paused';
      else if (world.state === 'paused') world.state = 'playing';
    } else if (action === 'flare') {
      if (world.fireFlare()) audio.flare();
    } else if (action === 'mute') {
      const muted = audio.toggleMute();
      world.say(muted ? 'Sound off' : 'Sound on');
    } else if (action === 'restart') {
      world.restartVault();
    }
  },
});

function handleEvents() {
  for (const ev of world.events.splice(0)) {
    const c = renderer.cellCenter(world, ev.x, ev.y);
    if (ev.type === 'gear') {
      renderer.burst(c.x, c.y, [P.brass, P.brassLight, '#fff6cf'], 30, 170);
      renderer.toast(c.x, c.y - 34, ev.text, P.brassLight);
      audio.gear();
    } else if (ev.type === 'gateOpen') {
      renderer.burst(c.x, c.y, [P.brass, '#fff6cf', P.coral], 70, 240);
      renderer.toast(c.x, c.y - 52, ev.text, P.brassLight);
      audio.gateOpen();
    } else if (ev.type === 'pickup') {
      renderer.burst(c.x, c.y, [P.coral, P.cream, P.brassLight], 18, 120);
      renderer.toast(c.x, c.y - 30, ev.text, P.cream);
      audio.pickup();
    } else if (ev.type === 'flare') {
      renderer.burst(c.x, c.y, ['#fff6cf', P.brassLight], 42, 260);
      renderer.toast(c.x, c.y - 36, ev.text, P.cream);
    } else if (ev.type === 'caught') {
      renderer.burst(c.x, c.y, [P.coral, P.danger, '#46356e'], 34, 190);
      renderer.toast(c.x, c.y - 38, ev.text, P.coral);
      audio.caught();
    } else if (ev.type === 'locked') {
      renderer.toast(c.x, c.y - 44, ev.text, P.coral);
      audio.bump();
    } else if (ev.type === 'bump') {
      audio.bump();
    } else if (ev.type === 'step') {
      audio.step();
      if (world.player.dashing) {
        renderer.burst(c.x, c.y, ['rgba(127,208,138,0.9)', P.cream], 5, 60);
        audio.dash();
      }
    } else if (ev.type === 'clear') {
      renderer.burst(c.x, c.y, [P.brass, P.moss, P.coral, '#fff6cf'], 80, 280);
      audio.vaultClear();
    } else if (ev.type === 'win') {
      audio.win();
    } else if (ev.type === 'lose') {
      audio.lose();
    }
  }
}

if (shot) {
  window.__shotInfo = stageShot(world, shot);
  // A few warm-up frames so glows, banners and particles sit at their best.
  for (let i = 0; i < 24; i++) { renderer.updateFx(1 / 30); }
  if (shot === 'cover' || shot === 'deep') {
    const c = renderer.cellCenter(world, world.player.cell.x, world.player.cell.y);
    renderer.burst(c.x, c.y - 10, [P.brassLight, '#fff6cf'], 14, 90);
    for (let i = 0; i < 8; i++) renderer.updateFx(1 / 30);
  }
  renderer.draw(world, input);
  window.__shotReady = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    world.update(dt, input);
    handleEvents();
    audio.ambient(dt, world.state === 'playing');
    renderer.updateFx(dt);
    renderer.draw(world, input);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
