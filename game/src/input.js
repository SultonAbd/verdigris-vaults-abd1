// Keyboard and mouse for Verdigris Vaults. Held keys steer, taps buffer a turn,
// clicking a corridor walks the shortest route there, hovering previews that route.

const KEY_DIRS = {
  ArrowUp: 'N', KeyW: 'N',
  ArrowRight: 'E', KeyD: 'E',
  ArrowDown: 'S', KeyS: 'S',
  ArrowLeft: 'W', KeyA: 'W',
};

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // { onDir, onClickCell, onHoverCell, onAction, cellFromPoint }
    this.held = [];
    this.dash = false;
    this.mouse = { x: -1, y: -1, down: false };

    window.addEventListener('keydown', (e) => this.keyDown(e));
    window.addEventListener('keyup', (e) => this.keyUp(e));
    canvas.addEventListener('mousemove', (e) => this.mouseMove(e));
    canvas.addEventListener('mousedown', (e) => this.mouseDown(e));
    canvas.addEventListener('mouseleave', () => { this.mouse.x = -1; this.hooks.onHoverCell(null); });
  }

  get dir() { return this.held.length ? this.held[this.held.length - 1] : null; }

  keyDown(e) {
    if (e.repeat) { if (KEY_DIRS[e.code]) e.preventDefault(); return; }
    const dir = KEY_DIRS[e.code];
    if (dir) {
      e.preventDefault();
      if (!this.held.includes(dir)) this.held.push(dir);
      this.hooks.onDir(dir);
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { this.dash = true; return; }
    const actions = {
      KeyF: 'flare', KeyP: 'pause', KeyM: 'mute', KeyR: 'restart',
      Enter: 'confirm', Space: 'confirm', Escape: 'pause',
    };
    const action = actions[e.code];
    if (action) { e.preventDefault(); this.hooks.onAction(action); }
  }

  keyUp(e) {
    const dir = KEY_DIRS[e.code];
    if (dir) this.held = this.held.filter((d) => d !== dir);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dash = false;
  }

  point(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  mouseMove(e) {
    const p = this.point(e);
    this.mouse.x = p.x; this.mouse.y = p.y;
    this.hooks.onHoverCell(this.hooks.cellFromPoint(p.x, p.y), p);
  }

  mouseDown(e) {
    const p = this.point(e);
    this.mouse.down = true;
    this.hooks.onClick(p, this.hooks.cellFromPoint(p.x, p.y));
  }
}
