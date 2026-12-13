import { createRoot, createSignal } from "solid-js";

import { createEvent } from "../../../hooks/createEvent";
import { isTestActive } from "../state";

/**
 * Boss fight game mode (runs on the boss_fight funbox).
 *
 * - correct keys hit the boss, scaled by combo, fever, frenzy and relics
 * - typos chip your hp and reset the combo (unless insured)
 * - bosses telegraph attacks (single swings or barrages): type clean keys
 *   before the charge ends to block and counter, fast blocks are perfect
 * - golden power words in the text trigger bombs, heals, freezes, frenzy, gold
 * - every kill drops a random relic, relics stack for the rest of the run
 * - 50 combo starts FEVER: double damage and score
 *
 * Engine only: no DOM, no input imports. The HUD feeds it input and ticks.
 */

export type BossGimmick =
  | "none"
  | "heal"
  | "rage"
  | "blur"
  | "shield"
  | "drain"
  | "barrage"
  | "jam"
  | "tank";
export type BossChaos = "none" | "quake" | "dizzy" | "bsod";

export type BossLines = {
  spawn: string[];
  typo: string[];
  attack: string[];
  hurt: string[];
  death: string[];
};

export type BossDef = {
  name: string;
  title: string;
  gimmick: BossGimmick;
  gimmickText: string;
  chaos: BossChaos;
  color: string;
  shape:
    | "keycap"
    | "backspace"
    | "kraken"
    | "spike"
    | "crown"
    | "bubble"
    | "triad"
    | "monitor"
    | "spacebar";
  attackEveryMs: number;
  chargeMs: number;
  attackDamage: number;
  blockKeys: number;
  lines: BossLines;
};

export const BOSSES: BossDef[] = [
  {
    name: "Sir Fat Finger",
    title: "the warm-up",
    gimmick: "none",
    gimmickText: "no tricks, just big hands",
    chaos: "none",
    color: "#c98a4b",
    shape: "keycap",
    attackEveryMs: 9000,
    chargeMs: 3500,
    attackDamage: 18,
    blockKeys: 10,
    lines: {
      spawn: ["i press two keys at once. always.", "en garde, small hands"],
      typo: ["ha! fat fingered it", "that one was mine", "oops! all typos"],
      attack: ["FINGER GUNS", "incoming smudge!", "BIG PRESS"],
      hurt: ["my knuckles!", "okay that stung", "rude"],
      death: ["tell my thumbs... i loved them"],
    },
  },
  {
    name: "The Backspace",
    title: "eater of progress",
    gimmick: "heal",
    gimmickText: "heals 15% when its attacks land",
    chaos: "none",
    color: "#8f7fc0",
    shape: "backspace",
    attackEveryMs: 8000,
    chargeMs: 3200,
    attackDamage: 20,
    blockKeys: 12,
    lines: {
      spawn: ["everything you type, i undo", "ctrl+z is my love language"],
      typo: ["delete that", "erased.", "back to the start"],
      attack: ["UNDO!", "gimme that progress", "DELETE"],
      hurt: ["you can't delete ME", "hey i was using that hp"],
      death: ["ctrl... z... please..."],
    },
  },
  {
    name: "Caps Lock Kraken",
    title: "LOUD AND ANGRY",
    gimmick: "rage",
    gimmickText: "below half hp it attacks way faster",
    chaos: "quake",
    color: "#5f93b8",
    shape: "kraken",
    attackEveryMs: 8000,
    chargeMs: 3000,
    attackDamage: 22,
    blockKeys: 12,
    lines: {
      spawn: ["WHY IS EVERYONE WHISPERING", "I AM THE KRAKEN. HELLO."],
      typo: ["LOL", "NICE ONE (NOT)", "TYPO DETECTED"],
      attack: ["TENTACLE SLAM", "FEEL THE QUAKE", "SHIFT HAPPENS"],
      hurt: ["OW. LOUDLY.", "THAT WAS RUDE", "STOP IT"],
      death: ["i'll... use lowercase... next time..."],
    },
  },
  {
    name: "Autocorrect",
    title: "ducking menace",
    gimmick: "drain",
    gimmickText: "its hits steal your overdrive and heal it",
    chaos: "none",
    color: "#5fa88a",
    shape: "bubble",
    attackEveryMs: 7500,
    chargeMs: 3000,
    attackDamage: 22,
    blockKeys: 12,
    lines: {
      spawn: ["did you mean: lose?", "i know what you meant. i don't care"],
      typo: ["fixed it for you :)", "did you mean that?", "corrected."],
      attack: ["DID YOU MEAN", "AUTO REPLACE", "SUGGESTION!"],
      hurt: ["that's not a word!", "ducking hurt"],
      death: ["did you mean... defeat..."],
    },
  },
  {
    name: "The Lag Spike",
    title: "now you see it",
    gimmick: "blur",
    gimmickText: "blurs your words while it charges",
    chaos: "none",
    color: "#b8a24a",
    shape: "spike",
    attackEveryMs: 7500,
    chargeMs: 3200,
    attackDamage: 22,
    blockKeys: 12,
    lines: {
      spawn: ["your ping is my playground", "buffering... your doom"],
      typo: ["packet lost lol", "desync!", "rubber banded"],
      attack: ["999 MS", "FRAME DROP", "connection unstable"],
      hurt: ["that hit... registered?", "lag compensation pls"],
      death: ["disconnected from server"],
    },
  },
  {
    name: "Ctrl Alt Delete",
    title: "three keys, one goal",
    gimmick: "barrage",
    gimmickText: "every attack is a 4 hit barrage",
    chaos: "none",
    color: "#7a8fb8",
    shape: "triad",
    attackEveryMs: 7000,
    chargeMs: 2800,
    attackDamage: 24,
    blockKeys: 12,
    lines: {
      spawn: ["have you tried turning it off", "three of us. one of you."],
      typo: ["end task: you", "not responding lol", "force quit"],
      attack: ["CTRL", "ALT", "DELETE"],
      hurt: ["task manager!!", "we're crashing"],
      death: ["shutting... down..."],
    },
  },
  {
    name: "The Blue Screen",
    title: "fatal exception",
    gimmick: "jam",
    gimmickText: "its hits jam your combo damage for 4s",
    chaos: "bsod",
    color: "#3f7fd0",
    shape: "monitor",
    attackEveryMs: 7000,
    chargeMs: 2800,
    attackDamage: 26,
    blockKeys: 13,
    lines: {
      spawn: [":( your pc ran into a problem", "collecting error info... 0%"],
      typo: ["stop code: you", "page fault", "irql not less or equal"],
      attack: ["FATAL ERROR", "SYSTEM HALTED", "0x0000DEAD"],
      hurt: ["dumping memory...", "restarting in 5..."],
      death: ["your pc will restart now"],
    },
  },
  {
    name: "Spacebar Titan",
    title: "the biggest key",
    gimmick: "tank",
    gimmickText: "60% more hp, hits like a truck",
    chaos: "quake",
    color: "#a98a6b",
    shape: "spacebar",
    attackEveryMs: 9000,
    chargeMs: 3400,
    attackDamage: 38,
    blockKeys: 16,
    lines: {
      spawn: ["you press me more than anyone", "THUNK."],
      typo: [
        "you missed me? i'm HUGE",
        "thunk thunk",
        "between words, as always",
      ],
      attack: ["SPACE SLAM", "THUUUNK", "FULL WIDTH"],
      hurt: ["my stabilizers!", "stop pressing me"],
      death: ["the space... between us..."],
    },
  },
  {
    name: "Lord Typo",
    title: "the final draft",
    gimmick: "shield",
    gimmickText: "shielded until you hit a 15 combo",
    chaos: "dizzy",
    color: "#c9594b",
    shape: "crown",
    attackEveryMs: 7000,
    chargeMs: 2800,
    attackDamage: 26,
    blockKeys: 14,
    lines: {
      spawn: [
        "kneel before your misteaks",
        "i am the reason spellcheck exists",
      ],
      typo: ["a fine typo, peasant", "teh perfect error", "my kingdom grows"],
      attack: ["ROYAL DECREE", "BY MY CROWN", "DIZZY DIZZY"],
      hurt: ["a scratch on the crown!", "guards! GUARDS!"],
      death: ["the final draft... is yours"],
    },
  },
];

