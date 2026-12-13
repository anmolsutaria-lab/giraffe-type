import { createRoot, createSignal } from "solid-js";

import { createEvent } from "../../../hooks/createEvent";
import { isTestActive } from "../state";

/**
 * Landmines game mode (runs on the landmines funbox).
 *
 * - upcoming words get armed: a typo on a mine word blows it up and costs a
 *   life, typing it clean defuses it for points (defuses chain)
 * - mine types: plain, fuse (finish it before the timer), nuke (2 lives),
 *   cluster (three in a row, one slip blows them all), mystery, gold
 * - pickup words: shield, defuse kit, metal detector, extra life, 2x score
 * - zones every 25 words rewrite the rules (hidden mines, fog, all fuses...)
 * - hazards hit every few seconds (carpet bombing, sappers, airstrikes...)
 * - a key combo builds to FEVER, mutators roll back to back from the start
 * - defusing fills the DETONATOR: fire it to blow every mine ahead for points
 * - every new zone drafts a perk, every 4th zone is the Minelayer boss
 * - every 45s the field gets denser and the fuses shorter
 *
 * Pure state + events. The HUD marks the words and plays the effects.
 */

export type MineKind =
  | "mine"
  | "fuse"
  | "nuke"
  | "cluster"
  | "mystery"
  | "gold";
export type PickupKind = "shield" | "kit" | "detector" | "heart" | "double";
export type Mark = MineKind | PickupKind;

export const MINES: Record<
  MineKind,
  { label: string; text: string; color: string; icon: string }
> = {
  mine: {
    label: "mine",
    text: "one typo and it blows: -1 life. type it clean to defuse it",
    color: "#e0533f",
    icon: "fa-bomb",
  },
  fuse: {
    label: "fuse",
    text: "the timer starts when you reach it. finish the word before it hits 0",
    color: "#ff9a2e",
    icon: "fa-stopwatch",
  },
  nuke: {
    label: "nuke",
    text: "a typo costs 2 lives and the screen. defusing one pays huge",
    color: "#c6f25f",
    icon: "fa-radiation",
  },
  cluster: {
    label: "cluster",
    text: "three in a row: one slip sets them all off. clear all 3 for a bonus",
    color: "#ff5fa8",
    icon: "fa-braille",
  },
  mystery: {
    label: "?",
    text: "could be a mine, a nuke, a pickup or a dud. you find out when you get there",
    color: "#b98cff",
    icon: "fa-question",
  },
  gold: {
    label: "gold",
    text: "a mine worth 3x when you defuse it",
    color: "#f2c84b",
    icon: "fa-coins",
  },
};

export const PICKUPS: Record<
  PickupKind,
  { label: string; text: string; color: string; icon: string }
> = {
  shield: {
    label: "shield",
    text: "eats the next explosion",
    color: "#5fd4ff",
    icon: "fa-shield-alt",
  },
  kit: {
    label: "kit",
    text: "defuse kit: your next 3 typos on mines are forgiven",
    color: "#7fe0a8",
    icon: "fa-toolbox",
  },
  detector: {
    label: "radar",
    text: "metal detector: shows hidden mines for 12s",
    color: "#e0e0e0",
    icon: "fa-satellite-dish",
  },
  heart: {
    label: "+life",
    text: "one extra life (max 5)",
    color: "#ff7eb6",
    icon: "fa-heart",
  },
  double: {
    label: "2x",
    text: "double score for 10s",
    color: "#f2b63a",
    icon: "fa-star",
  },
};

export function isMine(mark: Mark | undefined): mark is MineKind {
  return mark !== undefined && mark in MINES;
}

export type ZoneRule =
  | "none"
  | "hidden"
  | "fog"
  | "fuses"
  | "nukes"
  | "clusters"
  | "dense"
  | "swamp"
  | "vault"
  | "boss";

export type Zone = {
  id: string;
  name: string;
  text: string;
  rule: ZoneRule;
  density: number;
};

export const ZONES: Zone[] = [
  {
    id: "meadow",
    name: "the meadow",
    text: "the warm-up. still plenty of mines",
    rule: "none",
    density: 0.3,
  },
  {
    id: "minesweeper",
    name: "minesweeper",
    text: "mines are invisible. numbers tell you how many are in the next 2 words",
    rule: "hidden",
    density: 0.4,
  },
  {
    id: "fog",
    name: "fog of war",
    text: "you can only see one word ahead",
    rule: "fog",
    density: 0.42,
  },
  {
    id: "factory",
    name: "the fuse factory",
    text: "every mine is on a timer. type fast",
    rule: "fuses",
    density: 0.42,
  },
  {
    id: "reactor",
    name: "the reactor",
    text: "nukes everywhere. 2 lives a slip",
    rule: "nukes",
    density: 0.38,
  },
  {
    id: "valley",
    name: "cluster valley",
    text: "mines come in packs of three",
    rule: "clusters",
    density: 0.46,
  },
  {
    id: "gauntlet",
    name: "the gauntlet",
    text: "almost every word is armed",
    rule: "dense",
    density: 0.68,
  },
  {
    id: "swamp",
    name: "the swamp",
    text: "some mines are buried with no mark at all. type carefully",
    rule: "swamp",
    density: 0.38,
  },
  {
    id: "vault",
    name: "the vault",
    text: "gold mines and loot everywhere. cash in",
    rule: "vault",
    density: 0.48,
  },
];

