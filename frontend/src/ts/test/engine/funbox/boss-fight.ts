import { createRoot, createSignal } from "solid-js";

import { createEvent } from "../../../hooks/createEvent";
import { isTestActive } from "../state";

/**
 * Boss fight game mode (runs on the boss_fight funbox).
 *
 * - correct keys hit the boss, scaled by the combo multiplier
 * - typos chip your hp and reset the combo
 * - the boss telegraphs attacks: type `blockKeys` clean keys before the charge
 *   ends to block (and counter), or eat the hit
 * - every boss has a gimmick, after the 5th they loop with more hp and damage
 *
 * Engine only: no DOM, no input imports. The HUD feeds it input and ticks.
 */

export type BossGimmick = "none" | "heal" | "rage" | "blur" | "shield";

export type BossDef = {
  name: string;
  title: string;
  gimmick: BossGimmick;
  gimmickText: string;
  color: string;
  shape: "keycap" | "backspace" | "kraken" | "spike" | "crown";
  attackEveryMs: number;
  chargeMs: number;
  attackDamage: number;
  blockKeys: number;
};

export const BOSSES: BossDef[] = [
  {
    name: "Sir Fat Finger",
    title: "the warm-up",
    gimmick: "none",
    gimmickText: "no tricks, just big hands",
    color: "#c98a4b",
    shape: "keycap",
    attackEveryMs: 9000,
    chargeMs: 3500,
    attackDamage: 18,
    blockKeys: 10,
  },
  {
    name: "The Backspace",
    title: "eater of progress",
    gimmick: "heal",
    gimmickText: "heals 15% when its attacks land",
    color: "#8f7fc0",
    shape: "backspace",
    attackEveryMs: 8000,
    chargeMs: 3200,
    attackDamage: 20,
    blockKeys: 12,
  },
  {
    name: "Caps Lock Kraken",
    title: "LOUD AND ANGRY",
    gimmick: "rage",
    gimmickText: "below half hp it attacks way faster",
    color: "#5f93b8",
    shape: "kraken",
    attackEveryMs: 8000,
    chargeMs: 3000,
    attackDamage: 22,
    blockKeys: 12,
  },
  {
    name: "The Lag Spike",
    title: "now you see it",
    gimmick: "blur",
    gimmickText: "blurs your words while it charges",
    color: "#b8a24a",
    shape: "spike",
    attackEveryMs: 7500,
    chargeMs: 3200,
    attackDamage: 22,
    blockKeys: 12,
  },
  {
    name: "Lord Typo",
    title: "the final draft",
    gimmick: "shield",
    gimmickText: "shielded until you hit a 20 combo",
    color: "#c9594b",
    shape: "crown",
    attackEveryMs: 7000,
    chargeMs: 2800,
    attackDamage: 26,
    blockKeys: 14,
  },
];

const PLAYER_MAX_HP = 100;
const BASE_BOSS_HP = 220;
const BOSS_HP_SCALE = 1.4;
const BASE_KEY_DAMAGE = 1.4;
const CRIT_EVERY = 25;
const CRIT_MULT = 4;
const HEAL_ON_KILL = 20;
const FIRST_ATTACK_DELAY = 6000;
const SHIELD_BREAK_COMBO = 20;
const SHIELD_REDUCTION = 0.2; // shielded hits only deal 20%
const COUNTER_DAMAGE = 0.08; // a block deals 8% of max hp back

export type BossFightEvent =
  | { type: "hit"; damage: number; shielded: boolean }
  | { type: "crit"; damage: number; shielded: boolean }
  | { type: "typo"; damage: number; brokenCombo: number }
  | { type: "charge" }
  | { type: "blocked"; damage: number }
  | { type: "attacked"; damage: number; healed: number }
  | { type: "shieldBreak" }
  | { type: "rage" }
  | { type: "kill"; boss: BossDef; bonus: number }
  | { type: "spawn"; boss: BossDef }
  | { type: "dead" };

export const bossFightEvent = createEvent<BossFightEvent>();