export type RelicId =
  | "sharp"
  | "vampire"
  | "thick"
  | "lucky"
  | "insurance"
  | "counter"
  | "greed"
  | "secondWind"
  | "feather"
  | "hourglass";

export type RelicDef = {
  id: RelicId;
  name: string;
  text: string;
  icon: string;
  max: number;
};

export const RELICS: RelicDef[] = [
  {
    id: "sharp",
    name: "Sharp Keys",
    text: "+25% damage",
    icon: "fa-fist-raised",
    max: 4,
  },
  {
    id: "vampire",
    name: "Vampire Fangs",
    text: "heal 1 hp every 20 clean keys",
    icon: "fa-tint",
    max: 3,
  },
  {
    id: "thick",
    name: "Thick Skin",
    text: "take 20% less damage",
    icon: "fa-user-shield",
    max: 3,
  },
  {
    id: "lucky",
    name: "Lucky Fingers",
    text: "crits 2 keys sooner",
    icon: "fa-dice",
    max: 3,
  },
  {
    id: "insurance",
    name: "Combo Insurance",
    text: "1 typo per boss won't break your combo",
    icon: "fa-umbrella",
    max: 3,
  },
  {
    id: "counter",
    name: "Counter Punch",
    text: "blocks hit back twice as hard",
    icon: "fa-reply",
    max: 3,
  },
  {
    id: "greed",
    name: "Golden Keyboard",
    text: "+50% score",
    icon: "fa-coins",
    max: 4,
  },
  {
    id: "secondWind",
    name: "Second Wind",
    text: "survive one killing blow",
    icon: "fa-heartbeat",
    max: 2,
  },
  {
    id: "feather",
    name: "Feather Touch",
    text: "blocks need 2 fewer keys",
    icon: "fa-feather-alt",
    max: 3,
  },
  {
    id: "hourglass",
    name: "Hourglass",
    text: "boss attacks charge 20% slower",
    icon: "fa-hourglass-start",
    max: 3,
  },
];

export type PowerKind =
  | "bomb"
  | "heal"
  | "freeze"
  | "frenzy"
  | "gold"
  | "chest";

export const POWER_WORDS: Record<
  PowerKind,
  { label: string; text: string; color: string }
> = {
  bomb: {
    label: "bomb",
    text: "good! blows up 12% of the boss's hp, breaks shields",
    color: "#ff6a3d",
  },
  heal: { label: "heal", text: "+12 hp", color: "#ff7eb6" },
  freeze: {
    label: "freeze",
    text: "cancels the attack, boss frozen 8s",
    color: "#5fd4ff",
  },
  frenzy: { label: "frenzy", text: "double damage for 6s", color: "#c6f25f" },
  gold: { label: "gold", text: "+1000 score", color: "#f2b63a" },
  chest: {
    label: "chest",
    text: "a random loot roll: relic, heal, nuke, fever...",
    color: "#b98cff",
  },
};

/** what a treasure chest word can roll */
export const CHEST_LOOT = [
  "RELIC",
  "+20 HP",
  "NUKE",
  "INSTANT FEVER",
  "FULL OVERDRIVE",
  "+3000",
] as const;
export type ChestLoot = (typeof CHEST_LOOT)[number];

export type BountyKind = "clean" | "speed" | "block" | "power" | "untouched";
export type BountyReward = "heal" | "nuke" | "overdrive" | "score" | "relic";

export type Bounty = {
  kind: BountyKind;
  name: string;
  text: string;
  goal: number;
  progress: number;
  until: number;
  reward: BountyReward;
  rewardText: string;
};

const BOUNTY_DEFS: Record<
  BountyKind,
  { name: string; text: (goal: number) => string; goal: number; ms: number }
> = {
  clean: {
    name: "CLEAN STREAK",
    text: (g) => `${g} keys in a row, no typos`,
    goal: 30,
    ms: 14000,
  },
  speed: {
    name: "SPEED TRIAL",
    text: (g) => `${g} correct keys before time runs out`,
    goal: 32,
    ms: 8000,
  },
  block: {
    name: "STOP THAT HIT",
    text: () => "block the next attack",
    goal: 1,
    ms: 16000,
  },
  power: {
    name: "POWER HUNGRY",
    text: (g) => `type ${g} power words`,
    goal: 2,
    ms: 15000,
  },
  untouched: {
    name: "UNTOUCHABLE",
    text: () => "don't take a single point of damage",
    goal: 1,
    ms: 10000,
  },
};