/** every 4th zone: a boss that keeps planting mines until you defuse enough */
export const BOSS_ZONE: Zone = {
  id: "minelayer",
  name: "the minelayer",
  text: "a boss is planting mines in front of you. defuse enough to blow it up",
  rule: "boss",
  density: 0.45,
};

export const MINELAYER_LINES = {
  spawn: [
    "fresh mines, just for you",
    "watch your step",
    "i planted these myself",
  ],
  defused: [
    "hey! that was a good one",
    "stop touching my mines",
    "lucky",
    "beginner's luck",
  ],
  boom: ["HAHAHA", "told you", "that's gonna leave a mark", "kaboom, baby"],
  low: ["wait wait wait", "ok maybe we can talk", "my mines!!"],
  death: ["NOOOOO", "blown up by my own mines..."],
};

export type MutatorId =
  | "big_boom"
  | "gold_rush"
  | "bullet_time"
  | "crit_defuse"
  | "jackpot"
  | "domino"
  | "invisible_ink"
  | "low_gravity"
  | "magnet"
  | "hazard_storm"
  | "frenzy"
  | "minefield_plus"
  | "hot_potato";

export type Mutator = { id: MutatorId; name: string; text: string };

export const MUTATORS: Mutator[] = [
  {
    id: "big_boom",
    name: "BIG BOOM",
    text: "explosions are 3x bigger and every blast pays 500",
  },
  { id: "gold_rush", name: "GOLD RUSH", text: "every new mine is gold (3x)" },
  { id: "bullet_time", name: "BULLET TIME", text: "fuses burn half as fast" },
  {
    id: "crit_defuse",
    name: "CRIT DEFUSE",
    text: "every 3rd defuse is a MEGA defuse (5x)",
  },
  { id: "jackpot", name: "JACKPOT", text: "every 7th key pays out" },
  {
    id: "domino",
    name: "DOMINO",
    text: "defusing a mine defuses the next one too. blasts chain too",
  },
  {
    id: "invisible_ink",
    name: "INVISIBLE INK",
    text: "mine tags vanish. only the colors are left",
  },
  { id: "low_gravity", name: "LOW GRAVITY", text: "everything floats up" },
  { id: "magnet", name: "LOOT MAGNET", text: "pickups everywhere" },
  {
    id: "hazard_storm",
    name: "HAZARD STORM",
    text: "hazards come back to back",
  },
  { id: "frenzy", name: "FRENZY", text: "triple score" },
  {
    id: "minefield_plus",
    name: "MINEFIELD+",
    text: "way more mines",
  },
  {
    id: "hot_potato",
    name: "HOT POTATO",
    text: "stall on a word for a second and it arms itself",
  },
];

export type PerkId =
  | "boots"
  | "steady"
  | "scavenger"
  | "demo"
  | "clover"
  | "kitpro"
  | "adrenaline"
  | "secondwind"
  | "pyro"
  | "radar";

export type Perk = {
  id: PerkId;
  name: string;
  text: string;
  icon: string;
  max: number;
};

export const PERKS: Perk[] = [
  {
    id: "boots",
    name: "Blast Boots",
    text: "the first blast in every other zone is blocked",
    icon: "fa-shoe-prints",
    max: 1,
  },
  {
    id: "steady",
    name: "Steady Hands",
    text: "fuses last 20% longer",
    icon: "fa-hand-paper",
    max: 3,
  },
  {
    id: "scavenger",
    name: "Scavenger",
    text: "50% more pickups",
    icon: "fa-search",
    max: 3,
  },
  {
    id: "demo",
    name: "Demo Expert",
    text: "defuses pay 25% more",
    icon: "fa-hard-hat",
    max: 5,
  },
  {
    id: "clover",
    name: "Lucky Clover",
    text: "10% of blasts are duds",
    icon: "fa-dice",
    max: 2,
  },
  {
    id: "kitpro",
    name: "Kit Pro",
    text: "defuse kits get +1 charge",
    icon: "fa-toolbox",
    max: 3,
  },
  {
    id: "adrenaline",
    name: "Adrenaline",
    text: "fever lasts 3s longer",
    icon: "fa-heartbeat",
    max: 3,
  },
  {
    id: "secondwind",
    name: "Second Wind",
    text: "once: come back with 1 life when you die",
    icon: "fa-wind",
    max: 1,
  },
  {
    id: "pyro",
    name: "Pyromaniac",
    text: "every blast pays 500 and charges the detonator",
    icon: "fa-fire",
    max: 3,
  },
  {
    id: "radar",
    name: "Radar Tech",
    text: "every zone starts with 6s of metal detector",
    icon: "fa-satellite",
    max: 3,
  },
];

export const COMBO_TIERS: { at: number; name: string }[] = [
  { at: 10, name: "WARMING UP" },
  { at: 25, name: "FEVER" },
  { at: 50, name: "ON FIRE" },
  { at: 75, name: "UNSTOPPABLE" },
  { at: 100, name: "GODLIKE" },
  { at: 150, name: "BEYOND" },
];

export const DETONATOR_KEYS = 10;

export type HazardId =
  | "carpet"
  | "sapper"
  | "airstrike"
  | "shuffle"
  | "blackout"
  | "quake"
  | "golden"
  | "supply";

