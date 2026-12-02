// ABYSSAL HOOK — tuning constants. One place for every number the game
// balances on, so a wave or a fish type is a row here, never a magic
// literal buried in the logic.
export const FIELD = {
  width: 1280,
  height: 720,
  // The water line the boat sits on; the HUD band lives above it.
  surfaceY: 96,
  // The hook may not sink past this depth.
  floorY: 688,
  // How far below the surface the HUD band ends.
  hudHeight: 56,
};

// Fixed simulation step (seconds). The game loop always steps the world
// in these units, so a frame at any refresh rate plays the same game.
export const STEP = 1 / 60;

export const BOAT = {
  // Pixels per second the boat travels under keys or the mouse.
  speed: 520,
  width: 118,
  height: 34,
  // The boat may not sail closer than this to either edge.
  margin: 46,
};

export const HOOK = {
  // Sink speed while dropping, pixels per second.
  dropSpeed: 560,
  // Reel speed on the way back up.
  reelSpeed: 640,
  // How long (seconds) the hook pauses at the bottom before reeling.
  bottomPause: 0.12,
  // Radius used for catching fish and for hitting mines.
  grabRadius: 30,
  // Chain links are drawn this far apart.
  linkGap: 14,
};

// Fish kinds. Depth bands are in pixels below the surface; a fish is
// worth more the deeper it swims, and the golden sunfish is the risk
// prize: fast, rare, worth six times a guppy.
export const FISH = {
  guppy: {
    label: 'GUPPY',
    points: 10,
    minDepth: 130,
    maxDepth: 270,
    minSpeed: 55,
    maxSpeed: 95,
    size: 15,
    body: '#4de3ff',
    glow: '#37b6ff',
  },
  lantern: {
    label: 'LANTERNFISH',
    points: 25,
    minDepth: 280,
    maxDepth: 470,
    minSpeed: 80,
    maxSpeed: 135,
    size: 20,
    body: '#7dffb0',
    glow: '#2fe386',
  },
  angler: {
    label: 'ANGLERFISH',
    points: 50,
    minDepth: 480,
    maxDepth: 650,
    minSpeed: 45,
    maxSpeed: 80,
    size: 27,
    body: '#ff7ad9',
    glow: '#e13bb8',
  },
  golden: {
    label: 'GOLDEN SUNFISH',
    points: 150,
    minDepth: 200,
    maxDepth: 640,
    minSpeed: 170,
    maxSpeed: 230,
    size: 17,
    body: '#ffd23f',
    glow: '#ff9d00',
  },
};

export const MINE = {
  radius: 20,
  // Mines drift slowly up and down around their anchor depth.
  drift: 14,
  driftSpeed: 0.5,
  body: '#23232e',
  spike: '#ff3b30',
  glow: '#ff3b30',
};

// One wave is a quota of fish to catch plus the pressure that makes the
// next one harder. Clearing a wave pays a bonus and opens the next.
export const WAVES = {
  // Fish to catch to clear wave n (index 0 is wave 1).
  quota: (wave) => 5 + wave * 2,
  // Wave-clear bonus, points.
  clearBonus: (wave) => 100 * wave,
  // Fish swim faster each wave (multiplier on their base speed).
  speedScale: (wave) => 1 + (wave - 1) * 0.13,
  // Mines on the field at wave n.
  mines: (wave) => Math.min(2 + wave, 9),
  // Chance a newly spawned fish is golden, per wave.
  goldenChance: (wave) => Math.min(0.05 + wave * 0.012, 0.16),
  // How many fish swim at once, by wave.
  school: (wave) => Math.min(7 + wave, 13),
};

export const PLAYER = {
  lives: 3,
  // Combo multiplier caps here; each catch without a miss or a mine
  // raises it by one.
  maxCombo: 5,
  // Seconds the world freezes after a mine hits (the shake + flash).
  hitStun: 0.7,
};

// Points for catching a fish of `kind` at the current combo.
export function fishPoints(kind, combo) {
  return FISH[kind].points * combo;
}