const BOUNTY_REWARDS: Record<BountyReward, string> = {
  heal: "+15 hp",
  nuke: "15% boss hp nuke",
  overdrive: "full overdrive",
  score: "big score",
  relic: "a free relic",
};

export type MutatorId =
  | "crit_storm"
  | "big_head"
  | "gold_rush"
  | "double_trouble"
  | "bullet_time"
  | "disco"
  | "meteor_shower"
  | "earthquake"
  | "glass_cannon"
  | "jackpot"
  | "berserk"
  | "combo_lock"
  | "low_gravity"
  | "overclock";

export type MutatorDef = { id: MutatorId; name: string; text: string };

/** chaos events: back to back every 8s from 1.5s in. each one has a payoff */
export const MUTATORS: MutatorDef[] = [
  { id: "crit_storm", name: "CRIT STORM", text: "every 5th key crits" },
  {
    id: "big_head",
    name: "BIG HEAD",
    text: "the boss is huge. 2x damage to it",
  },
  { id: "gold_rush", name: "GOLD RUSH", text: "3x score" },
  {
    id: "double_trouble",
    name: "DOUBLE TROUBLE",
    text: "boss attacks 2x faster, you hit 2x harder",
  },
  {
    id: "bullet_time",
    name: "BULLET TIME",
    text: "attacks charge 2x slower, easy perfects",
  },
  { id: "disco", name: "DISCO INFERNO", text: "the page parties. 2x score" },
  {
    id: "meteor_shower",
    name: "METEOR SHOWER",
    text: "every key drops a meteor on the boss",
  },
  {
    id: "earthquake",
    name: "EARTHQUAKE",
    text: "everything shakes. 1.5x damage",
  },
  { id: "glass_cannon", name: "GLASS CANNON", text: "you hit 3x. you take 2x" },
  { id: "jackpot", name: "JACKPOT", text: "every 7th key pays out" },
  {
    id: "berserk",
    name: "BERSERK",
    text: "2x damage both ways, faster attacks",
  },
  {
    id: "combo_lock",
    name: "COMBO LOCK",
    text: "typos can't break your combo, but they hurt 2x",
  },
  {
    id: "low_gravity",
    name: "LOW GRAVITY",
    text: "everything floats. overdrive fills faster",
  },
  { id: "overclock", name: "OVERCLOCK", text: "overdrive fills 3x faster" },
];

export const COMBO_TIERS: { at: number; name: string }[] = [
  { at: 5, name: "nice" },
  { at: 10, name: "great" },
  { at: 20, name: "FEVER" },
  { at: 30, name: "insane" },
  { at: 50, name: "GODLIKE" },
  { at: 75, name: "UNSTOPPABLE" },
  { at: 100, name: "TYPING DEITY" },
];

const PLAYER_MAX_HP = 100;
const BASE_BOSS_HP = 600;
const BOSS_HP_SCALE = 1.45;
const BASE_KEY_DAMAGE = 1.4;
const CRIT_EVERY = 10;
const CRIT_MULT = 4;
const HEAL_ON_KILL = 12;

/** kills heal less every loop */
export function killHeal(level: number): number {
  return Math.max(3, HEAL_ON_KILL - loopOf(level) * 4);
}
const FIRST_ATTACK_DELAY = 4500;
const SHIELD_BREAK_COMBO = 15;
const SHIELD_REDUCTION = 0.2;
const COUNTER_DAMAGE = 0.08;
const FEVER_AT = 20;
const FEVER_MS = 8000;
const FRENZY_MS = 6000;
const FREEZE_MS = 8000;
const JAM_MS = 4000;
const PERFECT_BLOCK = 0.5; // block within the first half of the charge
const BARRAGE_HITS = 3;
const BARRAGE_CHARGE_MS = 1500;
const BARRAGE_KEYS = 5;
const BEST_KEY = "giraffetype-bossfight-best";
export const ULT_KEYS = 10;
const ULT_DAMAGE = 0.2;
const FIRST_MUTATOR = 1500;
const MUTATOR_EVERY = 8000;
// back to back: there is always a mutator running
const MUTATOR_MS = 8000;
const STREAK_WINDOW = 25000;
const FIRST_BOUNTY = 9000;
const BOUNTY_GAP = 13000;
const FIRST_WAVE = 18000;
const WAVE_GAP = 30000;
const MINION_BITE_MS = 2500;
/** a boss you can't kill in time gets meaner every 10s */
const OVERTIME_AFTER = 45000;
const OVERTIME_EVERY = 10000;
/** while minions are up the boss takes this much damage */
const MINION_GUARD = 0.5;
const OVERKILL_MS = 9000;

export type BossFightEvent =
  | { type: "hit"; damage: number; shielded: boolean }
  | { type: "crit"; damage: number; shielded: boolean }
  | { type: "typo"; damage: number; brokenCombo: number }
  | { type: "insured"; combo: number }
  | { type: "charge"; barrage: boolean }
  | { type: "blocked"; damage: number; perfect: boolean }
  | {
      type: "attacked";
      damage: number;
      healed: number;
      boss: BossDef;
      drained: number;
    }
  | { type: "jackpot"; amount: number }
  | { type: "shieldBreak" }
  | { type: "rage" }
  | { type: "combo"; combo: number; name: string }
  | { type: "fever"; until: number }
  | { type: "feverEnd" }
  | { type: "power"; kind: PowerKind; amount: number }
  | { type: "relic"; relic: RelicDef; count: number }
  | { type: "revive" }
  | {
      type: "kill";
      boss: BossDef;
      bonus: number;
      streak: number;
      overkill: boolean;
    }
  | { type: "overdriveReady" }
  | { type: "ultimate"; damage: number }
  | { type: "phase" }
  | { type: "mutator"; mutator: MutatorDef; until: number }
  | { type: "mutatorEnd" }
  | { type: "spawn"; boss: BossDef }
  | { type: "newBest"; score: number }
  | { type: "chest"; loot: ChestLoot; amount: number }
  | { type: "bounty"; bounty: Bounty }
  | { type: "bountyWin"; bounty: Bounty }
  | { type: "bountyFail"; bounty: Bounty }
  | { type: "wave"; count: number }
  | { type: "minionKill"; left: number }
  | { type: "minionBite"; damage: number }
  | { type: "waveClear"; damage: number }
  | { type: "overtime"; stacks: number }
  | { type: "heat"; level: number }
  | { type: "dead" };

export const bossFightEvent = createEvent<BossFightEvent>();