export type Hazard = {
  id: HazardId;
  name: string;
  text: string;
  /** helps you instead of hurting */
  good: boolean;
};

export const HAZARDS: Hazard[] = [
  {
    id: "carpet",
    name: "CARPET BOMBING",
    text: "the next 6 words are all armed",
    good: false,
  },
  {
    id: "sapper",
    name: "SAPPER",
    text: "someone is planting mines in front of you",
    good: false,
  },
  {
    id: "airstrike",
    name: "AIRSTRIKE",
    text: "fuse mines dropping on the words ahead",
    good: false,
  },
  {
    id: "shuffle",
    name: "MINE SHUFFLE",
    text: "every mine ahead just moved",
    good: false,
  },
  {
    id: "blackout",
    name: "BLACKOUT",
    text: "lights out. only the word you're on is lit",
    good: false,
  },
  {
    id: "quake",
    name: "EARTHQUAKE",
    text: "the ground is shaking. so are the words",
    good: false,
  },
  {
    id: "golden",
    name: "GOLDEN HOUR",
    text: "every defuse pays 3x",
    good: true,
  },
  {
    id: "supply",
    name: "SUPPLY DROP",
    text: "the next words are loot",
    good: true,
  },
];

export const STREAK_TIERS: { at: number; name: string }[] = [
  { at: 5, name: "WARMED UP" },
  { at: 10, name: "STEADY HANDS" },
  { at: 20, name: "BOMB SQUAD" },
  { at: 35, name: "NERVES OF STEEL" },
  { at: 50, name: "UNTOUCHABLE" },
  { at: 75, name: "MINE GOD" },
  { at: 100, name: "IMMORTAL" },
];

export type LandminesEvent =
  | { type: "boom"; kind: MineKind; index: number; lost: number; lives: number }
  | { type: "blocked"; kind: MineKind; index: number }
  | { type: "saved"; kind: MineKind; index: number; left: number }
  | {
      type: "defused";
      kind: MineKind;
      index: number;
      points: number;
      chain: number;
      clutch: boolean;
    }
  | { type: "clusterCleared"; points: number }
  | { type: "pickup"; kind: PickupKind; index: number }
  | { type: "dropped"; kind: PickupKind; index: number }
  | { type: "shrapnel"; count: number; after: number }
  | { type: "fuse"; index: number; until: number; ms: number }
  | { type: "zone"; zone: Zone; number: number }
  | { type: "hazard"; hazard: Hazard; until: number }
  | { type: "hazardEnd"; hazard: Hazard }
  | { type: "streak"; streak: number; name: string }
  | { type: "streakLost"; streak: number }
  | { type: "heat"; level: number }
  | { type: "newBest"; score: number }
  | { type: "combo"; combo: number; name: string }
  | { type: "comboLost"; combo: number }
  | { type: "fever"; until: number }
  | { type: "feverEnd" }
  | { type: "jackpot"; points: number }
  | { type: "mega"; points: number }
  | { type: "mutator"; mutator: Mutator; until: number }
  | { type: "mutatorEnd"; mutator: Mutator }
  | { type: "perk"; perk: Perk }
  | { type: "dud"; index: number }
  | { type: "revive" }
  | { type: "detonatorReady" }
  | { type: "detonate"; level: number }
  | { type: "fieldCleared"; count: number; points: number }
  | { type: "minelayerHit"; left: number; max: number }
  | { type: "minelayerDown"; points: number }
  | { type: "minelayerEscaped" }
  | { type: "dead" };

export const landminesEvent = createEvent<LandminesEvent>();

const START_LIVES = 3;
const MAX_LIVES = 4;
const ZONE_WORDS = 25;
const FIRST_HAZARD = 2500;
const HAZARD_GAP_MIN = 5000;
const HAZARD_GAP_MAX = 8000;
const HAZARD_MS = 7000;
const HEAT_EVERY = 45000;
const KIT_CHARGES = 1;
const FEVER_AT = 25;
const FEVER_MS = 8000;
const FIRST_MUTATOR = 1500;
const MUTATOR_EVERY = 7000;
const MUTATOR_MS = 7000;
const DETECTOR_MS = 12000;
const DOUBLE_MS = 10000;
const CLUTCH_PCT = 0.3;
const BEST_KEY = "giraffetype-landmines-best";

const DEFUSE_POINTS: Record<MineKind, number> = {
  mine: 200,
  fuse: 300,
  nuke: 1500,
  cluster: 250,
  mystery: 200,
  gold: 600,
};