const s = createRoot(() => {
  return {
    level: createSignal(1),
    bossHp: createSignal(BASE_BOSS_HP),
    playerHp: createSignal(PLAYER_MAX_HP),
    combo: createSignal(0),
    maxCombo: createSignal(0),
    slain: createSignal(0),
    score: createSignal(0),
    blocks: createSignal(0),
    charging: createSignal(false),
    chargeStart: createSignal(0),
    nextAttackAt: createSignal(0),
    blockProgress: createSignal(0),
    shield: createSignal(false),
    raged: createSignal(false),
    started: createSignal(false),
  };
});

let dead = false;

export function bossFor(level: number): BossDef {
  return BOSSES[(level - 1) % BOSSES.length] as BossDef;
}

/** how many times the boss list has looped (0 on the first run) */
function loopOf(level: number): number {
  return Math.floor((level - 1) / BOSSES.length);
}

export function bossDisplayName(level: number): string {
  const loop = loopOf(level);
  const roman = ["", " II", " III", " IV", " V"];
  return `${bossFor(level).name}${roman[loop] ?? ` +${loop}`}`;
}

export function bossMaxHp(level: number): number {
  return Math.round(BASE_BOSS_HP * BOSS_HP_SCALE ** (level - 1));
}

export function comboMultiplier(combo: number): number {
  if (combo >= 50) return 3;
  if (combo >= 30) return 2;
  if (combo >= 15) return 1.5;
  return 1;
}

function attackDamage(level: number): number {
  return bossFor(level).attackDamage + loopOf(level) * 6;
}

function chargeMs(level: number, raged: boolean): number {
  return bossFor(level).chargeMs * (raged ? 0.75 : 1);
}

function attackEveryMs(level: number, raged: boolean): number {
  return bossFor(level).attackEveryMs * (raged ? 0.55 : 1);
}

function now(): number {
  return performance.now();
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
  charging: s.charging[0],
  chargeStart: s.chargeStart[0],
  nextAttackAt: s.nextAttackAt[0],
  blockProgress: s.blockProgress[0],
  shield: s.shield[0],
  raged: s.raged[0],
  started: s.started[0],
  playerMaxHp: PLAYER_MAX_HP,
  boss: (): BossDef => bossFor(s.level[0]()),
  maxHp: (): number => bossMaxHp(s.level[0]()),
  name: (): string => bossDisplayName(s.level[0]()),
  chargeMs: (): number => chargeMs(s.level[0](), s.raged[0]()),
  blockKeys: (): number => bossFor(s.level[0]()).blockKeys,
  /** words should be blurred right now (lag spike charging) */
  blurred: (): boolean =>
    s.charging[0]() && bossFor(s.level[0]()).gimmick === "blur",
};

function spawn(level: number): void {
  const boss = bossFor(level);
  s.level[1](level);
  s.bossHp[1](bossMaxHp(level));
  s.charging[1](false);
  s.blockProgress[1](0);
  s.raged[1](false);
  s.shield[1](boss.gimmick === "shield");
}

export function resetBossFight(): void {
  dead = false;
  spawn(1);
  s.playerHp[1](PLAYER_MAX_HP);
  s.combo[1](0);
  s.maxCombo[1](0);
  s.slain[1](0);
  s.score[1](0);
  s.blocks[1](0);
  s.started[1](false);
}

function addScore(points: number): void {
  s.score[1](s.score[0]() + Math.round(points));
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
  if (remaining > 0) {
    s.bossHp[1](remaining);
    return false;
  }
  const level = s.level[0]();
  const bonus = 500 * level;
  addScore(bonus);
  s.slain[1](s.slain[0]() + 1);
  s.playerHp[1](Math.min(PLAYER_MAX_HP, s.playerHp[0]() + HEAL_ON_KILL));
  bossFightEvent.dispatch({ type: "kill", boss, bonus });
  spawn(level + 1);
  // breathing room before the new boss swings
  s.nextAttackAt[1](now() + FIRST_ATTACK_DELAY);
  bossFightEvent.dispatch({ type: "spawn", boss: bossFor(level + 1) });
  return true;
}

function hurtPlayer(amount: number): void {
  const hp = Math.max(0, s.playerHp[0]() - amount);
  s.playerHp[1](hp);
  if (hp === 0 && !dead) {
    dead = true;
    s.charging[1](false);
    bossFightEvent.dispatch({ type: "dead" });
  }
}