function emptyRelics(): Record<RelicId, number> {
  return Object.fromEntries(RELICS.map((r) => [r.id, 0])) as Record<
    RelicId,
    number
  >;
}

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
  level: createSignal(1),
  bossHp: createSignal(BASE_BOSS_HP),
  playerHp: createSignal(PLAYER_MAX_HP),
  combo: createSignal(0),
  maxCombo: createSignal(0),
  slain: createSignal(0),
  score: createSignal(0),
  blocks: createSignal(0),
  perfects: createSignal(0),
  charging: createSignal(false),
  chargeStart: createSignal(0),
  barrage: createSignal(false),
  nextAttackAt: createSignal(0),
  blockProgress: createSignal(0),
  shield: createSignal(false),
  raged: createSignal(false),
  started: createSignal(false),
  feverUntil: createSignal(0),
  frenzyUntil: createSignal(0),
  frozenUntil: createSignal(0),
  relics: createSignal<Record<RelicId, number>>(emptyRelics()),
  best: createSignal(loadBest()),
  overdrive: createSignal(0),
  ultCharge: createSignal(0),
  phase2: createSignal(false),
  mutator: createSignal<MutatorDef | null>(null),
  mutatorUntil: createSignal(0),
  killStreak: createSignal(0),
  jamUntil: createSignal(0),
  bounty: createSignal<Bounty | null>(null),
  minions: createSignal(0),
  minionsMax: createSignal(0),
}));

let dead = false;
let barrageLeft = 0;
let insuranceLeft = 0;
let cleanKeys = 0;
let beatBest = false;
let feverActive = false;
let nextMutatorAt = 0;
let lastMutator: MutatorId | null = null;
let lastKillAt = -Infinity;
let spawnedAt = 0;
let nextBountyAt = 0;
let lastBounty: BountyKind | null = null;
let nextWaveAt = 0;
let nextBiteAt = 0;
let overtimeShown = 0;
let startedAt = 0;
let heatShown = 0;
/** every minute of the run, the bosses hit harder and faster */
const HEAT_EVERY = 60000;

function heat(t = now()): number {
  if (!s.started[0]()) return 0;
  return Math.floor((t - startedAt) / HEAT_EVERY);
}

/** overtime stacks on the current boss */
function overtime(t = now()): number {
  if (!s.started[0]()) return 0;
  return Math.max(
    0,
    Math.floor((t - spawnedAt - OVERTIME_AFTER) / OVERTIME_EVERY) + 1,
  );
}

function now(): number {
  return performance.now();
}

function relic(id: RelicId): number {
  return s.relics[0]()[id];
}

export function bossFor(level: number): BossDef {
  return BOSSES[(level - 1) % BOSSES.length] as BossDef;
}

function loopOf(level: number): number {
  return Math.floor((level - 1) / BOSSES.length);
}

/** %-of-max-hp damage (bombs, nukes, counters, overdrive) shrinks after boss 6 */
function pctFalloff(level: number): number {
  return 1 / (1 + Math.max(0, level - 6) * 0.3);
}

export function bossDisplayName(level: number): string {
  const loop = loopOf(level);
  const roman = ["", " II", " III", " IV", " V"];
  return `${bossFor(level).name}${roman[loop] ?? ` +${loop}`}`;
}

export function bossMaxHp(level: number): number {
  const tank = bossFor(level).gimmick === "tank" ? 1.6 : 1;
  return Math.round(BASE_BOSS_HP * BOSS_HP_SCALE ** (level - 1) * tank);
}

export function comboMultiplier(combo: number): number {
  if (combo >= 80) return 5;
  if (combo >= 40) return 4;
  if (combo >= 20) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
}

export function gradeFor(score: number): string {
  if (score >= 25000) return "S+";
  if (score >= 15000) return "S";
  if (score >= 8000) return "A";
  if (score >= 4000) return "B";
  if (score >= 1500) return "C";
  return "D";
}

function isFever(t = now()): boolean {
  return s.feverUntil[0]() > t;
}

function isFrenzy(t = now()): boolean {
  return s.frenzyUntil[0]() > t;
}

function mutatorIs(id: MutatorId): boolean {
  return s.mutator[0]()?.id === id;
}

function dealtMult(): number {
  return (
    (mutatorIs("big_head") ? 2 : 1) *
    (mutatorIs("double_trouble") ? 2 : 1) *
    (mutatorIs("earthquake") ? 1.5 : 1) *
    (mutatorIs("glass_cannon") ? 3 : 1) *
    (mutatorIs("berserk") ? 2 : 1)
  );
}

function damageTakenMult(): number {
  return (
    Math.max(0.4, 1 - 0.2 * relic("thick")) *
    (mutatorIs("glass_cannon") ? 2 : 1) *
    (mutatorIs("berserk") ? 2 : 1)
  );
}

function scoreMult(): number {
  return (
    (1 + 0.5 * relic("greed")) *
    (isFever() ? 2 : 1) *
    (mutatorIs("gold_rush") ? 3 : 1) *
    (mutatorIs("disco") ? 2 : 1)
  );
}

function critEvery(): number {
  if (mutatorIs("crit_storm")) return 3;
  return Math.max(5, CRIT_EVERY - 2 * relic("lucky"));
}

function blockKeysFor(level: number): number {
  const base = s.barrage[0]() ? BARRAGE_KEYS : bossFor(level).blockKeys;
  return (
    Math.max(3, base - 2 * relic("feather")) +
    2 * overtime() +
    Math.min(heat(), 8)
  );
}

function chargeMsFor(level: number, raged: boolean): number {
  const base = s.barrage[0]() ? BARRAGE_CHARGE_MS : bossFor(level).chargeMs;
  return (
    base *
    (raged ? 0.75 : 1) *
    (s.phase2[0]() ? 0.85 : 1) *
    (mutatorIs("bullet_time") ? 2 : 1) *
    (1 + 0.2 * relic("hourglass")) *
    Math.max(0.5, 0.94 ** heat())
  );
}

function attackEveryMs(level: number, raged: boolean): number {
  return (
    bossFor(level).attackEveryMs *
    Math.max(0.55, 1 - loopOf(level) * 0.15) *
    Math.max(0.35, 0.88 ** overtime()) *
    Math.max(0.45, 0.93 ** heat()) *
    (raged ? 0.55 : 1) *
    (s.phase2[0]() ? 0.75 : 1) *
    (mutatorIs("double_trouble") ? 0.5 : 1) *
    (mutatorIs("berserk") ? 0.7 : 1)
  );
}