function loadBest(): number {
  try {
    const value = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(score: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // storage can be unavailable, the best score just won't persist
  }
}

const s = createRoot(() => ({
  lives: createSignal(START_LIVES),
  score: createSignal(0),
  streak: createSignal(0),
  bestStreak: createSignal(0),
  chain: createSignal(0),
  depth: createSignal(0),
  defused: createSignal(0),
  booms: createSignal(0),
  shields: createSignal(0),
  kit: createSignal(0),
  detectorUntil: createSignal(0),
  doubleUntil: createSignal(0),
  zoneIndex: createSignal(0),
  zoneNumber: createSignal(1),
  hazard: createSignal<Hazard | null>(null),
  hazardUntil: createSignal(0),
  fuseIndex: createSignal(-1),
  fuseUntil: createSignal(0),
  fuseMs: createSignal(0),
  started: createSignal(false),
  best: createSignal(loadBest()),
  combo: createSignal(0),
  maxCombo: createSignal(0),
  feverUntil: createSignal(0),
  mutator: createSignal<Mutator | null>(null),
  mutatorUntil: createSignal(0),
  detonator: createSignal(0),
  detonatorCharge: createSignal(0),
  perks: createSignal<Record<PerkId, number>>(emptyPerks()),
  minelayerLeft: createSignal(0),
  minelayerMax: createSignal(0),
  minelayers: createSignal(0),
}));

function emptyPerks(): Record<PerkId, number> {
  return Object.fromEntries(PERKS.map((p) => [p.id, 0])) as Record<
    PerkId,
    number
  >;
}

let dead = false;
let deathReason = "";
let startedAt = 0;
let heatShown = 0;
let nextHazardAt = 0;
let lastHazard: HazardId | null = null;
let clusterRun = 0;
let clusterLeftToRoll = 0;
let zoneOrder: number[] = [];
let newBestShown = false;
let nextMutatorAt = 0;
let lastMutator: MutatorId | null = null;
let feverActive = false;
let defuseCount = 0;
let keyCount = 0;
let bootsLeft = 0;
let revivesLeft = 0;
const blown = new Set<number>();

function now(): number {
  return performance.now();
}

function heat(t = now()): number {
  if (!s.started[0]()) return 0;
  return Math.floor((t - startedAt) / HEAT_EVERY);
}

function zone(): Zone {
  const index = s.zoneIndex[0]();
  return index < 0 ? BOSS_ZONE : (ZONES[index] as Zone);
}

function perk(id: PerkId): number {
  return s.perks[0]()[id];
}

function mutatorIs(id: MutatorId): boolean {
  return s.mutator[0]()?.id === id;
}

function isFever(t = now()): boolean {
  return s.feverUntil[0]() > t;
}

export const landmines = {
  lives: s.lives[0],
  maxLives: MAX_LIVES,
  score: s.score[0],
  streak: s.streak[0],
  bestStreak: s.bestStreak[0],
  chain: s.chain[0],
  depth: s.depth[0],
  defused: s.defused[0],
  booms: s.booms[0],
  shields: s.shields[0],
  kit: s.kit[0],
  detectorUntil: s.detectorUntil[0],
  doubleUntil: s.doubleUntil[0],
  zone: (): Zone => zone(),
  zoneNumber: s.zoneNumber[0],
  zoneWords: ZONE_WORDS,
  hazard: s.hazard[0],
  hazardUntil: s.hazardUntil[0],
  fuseIndex: s.fuseIndex[0],
  fuseUntil: s.fuseUntil[0],
  fuseMs: s.fuseMs[0],
  started: s.started[0],
  best: s.best[0],
  heat: (): number => heat(),
  combo: s.combo[0],
  maxCombo: s.maxCombo[0],
  feverUntil: s.feverUntil[0],
  mutator: s.mutator[0],
  mutatorUntil: s.mutatorUntil[0],
  detonator: s.detonator[0],
  detonatorCharge: s.detonatorCharge[0],
  perks: s.perks[0],
  minelayerLeft: s.minelayerLeft[0],
  minelayerMax: s.minelayerMax[0],
};

/** per-key score multiplier from the key combo */
export function comboMultiplier(combo: number): number {
  if (combo >= 150) return 5;
  if (combo >= 100) return 4;
  if (combo >= 50) return 3;
  if (combo >= 25) return 2;
  if (combo >= 10) return 1.5;
  return 1;
}

/** clean-word streak multiplier */
export function streakMultiplier(streak: number): number {
  if (streak >= 50) return 5;
  if (streak >= 35) return 4;
  if (streak >= 20) return 3;
  if (streak >= 10) return 2;
  if (streak >= 5) return 1.5;
  return 1;
}

function chainMultiplier(chain: number): number {
  return Math.min(4, 1 + chain * 0.25);
}

export function gradeFor(score: number): string {
  if (score >= 300000) return "S+";
  if (score >= 150000) return "S";
  if (score >= 60000) return "A";
  if (score >= 25000) return "B";
  if (score >= 8000) return "C";
  return "D";
}

export function getLandminesBest(): number {
  return loadBest();
}

function shuffledZones(first: boolean): number[] {
  const rest = ZONES.map((_, i) => i).filter((i) => i !== 0);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j] as number, rest[i] as number];
  }
  return first ? [0, ...rest] : rest;
}

