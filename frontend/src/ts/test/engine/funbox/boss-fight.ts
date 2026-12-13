import { createRoot, createSignal } from "solid-js";

import { createEvent } from "../../../hooks/createEvent";
import { isTestActive, liveStats } from "../state";

/**
 * Boss fight funbox. Correct keys damage the boss (scaled by wpm and combo),
 * wrong keys reset the combo and the boss hits back. Killing a boss spawns a
 * tougher one. Player hp hitting 0 fails the test.
 */

const BOSS_NAMES = [
  "Sir Fat Finger",
  "The Backspace",
  "Caps Lock Kraken",
  "Lord Typo",
  "The Lag Spike",
  "QWERTY Golem",
  "Autocorrect",
  "The Sticky Key",
];

const PLAYER_MAX_HP = 100;
const BASE_BOSS_HP = 250;
const BOSS_HP_SCALE = 1.45;
const CRIT_EVERY = 25;
const CRIT_MULT = 5;
const HEAL_ON_KILL = 15;

export type BossFightHit =
  | { type: "hit"; damage: number }
  | { type: "crit"; damage: number }
  | { type: "hurt"; damage: number; brokenCombo: number }
  | { type: "kill"; name: string }
  | { type: "dead" };

/** fired for every gameplay beat, the HUD uses it for animations */
export const bossFightEvent = createEvent<BossFightHit>();

const state = createRoot(() => {
  const [level, setLevel] = createSignal(1);
  const [bossHp, setBossHp] = createSignal(BASE_BOSS_HP);
  const [playerHp, setPlayerHp] = createSignal(PLAYER_MAX_HP);
  const [combo, setCombo] = createSignal(0);
  const [maxCombo, setMaxCombo] = createSignal(0);
  const [slain, setSlain] = createSignal(0);
  return {
    level,
    setLevel,
    bossHp,
    setBossHp,
    playerHp,
    setPlayerHp,
    combo,
    setCombo,
    maxCombo,
    setMaxCombo,
    slain,
    setSlain,
  };
});

let dead = false;

export function bossMaxHp(level = state.level()): number {
  return Math.round(BASE_BOSS_HP * BOSS_HP_SCALE ** (level - 1));
}

export function bossName(level = state.level()): string {
  return BOSS_NAMES[(level - 1) % BOSS_NAMES.length] as string;
}

export function comboMultiplier(combo = state.combo()): number {
  if (combo >= 50) return 3;
  if (combo >= 30) return 2;
  if (combo >= 15) return 1.5;
  return 1;
}

function bossDamageToPlayer(level: number): number {
  return 5 + level * 2;
}

export const bossFight = {
  level: state.level,
  bossHp: state.bossHp,
  playerHp: state.playerHp,
  combo: state.combo,
  maxCombo: state.maxCombo,
  slain: state.slain,
  playerMaxHp: PLAYER_MAX_HP,
};

export function resetBossFight(): void {
  dead = false;
  state.setLevel(1);
  state.setBossHp(bossMaxHp(1));
  state.setPlayerHp(PLAYER_MAX_HP);
  state.setCombo(0);
  state.setMaxCombo(0);
  state.setSlain(0);
}

function onCorrect(): void {
  const combo = state.combo() + 1;
  state.setCombo(combo);
  if (combo > state.maxCombo()) state.setMaxCombo(combo);

  // wpm is undefined for the first second or so
  const wpm = Math.min(liveStats.wpm ?? 40, 200);
  const speedFactor = Math.max(0.6, wpm / 50);
  const isCrit = combo % CRIT_EVERY === 0;
  const damage =
    1.2 * speedFactor * comboMultiplier(combo) * (isCrit ? CRIT_MULT : 1);

  const remaining = state.bossHp() - damage;
  if (isCrit) {
    bossFightEvent.dispatch({ type: "crit", damage: Math.round(damage) });
  } else {
    bossFightEvent.dispatch({ type: "hit", damage: Math.round(damage) });
  }

  if (remaining > 0) {
    state.setBossHp(remaining);
    return;
  }

  const name = bossName();
  const next = state.level() + 1;
  state.setSlain(state.slain() + 1);
  state.setLevel(next);
  state.setBossHp(bossMaxHp(next));
  state.setPlayerHp(Math.min(PLAYER_MAX_HP, state.playerHp() + HEAL_ON_KILL));
  bossFightEvent.dispatch({ type: "kill", name });
}

function onIncorrect(): void {
  const brokenCombo = state.combo();
  state.setCombo(0);
  const damage = bossDamageToPlayer(state.level());
  const hp = Math.max(0, state.playerHp() - damage);
  state.setPlayerHp(hp);
  bossFightEvent.dispatch({ type: "hurt", damage, brokenCombo });

  if (hp === 0) {
    dead = true;
    bossFightEvent.dispatch({ type: "dead" });
  }
}

/**
 * Feed one typed char into the fight. Returns true when this char killed the
 * player, the caller (outside the engine) fails the test.
 */
export function bossFightInput(correct: boolean): boolean {
  if (dead || !isTestActive()) return false;
  if (correct) onCorrect();
  else onIncorrect();
  return dead;
}

export function getBossFightDeathReason(): string {
  return `${bossName()} got you`;
}

export function getBossFightResultContent(): string {
  const slain = state.slain();
  return `${slain} boss${slain === 1 ? "" : "es"} slain, max combo ${state.maxCombo()}`;
}