function attackDamageFor(level: number): number {
  const base = bossFor(level).attackDamage + loopOf(level) * 10;
  return Math.round(
    base *
      (s.barrage[0]() ? 0.4 : 1) *
      (s.phase2[0]() ? 1.1 : 1) *
      (1 + 0.25 * overtime()) *
      (1 + 0.2 * heat()) *
      damageTakenMult(),
  );
}

/** read-only view for the HUD */
export const bossFight = {
  level: s.level[0],
  bossHp: s.bossHp[0],
  playerHp: s.playerHp[0],
  combo: s.combo[0],
  maxCombo: s.maxCombo[0],
  slain: s.slain[0],
  score: s.score[0],
  blocks: s.blocks[0],
  perfects: s.perfects[0],
  charging: s.charging[0],
  chargeStart: s.chargeStart[0],
  barrage: s.barrage[0],
  nextAttackAt: s.nextAttackAt[0],
  blockProgress: s.blockProgress[0],
  shield: s.shield[0],
  raged: s.raged[0],
  started: s.started[0],
  feverUntil: s.feverUntil[0],
  frenzyUntil: s.frenzyUntil[0],
  frozenUntil: s.frozenUntil[0],
  relics: s.relics[0],
  best: s.best[0],
  overdrive: s.overdrive[0],
  ultCharge: s.ultCharge[0],
  phase2: s.phase2[0],
  mutator: s.mutator[0],
  mutatorUntil: s.mutatorUntil[0],
  killStreak: s.killStreak[0],
  jamUntil: s.jamUntil[0],
  overtime: (): number => overtime(),
  heat: (): number => heat(),
  bounty: s.bounty[0],
  minions: s.minions[0],
  minionsMax: s.minionsMax[0],
  playerMaxHp: PLAYER_MAX_HP,
  boss: (): BossDef => bossFor(s.level[0]()),
  maxHp: (): number => bossMaxHp(s.level[0]()),
  name: (): string => bossDisplayName(s.level[0]()),
  chargeMs: (): number => chargeMsFor(s.level[0](), s.raged[0]()),
  blockKeys: (): number => blockKeysFor(s.level[0]()),
  /** words should be blurred right now (lag spike charging) */
  blurred: (): boolean =>
    s.charging[0]() && bossFor(s.level[0]()).gimmick === "blur",
};

function spawn(level: number): void {
  const boss = bossFor(level);
  s.level[1](level);
  s.bossHp[1](bossMaxHp(level));
  s.charging[1](false);
  s.barrage[1](false);
  s.blockProgress[1](0);
  s.raged[1](false);
  s.shield[1](boss.gimmick === "shield");
  s.phase2[1](false);
  spawnedAt = now();
  overtimeShown = 0;
  barrageLeft = 0;
  insuranceLeft = relic("insurance");
}

export function resetBossFight(): void {
  dead = false;
  beatBest = false;
  feverActive = false;
  cleanKeys = 0;
  s.relics[1](emptyRelics());
  spawn(1);
  s.playerHp[1](PLAYER_MAX_HP);
  s.combo[1](0);
  s.maxCombo[1](0);
  s.slain[1](0);
  s.score[1](0);
  s.blocks[1](0);
  s.perfects[1](0);
  s.started[1](false);
  s.feverUntil[1](0);
  s.frenzyUntil[1](0);
  s.frozenUntil[1](0);
  s.best[1](loadBest());
  s.overdrive[1](0);
  s.ultCharge[1](0);
  s.mutator[1](null);
  s.mutatorUntil[1](0);
  s.killStreak[1](0);
  s.jamUntil[1](0);
  s.bounty[1](null);
  s.minions[1](0);
  s.minionsMax[1](0);
  lastBounty = null;
  lastMutator = null;
  lastKillAt = -Infinity;
}

function addOverdrive(amount: number): void {
  const before = s.overdrive[0]();
  if (before >= 100) return;
  const after = Math.min(100, before + amount);
  s.overdrive[1](after);
  if (after >= 100) {
    s.ultCharge[1](0);
    bossFightEvent.dispatch({ type: "overdriveReady" });
  }
}

function addScore(points: number): void {
  const score = s.score[0]() + Math.round(points * scoreMult());
  s.score[1](score);
  if (score > s.best[0]()) {
    if (!beatBest && s.best[0]() > 0) {
      bossFightEvent.dispatch({ type: "newBest", score });
    }
    beatBest = true;
    s.best[1](score);
    saveBest(score);
  }
}

function grantRelic(): void {
  const options = RELICS.filter((r) => relic(r.id) < r.max);
  if (options.length === 0) return;
  const picked = options[
    Math.floor(Math.random() * options.length)
  ] as RelicDef;
  const next = { ...s.relics[0](), [picked.id]: relic(picked.id) + 1 };
  s.relics[1](next);
  if (picked.id === "insurance") insuranceLeft++;
  bossFightEvent.dispatch({
    type: "relic",
    relic: picked,
    count: next[picked.id],
  });
}

/** returns true when the boss died */
function damageBoss(amount: number): boolean {
  const remaining = s.bossHp[0]() - amount;
  addScore(amount);
  const boss = bossFor(s.level[0]());
  if (
    boss.gimmick === "rage" &&
    !s.raged[0]() &&
    remaining > 0 &&
    remaining <= bossMaxHp(s.level[0]()) / 2
  ) {
    s.raged[1](true);
    bossFightEvent.dispatch({ type: "rage" });
  }
  if (
    !s.phase2[0]() &&
    remaining > 0 &&
    remaining <= bossMaxHp(s.level[0]()) / 2
  ) {
    s.phase2[1](true);
    bossFightEvent.dispatch({ type: "phase" });
  }
  if (remaining > 0) {
    s.bossHp[1](remaining);
    return false;
  }
  const level = s.level[0]();
  const t = now();
  const streak = t - lastKillAt <= STREAK_WINDOW ? s.killStreak[0]() + 1 : 1;
  const overkill = t - spawnedAt <= OVERKILL_MS;
  lastKillAt = t;
  s.killStreak[1](streak);
  addOverdrive(15);
  const bonus = 500 * level * streak * (overkill ? 2 : 1);
  addScore(bonus);
  s.slain[1](s.slain[0]() + 1);
  s.playerHp[1](Math.min(PLAYER_MAX_HP, s.playerHp[0]() + killHeal(level)));
  bossFightEvent.dispatch({ type: "kill", boss, bonus, streak, overkill });
  grantRelic();
  spawn(level + 1);
  s.nextAttackAt[1](now() + FIRST_ATTACK_DELAY);
  bossFightEvent.dispatch({ type: "spawn", boss: bossFor(level + 1) });
  return true;
}