export function resetLandmines(): void {
  dead = false;
  deathReason = "";
  startedAt = 0;
  heatShown = 0;
  nextHazardAt = 0;
  lastHazard = null;
  clusterRun = 0;
  clusterLeftToRoll = 0;
  newBestShown = false;
  blown.clear();
  zoneOrder = shuffledZones(true);
  s.lives[1](START_LIVES);
  s.score[1](0);
  s.streak[1](0);
  s.bestStreak[1](0);
  s.chain[1](0);
  s.depth[1](0);
  s.defused[1](0);
  s.booms[1](0);
  s.shields[1](0);
  s.kit[1](0);
  s.detectorUntil[1](0);
  s.doubleUntil[1](0);
  s.zoneIndex[1](zoneOrder.shift() ?? 0);
  s.zoneNumber[1](1);
  s.hazard[1](null);
  s.hazardUntil[1](0);
  s.fuseIndex[1](-1);
  s.fuseUntil[1](0);
  s.fuseMs[1](0);
  s.started[1](false);
  s.best[1](loadBest());
  s.combo[1](0);
  s.maxCombo[1](0);
  s.feverUntil[1](0);
  s.mutator[1](null);
  s.mutatorUntil[1](0);
  s.detonator[1](0);
  s.detonatorCharge[1](0);
  s.perks[1](emptyPerks());
  s.minelayerLeft[1](0);
  s.minelayerMax[1](0);
  s.minelayers[1](0);
  nextMutatorAt = 0;
  lastMutator = null;
  feverActive = false;
  defuseCount = 0;
  keyCount = 0;
  bootsLeft = 0;
  revivesLeft = 0;
}

function start(): void {
  s.started[1](true);
  startedAt = now();
  nextHazardAt = startedAt + FIRST_HAZARD;
  nextMutatorAt = startedAt + FIRST_MUTATOR;
}

function addDetonator(amount: number): void {
  const before = s.detonator[0]();
  if (before >= 100) return;
  const next = Math.min(100, before + amount);
  s.detonator[1](next);
  if (next >= 100) {
    s.detonatorCharge[1](0);
    landminesEvent.dispatch({ type: "detonatorReady" });
  }
}

/** a perk at random (that isn't maxed) */
function grantPerk(): void {
  const options = PERKS.filter((p) => perk(p.id) < p.max);
  const chosen = options[Math.floor(Math.random() * options.length)];
  if (!chosen) return;
  s.perks[1]({ ...s.perks[0](), [chosen.id]: perk(chosen.id) + 1 });
  if (chosen.id === "secondwind") revivesLeft++;
  if (chosen.id === "boots") bootsLeft = perk("boots");
  landminesEvent.dispatch({ type: "perk", perk: chosen });
}

function live(): boolean {
  return !dead && isTestActive();
}

function addScore(base: number): void {
  const t = now();
  const amount = Math.round(
    base *
      (s.doubleUntil[0]() > t ? 2 : 1) *
      (mutatorIs("frenzy") ? 3 : 1) *
      (isFever(t) ? 2 : 1),
  );
  const score = s.score[0]() + amount;
  s.score[1](score);
  if (score > s.best[0]()) {
    s.best[1](score);
    saveBest(score);
    if (!newBestShown && loadBest() > 0 && score > 2000) {
      newBestShown = true;
      landminesEvent.dispatch({ type: "newBest", score });
    }
  }
}

function weighted<T>(entries: [T, number][]): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [value, w] of entries) {
    roll -= w;
    if (roll <= 0) return value;
  }
  return (entries[0] as [T, number])[0];
}

/**
 * What goes on an upcoming word. The HUD calls this once per word as it
 * comes into view. Returns undefined for a safe word.
 */
export function rollMark(): Mark | undefined {
  const z = zone();
  // a short runway at the start of every run
  if (s.depth[0]() < 4) return undefined;
  if (clusterLeftToRoll > 0) {
    clusterLeftToRoll--;
    return "cluster";
  }
  const density = Math.min(
    0.75,
    z.density + heat() * 0.05 + (mutatorIs("minefield_plus") ? 0.25 : 0),
  );
  const lootChance =
    (z.rule === "vault" ? 0.1 : 0.03) *
    (1 + perk("scavenger") * 0.5) *
    (mutatorIs("magnet") ? 2.5 : 1);
  if (Math.random() < lootChance) return rollPickup();
  if (Math.random() > density) return undefined;
  if (mutatorIs("gold_rush")) return "gold";

  switch (z.rule) {
    case "fuses":
      return Math.random() < 0.85 ? "fuse" : "nuke";
    case "nukes":
      return weighted<MineKind>([
        ["nuke", 45],
        ["mine", 35],
        ["fuse", 20],
      ]);
    case "clusters":
      if (Math.random() < 0.55) {
        clusterLeftToRoll = 2;
        return "cluster";
      }
      break;
    case "vault":
      return weighted<MineKind>([
        ["gold", 55],
        ["mine", 25],
        ["mystery", 20],
      ]);
    default:
      break;
  }
  const kind = weighted<MineKind>([
    ["mine", 50],
    ["fuse", 18],
    ["mystery", 10],
    ["gold", 7],
    ["nuke", 5 + heat() * 2],
    ["cluster", 10],
  ]);
  if (kind === "cluster") clusterLeftToRoll = 2;
  return kind;
}

export function rollPickup(): PickupKind {
  return weighted<PickupKind>([
    ["shield", 16],
    ["kit", 16],
    ["detector", 22],
    ["double", 30],
    ["heart", s.lives[0]() <= 1 ? 8 : 3],
  ]);
}

/** a mystery word reached: what was it really (undefined = a dud) */
export function resolveMystery(): Mark | undefined {
  const roll = weighted<Mark | "dud">([
    ["mine", 30],
    ["nuke", 10],
    ["fuse", 14],
    ["gold", 10],
    ["shield", 8],
    ["kit", 6],
    ["double", 6],
    ["heart", 4],
    ["dud", 12],
  ]);
  return roll === "dud" ? undefined : roll;
}