function start(): void {
  s.started[1](true);
  s.nextAttackAt[1](now() + FIRST_ATTACK_DELAY);
}

function onCorrect(): void {
  const combo = s.combo[0]() + 1;
  s.combo[1](combo);
  if (combo > s.maxCombo[0]()) s.maxCombo[1](combo);

  // shield breaks at a big enough combo
  if (s.shield[0]() && combo >= SHIELD_BREAK_COMBO) {
    s.shield[1](false);
    bossFightEvent.dispatch({ type: "shieldBreak" });
  }

  // blocking an incoming attack
  if (s.charging[0]()) {
    const progress = s.blockProgress[0]() + 1;
    s.blockProgress[1](progress);
    if (progress >= bossFor(s.level[0]()).blockKeys) {
      s.charging[1](false);
      s.blockProgress[1](0);
      s.blocks[1](s.blocks[0]() + 1);
      addScore(100);
      s.nextAttackAt[1](
        now() +
          attackEveryMs(s.level[0](), s.raged[0]()) -
          chargeMs(s.level[0](), s.raged[0]()),
      );
      const counter = bossMaxHp(s.level[0]()) * COUNTER_DAMAGE;
      bossFightEvent.dispatch({ type: "blocked", damage: Math.round(counter) });
      if (damageBoss(counter)) return;
    }
  }

  // flat per key: typing faster already means more hits per second
  const isCrit = combo % CRIT_EVERY === 0;
  const shielded = s.shield[0]();
  const damage =
    BASE_KEY_DAMAGE *
    comboMultiplier(combo) *
    (isCrit ? CRIT_MULT : 1) *
    (shielded ? SHIELD_REDUCTION : 1);

  const shown = Math.max(1, Math.round(damage));
  if (isCrit) {
    bossFightEvent.dispatch({ type: "crit", damage: shown, shielded });
  } else {
    bossFightEvent.dispatch({ type: "hit", damage: shown, shielded });
  }
  damageBoss(damage);
}

function onIncorrect(): void {
  const brokenCombo = s.combo[0]();
  s.combo[1](0);
  if (s.charging[0]()) s.blockProgress[1](0);
  const damage = 3 + Math.min(loopOf(s.level[0]()) * 2 + s.level[0](), 10);
  bossFightEvent.dispatch({ type: "typo", damage, brokenCombo });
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

/** Advance attack timers. Returns true when an attack killed the player. */
export function bossFightTick(): boolean {
  if (dead || !s.started[0]() || !isTestActive()) return false;
  const t = now();
  const level = s.level[0]();
  const raged = s.raged[0]();

  if (!s.charging[0]()) {
    if (t >= s.nextAttackAt[0]()) {
      s.charging[1](true);
      s.chargeStart[1](t);
      s.blockProgress[1](0);
      bossFightEvent.dispatch({ type: "charge" });
    }
    return false;
  }

  if (t - s.chargeStart[0]() < chargeMs(level, raged)) return false;

  // the attack lands
  const boss = bossFor(level);
  const damage = attackDamage(level);
  s.charging[1](false);
  s.blockProgress[1](0);
  s.combo[1](0);
  let healed = 0;
  if (boss.gimmick === "heal") {
    const max = bossMaxHp(level);
    healed = Math.round(max * 0.15);
    s.bossHp[1](Math.min(max, s.bossHp[0]() + healed));
  }
  if (boss.gimmick === "shield" && !s.shield[0]()) {
    s.shield[1](true);
  }
  s.nextAttackAt[1](t + attackEveryMs(level, raged) - chargeMs(level, raged));
  bossFightEvent.dispatch({ type: "attacked", damage, healed });
  hurtPlayer(damage);
  return dead;
}

export function getBossFightDeathReason(): string {
  return `${bossDisplayName(s.level[0]())} got you`;
}

export function getBossFightResultContent(): string {
  const slain = s.slain[0]();
  return `score ${s.score[0]()}, ${slain} boss${slain === 1 ? "" : "es"} slain, ${s.blocks[0]()} blocks, max combo ${s.maxCombo[0]()}`;
}