function hurtPlayer(amount: number): void {
  if (amount > 0 && s.bounty[0]()?.kind === "untouched") failBounty();
  let hp = Math.max(0, s.playerHp[0]() - amount);
  if (hp === 0 && relic("secondWind") > 0) {
    s.relics[1]({ ...s.relics[0](), secondWind: relic("secondWind") - 1 });
    hp = 25;
    bossFightEvent.dispatch({ type: "revive" });
  }
  s.playerHp[1](hp);
  if (hp === 0 && !dead) {
    dead = true;
    s.charging[1](false);
    bossFightEvent.dispatch({ type: "dead" });
  }
}

function healPlayer(amount: number): void {
  s.playerHp[1](Math.min(PLAYER_MAX_HP, s.playerHp[0]() + amount));
}

function start(): void {
  s.started[1](true);
  spawnedAt = now();
  startedAt = now();
  heatShown = 0;
  s.nextAttackAt[1](now() + FIRST_ATTACK_DELAY);
  nextMutatorAt = now() + FIRST_MUTATOR;
  nextBountyAt = now() + FIRST_BOUNTY;
  nextWaveAt = now() + FIRST_WAVE;
}

// ---- bounties: short side quests with a reward shown up front

function startBounty(t: number): void {
  const kinds = (Object.keys(BOUNTY_DEFS) as BountyKind[]).filter(
    (k) => k !== lastBounty,
  );
  const kind = kinds[Math.floor(Math.random() * kinds.length)] as BountyKind;
  lastBounty = kind;
  const def = BOUNTY_DEFS[kind];
  const rewards: BountyReward[] = ["heal", "nuke", "overdrive", "score"];
  const reward: BountyReward =
    Math.random() < 0.15
      ? "relic"
      : (rewards[Math.floor(Math.random() * rewards.length)] as BountyReward);
  const bounty: Bounty = {
    kind,
    name: def.name,
    text: def.text(def.goal),
    goal: def.goal,
    progress: 0,
    until: t + def.ms,
    reward,
    rewardText: BOUNTY_REWARDS[reward],
  };
  s.bounty[1](bounty);
  bossFightEvent.dispatch({ type: "bounty", bounty });
}

function bountyProgress(kind: BountyKind, value: number | "add"): void {
  const b = s.bounty[0]();
  if (!b || b.kind !== kind) return;
  const progress = value === "add" ? b.progress + 1 : value;
  if (progress === b.progress) return;
  const next = { ...b, progress };
  s.bounty[1](next);
  if (progress >= b.goal) winBounty(next);
}

function endBounty(): void {
  s.bounty[1](null);
  nextBountyAt = now() + BOUNTY_GAP;
}

function winBounty(b: Bounty): void {
  endBounty();
  const level = s.level[0]();
  bossFightEvent.dispatch({ type: "bountyWin", bounty: b });
  switch (b.reward) {
    case "heal":
      healPlayer(15);
      return;
    case "overdrive":
      addOverdrive(100);
      return;
    case "score":
      addScore(1500 * level);
      return;
    case "relic":
      grantRelic();
      return;
    case "nuke":
      damageBoss(bossMaxHp(level) * 0.15 * pctFalloff(level));
      return;
  }
}

function failBounty(): void {
  const b = s.bounty[0]();
  if (!b) return;
  endBounty();
  bossFightEvent.dispatch({ type: "bountyFail", bounty: b });
}

// ---- minion waves: clean words squash them, the boss hides behind them

function startWave(t: number): void {
  const level = s.level[0]();
  const count = 3 + Math.min(loopOf(level), 2) + (level >= 5 ? 1 : 0);
  s.minions[1](count);
  s.minionsMax[1](count);
  nextBiteAt = t + MINION_BITE_MS;
  bossFightEvent.dispatch({ type: "wave", count });
}

/** a word was finished: clean words squash a minion */
export function bossFightWord(clean: boolean): void {
  if (dead || !isTestActive() || !s.started[0]()) return;
  const left = s.minions[0]();
  if (!clean || left === 0) return;
  s.minions[1](left - 1);
  addScore(60 * s.level[0]());
  bossFightEvent.dispatch({ type: "minionKill", left: left - 1 });
  if (left - 1 > 0) return;
  nextWaveAt = now() + WAVE_GAP;
  const level = s.level[0]();
  const damage = bossMaxHp(level) * 0.12 * dealtMult() * pctFalloff(level);
  addOverdrive(20);
  addScore(300 * level);
  bossFightEvent.dispatch({ type: "waveClear", damage: Math.round(damage) });
  damageBoss(damage);
}

function scheduleNextAttack(t: number): void {
  const level = s.level[0]();
  const raged = s.raged[0]();
  if (barrageLeft > 0) {
    s.nextAttackAt[1](t + 450);
    return;
  }
  s.barrage[1](false);
  s.nextAttackAt[1](t + attackEveryMs(level, raged) - bossFor(level).chargeMs);
}