/** how long a fuse word gives you */
export function fuseMsFor(letters: number): number {
  const z = zone();
  return (
    (1100 + letters * 200) *
    (z.rule === "fuses" ? 1.1 : 1) *
    (1 + perk("steady") * 0.2) *
    (mutatorIs("bullet_time") ? 2 : 1) *
    Math.max(0.5, 0.92 ** heat())
  );
}

/** the HUD reached a fuse word: start its timer */
export function landminesLightFuse(index: number, letters: number): void {
  if (!live()) return;
  if (!s.started[0]()) start();
  const ms = fuseMsFor(letters);
  const until = now() + ms;
  s.fuseIndex[1](index);
  s.fuseUntil[1](until);
  s.fuseMs[1](ms);
  landminesEvent.dispatch({ type: "fuse", index, until, ms });
}

function clearFuse(): void {
  s.fuseIndex[1](-1);
  s.fuseUntil[1](0);
}

/**
 * Blow up a word. Returns true when that killed you.
 */
function detonate(kind: MineKind, index: number, word: string): boolean {
  if (blown.has(index)) return false;
  blown.add(index);
  if (s.fuseIndex[0]() === index) clearFuse();
  clusterRun = 0;

  if (s.shields[0]() > 0 || bootsLeft > 0) {
    if (s.shields[0]() > 0) s.shields[1](s.shields[0]() - 1);
    else bootsLeft--;
    landminesEvent.dispatch({ type: "blocked", kind, index });
    return false;
  }
  if (Math.random() < perk("clover") * 0.1) {
    landminesEvent.dispatch({ type: "dud", index });
    return false;
  }
  if (perk("pyro") > 0 || mutatorIs("big_boom")) {
    addScore(500 * Math.max(1, perk("pyro")));
    addDetonator(15 * perk("pyro"));
  }

  const lost = kind === "nuke" ? 2 : 1;
  const lives = Math.max(0, s.lives[0]() - lost);
  s.lives[1](lives);
  s.booms[1](s.booms[0]() + 1);
  s.chain[1](0);
  breakCombo();
  const streak = s.streak[0]();
  s.streak[1](0);
  if (streak >= 5) landminesEvent.dispatch({ type: "streakLost", streak });
  landminesEvent.dispatch({ type: "boom", kind, index, lost, lives });

  // shrapnel arms the words right after the blast
  if (Math.random() < 0.5) {
    landminesEvent.dispatch({
      type: "shrapnel",
      count: 1 + Math.floor(Math.random() * 2),
      after: index,
    });
  }

  if (lives <= 0 && revivesLeft > 0) {
    revivesLeft--;
    s.lives[1](1);
    landminesEvent.dispatch({ type: "revive" });
    return false;
  }
  if (lives <= 0) {
    dead = true;
    deathReason = `blown up by a ${MINES[kind].label === "?" ? "mystery" : MINES[kind].label} on "${word}"`;
    landminesEvent.dispatch({ type: "dead" });
    return true;
  }
  return false;
}

/**
 * Every key. `mark` is what's on the word you're typing in.
 * Returns true when you died.
 */
export function landminesKey(
  correct: boolean,
  index: number,
  mark: Mark | undefined,
  word: string,
): boolean {
  if (!live()) return false;
  if (!s.started[0]()) start();
  const t = now();
  if (correct) {
    keyCount++;
    const combo = s.combo[0]() + 1;
    s.combo[1](combo);
    if (combo > s.maxCombo[0]()) s.maxCombo[1](combo);
    const tier = COMBO_TIERS.find((it) => it.at === combo);
    const legendary = combo > 150 && combo % 50 === 0;
    if (tier || legendary) {
      landminesEvent.dispatch({
        type: "combo",
        combo,
        name: tier?.name ?? `LEGENDARY x${combo}`,
      });
    }
    if (combo % FEVER_AT === 0) {
      const until =
        // a fresh fever: it doesn't stack on top of the old one
        Math.max(s.feverUntil[0](), t + FEVER_MS + perk("adrenaline") * 3000);
      s.feverUntil[1](until);
      feverActive = true;
      landminesEvent.dispatch({ type: "fever", until });
    }
    addScore(5 * comboMultiplier(combo) * streakMultiplier(s.streak[0]()));
    addDetonator(0.08);
    if (mutatorIs("jackpot") && keyCount % 7 === 0) {
      const points = 77 * comboMultiplier(combo);
      addScore(points);
      landminesEvent.dispatch({ type: "jackpot", points });
    }
    // detonator: type clean keys to fire it
    if (s.detonator[0]() >= 100) {
      const charge = s.detonatorCharge[0]() + 1;
      s.detonatorCharge[1](charge);
      if (charge >= DETONATOR_KEYS) {
        s.detonator[1](0);
        s.detonatorCharge[1](0);
        landminesEvent.dispatch({ type: "detonate", level: s.zoneNumber[0]() });
      }
    }
    return false;
  }
  breakCombo();
  if (s.detonatorCharge[0]() > 0) s.detonatorCharge[1](0);
  if (!isMine(mark) || blown.has(index)) return false;
  // fuse mines only care about the clock
  if (mark === "fuse") return false;
  const kit = s.kit[0]();
  if (kit > 0) {
    s.kit[1](kit - 1);
    blown.add(index);
    landminesEvent.dispatch({
      type: "saved",
      kind: mark,
      index,
      left: kit - 1,
    });
    return false;
  }
  return detonate(mark, index, word);
}

