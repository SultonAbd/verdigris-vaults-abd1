// Verdigris Vaults — shared constants: canvas, palette, vault definitions, scoring.

export const W = 1280;
export const H = 800;

// Layout: maze board on the left, parchment side panel on the right.
export const BOARD = { x: 36, y: 118, w: 884, h: 630 };
export const PANEL = { x: 944, y: 118, w: 300, h: 630 };
export const HUD_H = 104;

export const PALETTE = {
  ink: '#07181b',
  deep: '#0b2429',
  deep2: '#10333a',
  floorA: '#1e4d52',
  floorB: '#1a444b',
  floorLine: 'rgba(120,220,200,0.07)',
  wallSide: '#1d5a54',
  wallSideDark: '#14423e',
  wallTop: '#3fa08f',
  wallTopLight: '#63c3ab',
  moss: '#7fd08a',
  mossDark: '#4c9a5f',
  brass: '#e8b84b',
  brassLight: '#ffd97a',
  brassDark: '#b57f22',
  coral: '#ff7a59',
  coralDark: '#d94f30',
  cream: '#f6ead2',
  parchment: '#efe0bd',
  parchmentDark: '#d9c48f',
  brownInk: '#4a3418',
  tealText: '#bfe8dc',
  dimText: '#7fb3a8',
  danger: '#ff5d5d',
  flowerPink: '#ff9ec4',
  flowerWhite: '#fff3d6',
  water: '#2e8fa3',
};

// Three vaults, each harder for a reason: bigger maze, more wardens, faster wardens,
// fewer flares. Every vault hides three sun-gears; the Dawn Gate opens only with all three.
export const VAULTS = [
  { name: 'Vault I — The Moss Gate', cols: 15, rows: 11, wardens: 2, wardenSpeed: 1.55,
    flares: 3, braid: 0.16, parTime: 75, parSteps: 150 },
  { name: 'Vault II — The Beetle Halls', cols: 19, rows: 13, wardens: 3, wardenSpeed: 1.95,
    flares: 2, braid: 0.12, parTime: 110, parSteps: 230 },
  { name: 'Vault III — The Dawn Engine', cols: 23, rows: 15, wardens: 4, wardenSpeed: 2.35,
    flares: 2, braid: 0.09, parTime: 150, parSteps: 330 },
];

export const GEARS_PER_VAULT = 3;
export const START_HEARTS = 3;
export const WARDEN_TIME_PENALTY = 5; // seconds added when a warden catches you
export const SCORE = {
  gear: 250,
  flarePickup: 40,
  heartPickup: 60,
  vaultClear: 600,
  timeBonusPerSecond: 8,
  stepBonus: 2,
  noHitBonus: 400,
};

export const CONTROLS_TEXT = [
  ['WASD / Arrows', 'move'],
  ['Click a corridor', 'walk the route'],
  ['Shift', 'dash (stamina)'],
  ['F', 'fire a flare'],
  ['P', 'pause'],
  ['M', 'mute'],
  ['R', 'restart vault'],
];

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}