function onCorrect(): void {
  const t = now();
  const combo = s.combo[0]() + 1;
  s.combo[1](combo);
  if (combo > s.maxCombo[0]()) s.maxCombo[1](combo);

  const tier = COMBO_TIERS.find((it) => it.at === combo);
  if (tier) {
    bossFightEvent.dispatch({ type: "combo", combo, name: tier.name });
  } else if (combo > 100 && combo % 50 === 0) {
    bossFightEvent.dispatch({ type: "combo", combo, name: "LEGENDARY" });
  }

  // fever at every 50 combo
  if (combo % FEVER_AT === 0) {
    // refresh, not stack: fever stays special even on long combos
    const until = t + FEVER_MS;
    s.feverUntil[1](until);
    feverActive = true;
    bossFightEvent.dispatch({ type: "fever", until });
  }

  // overdrive: fills while typing clean, then 10 clean keys fire it
  if (s.overdrive[0]() >= 100) {
    const charge = s.ultCharge[0]() + 1;
    s.ultCharge[1](charge);
    if (charge >= ULT_KEYS) {
      const level = s.level[0]();
      const ult =
        bossMaxHp(level) * ULT_DAMAGE * dealtMult() * pctFalloff(level);
      s.overdrive[1](0);
      s.ultCharge[1](0);
      if (s.shield[0]()) s.shield[1](false);
      if (s.charging[0]()) {
        // the laser also cancels the incoming attack
        s.charging[1](false);
        s.blockProgress[1](0);
        scheduleNextAttack(t);
      }
      bossFightEvent.dispatch({ type: "ultimate", damage: Math.round(ult) });
      if (damageBoss(ult)) return;
    }
  } else {
    const gain =
      (isFever(t) ? 1.2 : 0.7) * (mutatorIs("overclock") ? 3 : 1) +
      (mutatorIs("low_gravity") ? 0.6 : 0);
    addOverdrive(gain);
  }

  // vampire fangs
  cleanKeys++;
  bountyProgress("clean", cleanKeys);
  bountyProgress("speed", "add");
  if (relic("vampire") > 0 && cleanKeys % 20 === 0) {
    healPlayer(relic("vampire"));
  }

  if (mutatorIs("jackpot") && combo % 7 === 0) {
    addScore(77);
    bossFightEvent.dispatch({ type: "jackpot", amount: 77 });
  }

  if (s.shield[0]() && combo >= SHIELD_BREAK_COMBO) {
    s.shield[1](false);
    bossFightEvent.dispatch({ type: "shieldBreak" });
  }

  // blocking an incoming attack
  if (s.charging[0]()) {
    const level = s.level[0]();
    const progress = s.blockProgress[0]() + 1;
    s.blockProgress[1](progress);
    if (progress >= blockKeysFor(level)) {
      const perfect =
        t - s.chargeStart[0]() <=
        chargeMsFor(level, s.raged[0]()) *
          (mutatorIs("bullet_time") ? 0.75 : PERFECT_BLOCK);
      const counter =
        bossMaxHp(level) *
        pctFalloff(level) *
        COUNTER_DAMAGE *
        (s.barrage[0]() ? 0.4 : 1) *
        (1 + relic("counter")) *
        (perfect ? 2 : 1);
      s.charging[1](false);
      s.blockProgress[1](0);
      s.blocks[1](s.blocks[0]() + 1);
      if (perfect) s.perfects[1](s.perfects[0]() + 1);
      addScore(perfect ? 250 : 100);
      addOverdrive(perfect ? 18 : 10);
      bountyProgress("block", 1);
      scheduleNextAttack(t);
      bossFightEvent.dispatch({
        type: "blocked",
        damage: Math.round(counter),
        perfect,
      });
      if (damageBoss(counter)) return;
    }
  }

  const isCrit = combo % critEvery() === 0;
  const shielded = s.shield[0]();
  const jammed = s.jamUntil[0]() > t;
  const damage =
    BASE_KEY_DAMAGE *
      (jammed ? 1 : comboMultiplier(combo)) *
      (isCrit ? CRIT_MULT : 1) *
      (shielded ? SHIELD_REDUCTION : 1) *
      (s.minions[0]() > 0 ? MINION_GUARD : 1) *
      (1 + 0.25 * relic("sharp")) *
      (isFever(t) && !jammed ? 2 : 1) *
      (isFrenzy(t) ? 2 : 1) *
      dealtMult() +
    (mutatorIs("meteor_shower") ? 1.5 : 0);

  const shown = Math.max(1, Math.round(damage));
  if (isCrit) {
    bossFightEvent.dispatch({ type: "crit", damage: shown, shielded });
  } else {
    bossFightEvent.dispatch({ type: "hit", damage: shown, shielded });
  }
  damageBoss(damage);
}

function onIncorrect(): void {
  const combo = s.combo[0]();
  if (s.charging[0]()) s.blockProgress[1](0);
  if (s.ultCharge[0]() > 0) s.ultCharge[1](0);
  cleanKeys = 0;
  bountyProgress("clean", 0);
  let broken = 0;
  if (mutatorIs("combo_lock")) {
    // combo survives, the hp doesn't
  } else if (combo >= 10 && insuranceLeft > 0) {
    insuranceLeft--;
    bossFightEvent.dispatch({ type: "insured", combo });
  } else {
    broken = combo;
    s.combo[1](0);
  }
  const level = s.level[0]();
  const damage = Math.max(
    1,
    Math.round(
      (2 + Math.min(loopOf(level) * 3 + level * 0.8, 10)) *
        damageTakenMult() *
        (mutatorIs("combo_lock") ? 2 : 1),
    ),
  );
  bossFightEvent.dispatch({ type: "typo", damage, brokenCombo: broken });
  hurtPlayer(damage);
}

/**
 * Feed one typed char into the fight. Returns true when it killed the
 * player: the caller (outside the engine) fails the test.
 */
export function bossFightInput(correct: boolean): boolean {
  if (dead || !isTestActive()) return false;
  if (!s.started[0]()) start();
  if (correct) onCorrect();
  else onIncorrect();
  return dead;
}

/** a golden word was typed perfectly */
export function bossFightPowerWord(kind: PowerKind): void {
  if (dead || !isTestActive() || !s.started[0]()) return;
  const t = now();
  const level = s.level[0]();
  addOverdrive(8);
  bountyProgress("power", "add");
  switch (kind) {
    case "chest": {
      const loot = CHEST_LOOT[
        Math.floor(Math.random() * CHEST_LOOT.length)
      ] as ChestLoot;
      let amount = 0;
      if (loot === "NUKE") {
        amount = Math.round(bossMaxHp(level) * 0.2 * pctFalloff(level));
      }
      if (loot === "+20 HP") amount = 20;
      if (loot === "+3000") amount = 3000;
      bossFightEvent.dispatch({ type: "chest", loot, amount });
      switch (loot) {
        case "RELIC":
          grantRelic();
          break;
        case "+20 HP":
          healPlayer(20);
          break;
        case "NUKE":
          damageBoss(amount);
          break;
        case "INSTANT FEVER": {
          const until = t + FEVER_MS;
          s.feverUntil[1](until);
          feverActive = true;
          bossFightEvent.dispatch({ type: "fever", until });
          break;
        }
        case "FULL OVERDRIVE":
          addOverdrive(100);
          break;
        case "+3000":
          addScore(3000);
          break;
      }
      return;
    }
    case "bomb": {
      const amount = bossMaxHp(level) * 0.12 * pctFalloff(level);
      if (s.shield[0]()) {
        s.shield[1](false);
        bossFightEvent.dispatch({ type: "shieldBreak" });
      }
      bossFightEvent.dispatch({
        type: "power",
        kind,
        amount: Math.round(amount),
      });
      damageBoss(amount);
      return;
    }
    case "heal":
      healPlayer(12);
      bossFightEvent.dispatch({ type: "power", kind, amount: 12 });
      return;
    case "freeze":
      s.charging[1](false);
      s.blockProgress[1](0);
      barrageLeft = 0;
      s.barrage[1](false);
      s.frozenUntil[1](t + FREEZE_MS);
      s.nextAttackAt[1](Math.max(s.nextAttackAt[0](), t + FREEZE_MS));
      bossFightEvent.dispatch({
        type: "power",
        kind,
        amount: FREEZE_MS / 1000,
      });
      return;
    case "frenzy":
      s.frenzyUntil[1](Math.max(s.frenzyUntil[0](), t) + FRENZY_MS);
      bossFightEvent.dispatch({
        type: "power",
        kind,
        amount: FRENZY_MS / 1000,
      });
      return;
    case "gold":
      addScore(1000);
      bossFightEvent.dispatch({ type: "power", kind, amount: 1000 });
      return;
  }
}