/** words that went off with another blast (cluster packs): no extra life */
export function landminesChainBlast(indices: number[]): void {
  for (const i of indices) blown.add(i);
}

/** a word was finished. returns true when that killed you */
export function landminesWord(
  index: number,
  mark: Mark | undefined,
  clean: boolean,
): boolean {
  if (!live()) return false;
  if (!s.started[0]()) start();
  const t = now();

  // depth and zones
  const depth = s.depth[0]() + 1;
  s.depth[1](depth);
  if (depth % ZONE_WORDS === 0) nextZone();

  // streak
  if (clean) {
    const streak = s.streak[0]() + 1;
    s.streak[1](streak);
    if (streak > s.bestStreak[0]()) s.bestStreak[1](streak);
    const tier = STREAK_TIERS.find((it) => it.at === streak);
    const legendary = streak > 100 && streak % 50 === 0;
    if (tier || legendary) {
      landminesEvent.dispatch({
        type: "streak",
        streak,
        name: tier?.name ?? `LEGENDARY x${streak}`,
      });
    }
    addScore(40 * streakMultiplier(streak));
    addDetonator(0.5);
  } else if (s.streak[0]() > 0) {
    const streak = s.streak[0]();
    s.streak[1](0);
    if (streak >= 5) landminesEvent.dispatch({ type: "streakLost", streak });
  }

  if (mark === undefined) {
    clusterRun = 0;
    return false;
  }

  if (!isMine(mark)) {
    clusterRun = 0;
    if (clean) collect(mark, index, t);
    else landminesEvent.dispatch({ type: "dropped", kind: mark, index });
    return false;
  }

  if (blown.has(index)) {
    clusterRun = 0;
    return false;
  }

  if (mark === "fuse" && s.fuseIndex[0]() === index) {
    const left = (s.fuseUntil[0]() - t) / s.fuseMs[0]();
    clearFuse();
    defuse(mark, index, left < CLUTCH_PCT);
    return false;
  }

  if (clean) {
    defuse(mark, index, false);
    if (mark === "cluster") {
      clusterRun++;
      if (clusterRun >= 3) {
        clusterRun = 0;
        const points = Math.round(1000 * chainMultiplier(s.chain[0]()));
        addScore(points);
        landminesEvent.dispatch({ type: "clusterCleared", points });
      }
    } else {
      clusterRun = 0;
    }
  } else {
    clusterRun = 0;
  }
  return false;
}

function breakCombo(): void {
  const combo = s.combo[0]();
  if (combo === 0) return;
  s.combo[1](0);
  if (combo >= 10) landminesEvent.dispatch({ type: "comboLost", combo });
}

/** the detonator hit these mines: points, no lives */
export function landminesFieldCleared(indices: number[]): void {
  if (!live()) return;
  for (const i of indices) blown.add(i);
  const points = indices.length * 300 * s.zoneNumber[0]();
  addScore(points);
  if (zone().rule === "boss") minelayerDamage(indices.length);
  landminesEvent.dispatch({
    type: "fieldCleared",
    count: indices.length,
    points,
  });
}

/** domino: the next mine got defused for free */
export function landminesDominoDefuse(index: number, kind: MineKind): void {
  if (!live() || blown.has(index)) return;
  blown.add(index);
  defuse(kind, index, false);
}

function minelayerDamage(amount: number): void {
  const left = s.minelayerLeft[0]();
  if (left <= 0) return;
  const next = Math.max(0, left - amount);
  s.minelayerLeft[1](next);
  landminesEvent.dispatch({
    type: "minelayerHit",
    left: next,
    max: s.minelayerMax[0](),
  });
  if (next === 0) {
    const points = 5000 * s.zoneNumber[0]();
    addScore(points);
    s.minelayers[1](s.minelayers[0]() + 1);
    s.lives[1](Math.min(MAX_LIVES, s.lives[0]() + 1));
    landminesEvent.dispatch({ type: "minelayerDown", points });
    grantPerk();
  }
}

function defuse(kind: MineKind, index: number, clutch: boolean): void {
  const chain = s.chain[0]() + 1;
  s.chain[1](chain);
  s.defused[1](s.defused[0]() + 1);
  const golden = s.hazard[0]()?.id === "golden" ? 3 : 1;
  defuseCount++;
  const mega = mutatorIs("crit_defuse") && defuseCount % 3 === 0;
  const points = Math.round(
    DEFUSE_POINTS[kind] *
      chainMultiplier(chain) *
      streakMultiplier(s.streak[0]()) *
      golden *
      (clutch ? 2 : 1) *
      (mega ? 5 : 1) *
      (1 + perk("demo") * 0.25),
  );
  addScore(points);
  addDetonator(kind === "nuke" ? 20 : 4);
  if (mega) landminesEvent.dispatch({ type: "mega", points });
  if (zone().rule === "boss") minelayerDamage(1);
  landminesEvent.dispatch({
    type: "defused",
    kind,
    index,
    points,
    chain,
    clutch,
  });
}