/** Advance timers. Returns true when an attack killed the player. */
export function bossFightTick(): boolean {
  if (dead || !s.started[0]() || !isTestActive()) return false;
  const t = now();
  const level = s.level[0]();
  const raged = s.raged[0]();

  if (feverActive && !isFever(t)) {
    feverActive = false;
    bossFightEvent.dispatch({ type: "feverEnd" });
  }

  const runHeat = heat(t);
  if (runHeat > heatShown) {
    heatShown = runHeat;
    bossFightEvent.dispatch({ type: "heat", level: runHeat });
  }

  const stacks = overtime(t);
  if (stacks > overtimeShown) {
    overtimeShown = stacks;
    bossFightEvent.dispatch({ type: "overtime", stacks });
  }

  const bounty = s.bounty[0]();
  if (bounty && t >= bounty.until) {
    // surviving the clock is the whole point of untouchable
    if (bounty.kind === "untouched") winBounty(bounty);
    else failBounty();
  } else if (!bounty && t >= nextBountyAt) {
    startBounty(t);
  }

  if (s.minions[0]() === 0 && t >= nextWaveAt && level > 1) {
    startWave(t);
  } else if (s.minions[0]() > 0 && t >= nextBiteAt) {
    nextBiteAt = t + MINION_BITE_MS;
    const bite = Math.max(
      1,
      Math.round(s.minions[0]() * 0.8 * damageTakenMult()),
    );
    bossFightEvent.dispatch({ type: "minionBite", damage: bite });
    hurtPlayer(bite);
    if (dead) return true;
  }

  // chaos mutators
  const active = s.mutator[0]();
  if (active && t >= s.mutatorUntil[0]()) {
    s.mutator[1](null);
    bossFightEvent.dispatch({ type: "mutatorEnd" });
  } else if (!active && t >= nextMutatorAt) {
    const options = MUTATORS.filter((m) => m.id !== lastMutator);
    const mutator = options[
      Math.floor(Math.random() * options.length)
    ] as MutatorDef;
    lastMutator = mutator.id;
    const until = t + MUTATOR_MS;
    s.mutator[1](mutator);
    s.mutatorUntil[1](until);
    nextMutatorAt = t + MUTATOR_EVERY;
    bossFightEvent.dispatch({ type: "mutator", mutator, until });
  }

  if (!s.charging[0]()) {
    if (t >= s.nextAttackAt[0]() && t >= s.frozenUntil[0]()) {
      // later bosses mix in barrages: three quick small swings
      const alwaysBarrage = bossFor(level).gimmick === "barrage";
      if (
        barrageLeft === 0 &&
        !s.barrage[0]() &&
        (alwaysBarrage || Math.random() < 0.35)
      ) {
        barrageLeft = alwaysBarrage ? 4 : BARRAGE_HITS;
      }
      if (barrageLeft > 0) {
        barrageLeft--;
        s.barrage[1](true);
      } else {
        s.barrage[1](false);
      }
      s.charging[1](true);
      s.chargeStart[1](t);
      s.blockProgress[1](0);
      bossFightEvent.dispatch({ type: "charge", barrage: s.barrage[0]() });
    }
    return false;
  }

  if (t - s.chargeStart[0]() < chargeMsFor(level, raged)) return false;

  // the attack lands
  const boss = bossFor(level);
  const damage = attackDamageFor(level);
  s.charging[1](false);
  s.blockProgress[1](0);
  s.combo[1](0);
  let healed = 0;
  if (boss.gimmick === "heal") {
    const max = bossMaxHp(level);
    healed = Math.round(max * (s.barrage[0]() ? 0.05 : 0.15));
    s.bossHp[1](Math.min(max, s.bossHp[0]() + healed));
  }
  if (boss.gimmick === "shield" && !s.shield[0]()) {
    s.shield[1](true);
  }
  let drained = 0;
  if (boss.gimmick === "drain") {
    drained = Math.min(s.overdrive[0](), 35);
    if (drained > 0) {
      s.overdrive[1](s.overdrive[0]() - drained);
      s.ultCharge[1](0);
    }
    const max = bossMaxHp(level);
    const heal = Math.round(max * 0.06);
    healed += heal;
    s.bossHp[1](Math.min(max, s.bossHp[0]() + heal));
  }
  if (boss.gimmick === "jam") {
    s.jamUntil[1](t + JAM_MS);
  }
  scheduleNextAttack(t);
  if (s.bounty[0]()?.kind === "block") failBounty();
  bossFightEvent.dispatch({
    type: "attacked",
    damage,
    healed,
    boss,
    drained,
  });
  hurtPlayer(damage);
  return dead;
}

export function getBossFightDeathReason(): string {
  return `${bossDisplayName(s.level[0]())} got you`;
}

export function getBossFightResultContent(): string {
  const slain = s.slain[0]();
  const score = s.score[0]();
  return `grade ${gradeFor(score)}, score ${score}, ${slain} boss${slain === 1 ? "" : "es"} slain, ${s.blocks[0]()} blocks, ${s.perfects[0]()} perfect, max combo ${s.maxCombo[0]()}`;
}

export function getBossFightBest(): number {
  return loadBest();
}