function collect(kind: PickupKind, index: number, t: number): void {
  switch (kind) {
    case "shield":
      s.shields[1](Math.min(3, s.shields[0]() + 1));
      break;
    case "kit":
      s.kit[1](s.kit[0]() + KIT_CHARGES + perk("kitpro"));
      break;
    case "detector":
      s.detectorUntil[1](Math.max(s.detectorUntil[0](), t) + DETECTOR_MS);
      break;
    case "heart":
      s.lives[1](Math.min(MAX_LIVES, s.lives[0]() + 1));
      break;
    case "double":
      s.doubleUntil[1](Math.max(s.doubleUntil[0](), t) + DOUBLE_MS);
      break;
  }
  addScore(150);
  landminesEvent.dispatch({ type: "pickup", kind, index });
}

function nextZone(): void {
  const leaving = zone();
  if (leaving.rule === "boss" && s.minelayerLeft[0]() > 0) {
    s.minelayerLeft[1](0);
    landminesEvent.dispatch({ type: "minelayerEscaped" });
  }
  if ((s.zoneNumber[0]() + 1) % 4 === 0) {
    clusterLeftToRoll = 0;
    s.zoneIndex[1](-1);
    const number = s.zoneNumber[0]() + 1;
    s.zoneNumber[1](number);
    finishZoneChange(number);
    return;
  }
  if (zoneOrder.length === 0) zoneOrder = shuffledZones(false);
  let next = zoneOrder.shift() ?? 0;
  if (next === s.zoneIndex[0]() && zoneOrder.length > 0) {
    zoneOrder.push(next);
    next = zoneOrder.shift() ?? 0;
  }
  clusterLeftToRoll = 0;
  s.zoneIndex[1](next);
  const number = s.zoneNumber[0]() + 1;
  s.zoneNumber[1](number);
  finishZoneChange(number);
}

function finishZoneChange(number: number): void {
  addScore(500 * number);
  bootsLeft = number % 2 === 0 ? perk("boots") : 0;
  if (perk("radar") > 0) {
    s.detectorUntil[1](
      Math.max(s.detectorUntil[0](), now()) + 6000 * perk("radar"),
    );
  }
  if (zone().rule === "boss") {
    const max = 8 + s.minelayers[0]() * 3;
    s.minelayerMax[1](max);
    s.minelayerLeft[1](max);
  }
  landminesEvent.dispatch({ type: "zone", zone: zone(), number });
  grantPerk();
}

function startHazard(t: number): void {
  const options = HAZARDS.filter((h) => h.id !== lastHazard);
  // good ones are rarer
  const hazard = weighted<Hazard>(
    options.map((h) => [h, h.good ? 0.6 : 1] as [Hazard, number]),
  );
  lastHazard = hazard.id;
  const until = t + HAZARD_MS;
  s.hazard[1](hazard);
  s.hazardUntil[1](until);
  landminesEvent.dispatch({ type: "hazard", hazard, until });
}

/** every 50ms. returns true when you died */
export function landminesTick(word: string): boolean {
  if (!live() || !s.started[0]()) return false;
  const t = now();

  const level = heat(t);
  if (level > heatShown) {
    heatShown = level;
    landminesEvent.dispatch({ type: "heat", level });
  }

  if (feverActive && !isFever(t)) {
    feverActive = false;
    landminesEvent.dispatch({ type: "feverEnd" });
  }

  const mutator = s.mutator[0]();
  if (mutator && t >= s.mutatorUntil[0]()) {
    s.mutator[1](null);
    nextMutatorAt = t + 400;
    landminesEvent.dispatch({ type: "mutatorEnd", mutator });
  } else if (!mutator && t >= nextMutatorAt) {
    const options = MUTATORS.filter((m) => m.id !== lastMutator);
    const next = options[Math.floor(Math.random() * options.length)] as Mutator;
    lastMutator = next.id;
    const until = t + MUTATOR_MS;
    s.mutator[1](next);
    s.mutatorUntil[1](until);
    nextMutatorAt = t + MUTATOR_EVERY;
    landminesEvent.dispatch({ type: "mutator", mutator: next, until });
  }

  const hazard = s.hazard[0]();
  if (hazard && t >= s.hazardUntil[0]()) {
    s.hazard[1](null);
    nextHazardAt = mutatorIs("hazard_storm")
      ? t + 300
      : t + HAZARD_GAP_MIN + Math.random() * (HAZARD_GAP_MAX - HAZARD_GAP_MIN);
    landminesEvent.dispatch({ type: "hazardEnd", hazard });
  } else if (!hazard && t >= nextHazardAt) {
    startHazard(t);
  }

  const fuse = s.fuseIndex[0]();
  if (fuse >= 0 && t >= s.fuseUntil[0]()) {
    return detonate("fuse", fuse, word);
  }
  return false;
}

export function getLandminesDeathReason(): string {
  return deathReason === "" ? "blown up" : deathReason;
}

export function getLandminesResultContent(): string {
  const score = s.score[0]();
  return `grade ${gradeFor(score)}, score ${score}, ${s.depth[0]()}m deep, zone ${s.zoneNumber[0]()}, ${s.defused[0]()} defused, ${s.booms[0]()} booms, ${s.minelayers[0]()} minelayers, max combo ${s.maxCombo[0]()}`;
}
