import {
  createEffect,
  createSignal,
  For,
  JSXElement,
  on,
  onCleanup,
  onMount,
  Show,
  untrack,
} from "solid-js";
import { Portal } from "solid-js/web";

import { textInsertedEvent } from "../../../input/helpers/after-input";
import { getAppliedFunboxes, mainCaretPosition } from "../../../states/test";
import {
  BossDef,
  bossFight,
  bossFightEvent,
  bossFightInput,
  bossFightPowerWord,
  bossFightTick,
  bossFightWord,
  CHEST_LOOT,
  comboMultiplier,
  getBossFightDeathReason,
  killHeal,
  MUTATORS,
  POWER_WORDS,
  RELICS,
  ULT_KEYS,
} from "../../../test/engine/funbox/boss-fight";
import { getTestId, isTestActive } from "../../../test/engine/state";
import { fail } from "../../../test/test-logic";
import { cn } from "../../../utils/cn";
import { BackgroundFx } from "./boss-fight/background";
import { ParticleLayer } from "./boss-fight/particles";
import { PowerWords } from "./boss-fight/power-words";
import {
  muted,
  onBeat,
  setMusicIntensity,
  setMuted,
  sfx,
  startMusic,
  stopMusic,
} from "./boss-fight/sfx";
import { nextVibe, ParticleShape, ShakeStyle, Vibe } from "./boss-fight/vibes";
import { BossPortrait } from "./BossPortrait";

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function animate(
  el: Element | undefined,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | undefined {
  if (!el || reducedMotion()) return undefined;
  return el.animate(frames, options);
}

function pick<T>(list: T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value === "" ? fallback : value;
}

const POWER_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(POWER_WORDS).map(([kind, info]) => [kind, info.color]),
);

const BODY_FLAGS = [
  "data-gt-fever",
  "data-gt-quake",
  "data-gt-dizzy",
  "data-gt-disco",
  "data-gt-earthquake",
  "data-gt-glitch",
  "data-gt-chaos",
  "data-gt-letters",
  "data-gt-bsod",
];

const VIBE_VARS = ["--gt-c1", "--gt-c2", "--gt-c3", "--gt-c4"];

const HYPE = [
  "SHEESH",
  "COOKING",
  "HIM",
  "NO WAY",
  "DIABOLICAL",
  "CERTIFIED",
  "W",
  "LOCKED IN",
  "BUILT DIFFERENT",
  "AURA +1000",
  "ON FIRE",
  "GG",
  "CRACKED",
  "NO MERCY",
  "GOATED",
  "UNREAL",
  "SPEED DEMON",
  "MAIN CHARACTER",
  "TOO EASY",
  "FINGERS OF STEEL",
  "LEGEND",
  "KEYBOARD WARRIOR",
  "ZONE",
  "FLOW STATE",
  "INSANE",
  "UNSTOPPABLE",
  "ABSOLUTE CINEMA",
  "LET HIM COOK",
  "BUILT FOR THIS",
  "NO DIFF",
  "CLUTCH",
  "TYPED.",
];

const STREAK_NAMES = ["", "", "DOUBLE KILL", "TRIPLE KILL", "QUAD KILL"];

/** HUD + effects for the boss fight game mode. */
export function BossFight(): JSXElement {
  return (
    <Show when={getAppliedFunboxes().includes("boss_fight")}>
      <BossFightHud />
    </Show>
  );
}

type Tone = "text" | "main" | "error" | "sub";

type Floater = {
  id: number;
  text: string;
  x: number;
  y: number;
  tone: Tone;
  big: boolean;
};

type Banner = {
  title: string;
  sub: string;
  tone: Tone;
  ms: number;
  /** slot machine: flips through these before landing on the title */
  reel?: string[];
};

type Hype = {
  id: number;
  text: string;
  x: number;
  y: number;
  rotate: number;
  color: string;
  size: number;
  /** how it enters: pop, slam, slide or spin */
  variant: number;
};

type Laser = {
  id: number;
  x: number;
  y: number;
  length: number;
  angle: number;
};

type Announce = { id: number; text: string; color: string; size: number };

function BossFightHud(): JSXElement {
  let hudRef: HTMLDivElement | undefined;
  let portraitRef: HTMLDivElement | undefined;
  let bossBarRef: HTMLDivElement | undefined;
  let comboRef: HTMLDivElement | undefined;
  let vignetteRef: HTMLDivElement | undefined;
  let canvasRef: HTMLCanvasElement | undefined;
  let bgCanvasRef: HTMLCanvasElement | undefined;
  let flashRef: HTMLDivElement | undefined;
  let background: BackgroundFx | undefined;
  let unsubscribeBeat: (() => void) | undefined;
  let particles: ParticleLayer | undefined;

  const [now, setNow] = createSignal(performance.now());
  const [floaters, setFloaters] = createSignal<Floater[]>([]);
  const [banner, setBanner] = createSignal<Banner | null>(null);
  const [announce, setAnnounce] = createSignal<Announce | null>(null);
  const [taunt, setTaunt] = createSignal<string | null>(null);
  const [flashing, setFlashing] = createSignal(false);
  const [shownScore, setShownScore] = createSignal(0);
  const [hypes, setHypes] = createSignal<Hype[]>([]);
  const [laser, setLaser] = createSignal<Laser | null>(null);
  let hypeId = 0;
  let laserId = 0;
  let floaterId = 0;
  let announceId = 0;
  let bannerQueue: Banner[] = [];
  let bannerTimeout: ReturnType<typeof setTimeout> | undefined;
  let announceTimeout: ReturnType<typeof setTimeout> | undefined;
  let tauntTimeout: ReturnType<typeof setTimeout> | undefined;
  let lastTauntAt = 0;
  let saidHurt = false;
  let chargePulse: Animation | undefined;
  const chaosTimeouts: ReturnType<typeof setTimeout>[] = [];

  // the portrait keeps the dying boss until its death animation is over
  const [portraitBoss, setPortraitBoss] = createSignal<BossDef>(
    bossFight.boss(),
  );
  let pendingSpawn = false;
  let spawnTimeout: ReturnType<typeof setTimeout> | undefined;
  createEffect(() => {
    const boss = bossFight.boss();
    if (!pendingSpawn) setPortraitBoss(boss);
  });

  const typingTest = (): HTMLElement | null =>
    hudRef?.closest<HTMLElement>("#typingTest") ?? null;
  const powerWords = new PowerWords(typingTest);

  const bossCenter = (): { x: number; y: number } => {
    const r = portraitRef?.getBoundingClientRect();
    if (!r) return { x: window.innerWidth / 2, y: 200 };
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  // ---- visual helpers

  const float = (text: string, tone: Tone, big = false, spread = 40): void => {
    const id = ++floaterId;
    const x = 50 + (Math.random() - 0.5) * spread * 2;
    // start above the boss so numbers never sit on its face
    const y = -12 - Math.random() * 14;
    setFloaters((f) => [
      ...f.slice(big ? -7 : -5),
      { id, text, x, y, tone, big },
    ]);
    setTimeout(() => setFloaters((f) => f.filter((it) => it.id !== id)), 900);
  };

  const nextBanner = (): void => {
    const next = bannerQueue.shift();
    setBanner(next ?? null);
    bannerTimeout = next ? setTimeout(nextBanner, next.ms) : undefined;
  };
  const showBanner = (b: Banner, urgent = false): void => {
    if (urgent) {
      bannerQueue = [];
      clearTimeout(bannerTimeout);
      bannerTimeout = undefined;
    }
    bannerQueue.push(b);
    if (bannerTimeout === undefined) nextBanner();
  };

  const shout = (text: string, color: string, size = 4): void => {
    clearTimeout(announceTimeout);
    setAnnounce({ id: ++announceId, text, color, size });
    announceTimeout = setTimeout(() => setAnnounce(null), 1100);
  };

  const say = (lines: string[], force = false): void => {
    const t = performance.now();
    if (!force && t - lastTauntAt < 2500) return;
    const line = pick(lines);
    if (line === undefined) return;
    lastTauntAt = t;
    clearTimeout(tauntTimeout);
    setTaunt(line);
    tauntTimeout = setTimeout(() => setTaunt(null), 2200);
  };

  // all shakes composite "add": per-key micro shakes never cut off a big one
  const shakeScreen = (strength: number, ms = 300): void => {
    const s = strength;
    animate(
      typingTest() ?? undefined,
      [
        { transform: "translate(0, 0)" },
        { transform: `translate(${-s}px, ${s * 0.6}px)` },
        { transform: `translate(${s}px, ${-s * 0.4}px)` },
        { transform: `translate(${-s * 0.6}px, ${s * 0.3}px)` },
        { transform: `translate(${s * 0.3}px, 0)` },
        { transform: "translate(0, 0)" },
      ],
      { duration: ms, easing: "ease-out", composite: "add" },
    );
  };

  /** tiny shake on every key, grows with the combo */
  // ---- vibes: the look rotates so the chaos never repeats itself
  const [vibe, setVibe] = createSignal<Vibe>(nextVibe(undefined));
  // event callbacks read the current vibe, they don't track it
  const currentVibe = (): Vibe => untrack(vibe);
  const palette = (): string[] => currentVibe().colors;
  const paletteColor = (): string =>
    palette()[pulseIndex++ % palette().length] as string;
  createEffect(() => {
    const v = vibe();
    v.colors.forEach((c, i) =>
      document.body.style.setProperty(VIBE_VARS[i] as string, c),
    );
    document.body.setAttribute("data-gt-letters", v.letters);
    // the whole page takes the vibe's dark tint
    document.body.style.transition = "background-color 600ms ease";
    document.body.style.backgroundColor = v.tint;
  });
  const changeVibe = (): void => {
    const v = nextVibe(currentVibe());
    setVibe(v);
    hype(v.name.toUpperCase(), v.colors[0], 1.8);
  };

  const SHAKES: Record<ShakeStyle, (s: number) => string> = {
    jolt: (s) =>
      `translate(${(Math.random() - 0.5) * 2 * s}px, ${(Math.random() - 0.5) * 2 * s}px)`,
    tilt: (s) => `rotate(${(Math.random() < 0.5 ? -1 : 1) * s * 0.18}deg)`,
    zoom: (s) => `scale(${1 + s * 0.004})`,
    skew: (s) => `skewX(${(Math.random() < 0.5 ? -1 : 1) * s * 0.4}deg)`,
    bounce: (s) => `translateY(${-s * 1.2}px)`,
    spin: (s) => `rotate(${(Math.random() < 0.5 ? -1 : 1) * s * 0.35}deg)`,
    squash: (s) => `scale(${1 + s * 0.005}, ${1 - s * 0.004})`,
    drift: (s) => `translateX(${(Math.random() < 0.5 ? -1 : 1) * s * 2.2}px)`,
  };

  /** small shake on every key, the style comes from the vibe */
  const microShake = (combo: number): void => {
    const s = Math.min(6, 2.5 + combo / 25);
    const style = pick(currentVibe().shakes) ?? "jolt";
    animate(
      typingTest() ?? undefined,
      [
        { transform: "none" },
        { transform: SHAKES[style](s) },
        { transform: "none" },
      ],
      { duration: 90, composite: "add" },
    );
  };

  /** hit particles in the vibe's style */
  const hitBurst = (x: number, y: number, count: number, speed = 550): void => {
    const shape: ParticleShape = pick(currentVibe().particles) ?? "spark";
    if (shape === "ring") {
      particles?.burst(x, y, {
        count: 1,
        colors: palette(),
        speed: 0,
        size: 7,
        life: 0.45,
        gravity: 0,
        shape: "ring",
      });
      particles?.burst(x, y, {
        count: Math.ceil(count / 2),
        colors: palette(),
        speed,
        size: 4,
        life: 0.5,
      });
      return;
    }
    particles?.burst(x, y, {
      count,
      colors: palette(),
      speed,
      size: shape === "spark" ? 4 : 5,
      life: 0.5,
      shape,
      gravity: shape === "coin" ? 900 : 700,
    });
  };

  let glitchTimeout: ReturnType<typeof setTimeout> | undefined;
  /** red/blue split on the words and HUD */
  const glitch = (ms: number): void => {
    if (reducedMotion()) return;
    document.body.setAttribute("data-gt-glitch", "");
    clearTimeout(glitchTimeout);
    glitchTimeout = setTimeout(
      () => document.body.removeAttribute("data-gt-glitch"),
      ms,
    );
  };

  const hudGlitch = (): void => {
    const x = (Math.random() - 0.5) * 16;
    const skew = (Math.random() - 0.5) * 8;
    animate(
      hudRef,
      [
        { transform: "translate(0, 0) skewX(0deg)" },
        { transform: `translate(${x}px, 0) skewX(${skew}deg)` },
        { transform: `translate(${-x / 2}px, 0) skewX(${-skew / 2}deg)` },
        { transform: "translate(0, 0) skewX(0deg)" },
      ],
      { duration: 140, composite: "add" },
    );
    glitch(120);
  };

  const colorPulse = (color: string, alpha: number): void => {
    background?.pulse(color, alpha);
  };
  let pulseIndex = 0;

  const punch = (scale: number, ms = 220): void => {
    animate(
      hudRef,
      [
        { transform: "scale(1)" },
        { transform: `scale(${scale})` },
        { transform: "scale(1)" },
      ],
      { duration: ms, easing: "ease-out", composite: "add" },
    );
  };

  const flashBoss = (): void => {
    animate(
      portraitRef,
      [
        { filter: "brightness(2)", transform: "scale(0.92)" },
        { filter: "brightness(1)", transform: "scale(1)" },
      ],
      { duration: 140, easing: "ease-out" },
    );
  };

  const sparksAt = (
    x: number,
    y: number,
    count: number,
    colors: string[],
    speed = 450,
  ): void => {
    particles?.burst(x, y, { count, colors, speed, size: 4, life: 0.5 });
  };

  const bodyFlag = (name: string, ms: number): void => {
    document.body.setAttribute(name, "");
    chaosTimeouts.push(
      setTimeout(() => document.body.removeAttribute(name), ms),
    );
  };

  const clearBodyFlags = (): void => {
    for (const name of BODY_FLAGS) document.body.removeAttribute(name);
  };
  onCleanup(() => {
    for (const name of VIBE_VARS) document.body.style.removeProperty(name);
    document.body.style.removeProperty("background-color");
    document.body.style.removeProperty("transition");
  });

  const hype = (text: string, color: string, size = 2.2): void => {
    const id = ++hypeId;
    // keep hype words off the text you are typing: top band or bottom band
    const top = Math.random() < 0.5;
    const y = top ? 4 + Math.random() * 14 : 74 + Math.random() * 16;
    const x = 8 + Math.random() * 84;
    const rotate = (Math.random() - 0.5) * 30;
    const variant = Math.floor(Math.random() * 6);
    setHypes((h) => [
      ...h.slice(-5),
      { id, text, x, y, rotate, color, size, variant },
    ]);
    setTimeout(() => setHypes((h) => h.filter((it) => it.id !== id)), 1300);
  };

  const whiteFlash = (strength = 0.6, ms = 450): void => {
    animate(flashRef, [{ opacity: strength }, { opacity: 0 }], {
      duration: ms,
      easing: "ease-out",
    });
  };

  const fireLaser = (): void => {
    const caret = mainCaretPosition();
    const boss = bossCenter();
    const from = caret
      ? { x: caret.x - window.scrollX, y: caret.y - window.scrollY }
      : { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };
    const dx = boss.x - from.x;
    const dy = boss.y - from.y;
    setLaser({
      id: ++laserId,
      x: from.x,
      y: from.y,
      length: Math.hypot(dx, dy),
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
    });
    setTimeout(() => setLaser(null), 900);
  };

  const stopChargePulse = (): void => {
    chargePulse?.cancel();
    chargePulse = undefined;
  };

  // ---- input + timers

  const failRun = (): void => {
    // let the current input event finish before ending the test
    setTimeout(() => fail(getBossFightDeathReason()), 0);
  };

  const unsubscribeInput = textInsertedEvent.subscribe((correct) => {
    if (!correct) powerWords.onTypo();
    if (bossFightInput(correct)) failRun();
  });

  const interval = setInterval(() => {
    setNow(performance.now());
    if (bossFightTick()) failRun();

    const { earned: earnedList, completed } = powerWords.update(
      bossFight.playerHp() <= bossFight.playerMaxHp * 0.4,
    );
    for (const clean of completed) bossFightWord(clean);
    for (const earned of earnedList) {
      const color = POWER_COLORS[earned.kind] ?? "#ffffff";
      if (earned.rect) {
        particles?.burst(
          earned.rect.left + earned.rect.width / 2,
          earned.rect.top + earned.rect.height / 2,
          {
            count: earned.kind === "bomb" ? 70 : 40,
            colors: [color, "#ffffff"],
            speed: earned.kind === "bomb" ? 700 : 450,
            shape: earned.kind === "gold" ? "coin" : "square",
            size: 6,
            life: 0.9,
          },
        );
      }
      bossFightPowerWord(earned.kind);
    }

    // soundtrack + background follow the hype level
    const live = bossFight.started() && isTestActive();
    const combo = bossFight.combo();
    const inFever = bossFight.feverUntil() > performance.now();
    let level = 0;
    if (live) {
      // no build-up: full beat from the first key, max at 10 combo
      level = combo >= 10 || inFever ? 3 : 2;
    }
    if (live) {
      startMusic();
      setMusicIntensity(level);
    } else {
      stopMusic();
    }
    background?.set(
      currentVibe().background,
      bossFight.phase2()
        ? [cssVar("--error-color", "#c9594b"), ...palette().slice(0, 2)]
        : palette(),
      live,
      1 + Math.min(combo, 100) / 80,
    );
    if (particles) {
      particles.gravityScale =
        live && bossFight.mutator()?.id === "low_gravity" ? -0.35 : 1;
    }
    // phase 2 bosses glitch the HUD every so often
    if (live && bossFight.phase2() && Math.random() < 0.035) hudGlitch();
    const mutator = bossFight.mutator()?.id;
    for (const [flag, id] of [
      ["data-gt-disco", "disco"],
      ["data-gt-earthquake", "earthquake"],
    ] as const) {
      if (live && mutator === id) document.body.setAttribute(flag, "");
      else document.body.removeAttribute(flag);
    }
    if (live) document.body.setAttribute("data-gt-chaos", "");
    else document.body.removeAttribute("data-gt-chaos");

    // rolling score counter
    const target = bossFight.score();
    const shown = shownScore();
    if (shown !== target) {
      const step = Math.max(1, Math.ceil((target - shown) * 0.25));
      setShownScore(shown + step > target ? target : shown + step);
    }
  }, 50);

  // a new test resets the run's visuals
  createEffect(
    on(
      getTestId,
      () => {
        powerWords.reset();
        particles?.clear();
        bannerQueue = [];
        clearTimeout(bannerTimeout);
        bannerTimeout = undefined;
        setBanner(null);
        setAnnounce(null);
        setTaunt(null);
        setShownScore(0);
        setHypes([]);
        setLaser(null);
        setVibe(nextVibe(currentVibe()));
        saidHurt = false;
        stopChargePulse();
        clearBodyFlags();
      },
      { defer: true },
    ),
  );

  // ---- game events

  const unsubscribeEvents = bossFightEvent.subscribe((e) => {
    const main = cssVar("--main-color", "#7fb069");
    const text = cssVar("--text-color", "#d3dbd4");
    const error = cssVar("--error-color", "#c9594b");
    const boss = bossCenter();

    switch (e.type) {
      case "hit": {
        sfx.hit(bossFight.combo());
        microShake(bossFight.combo());
        colorPulse(paletteColor(), 0.045);
        if (bossFight.combo() % 2 === 0) flashBoss();
        float(`${e.damage}`, e.shielded ? "sub" : "text");
        hitBurst(boss.x, boss.y, 16);
        if (Math.random() < 0.1) {
          hype(pick(HYPE) ?? "W", pick(palette()) ?? main, 2.2);
        }
        const caret = mainCaretPosition();
        const combo = bossFight.combo();
        if (caret && combo >= 1) {
          const cx = caret.x - window.scrollX;
          const cy = caret.y - window.scrollY;
          const inFever = performance.now() < bossFight.feverUntil();
          let sparks = 3;
          if (combo >= 30) sparks = 6;
          else if (combo >= 10 || inFever) sparks = 4;
          sparksAt(cx, cy, sparks * 2, palette());
          if (combo >= 30) {
            // flames: they rise instead of falling
            particles?.burst(cx, cy, {
              count: 3,
              colors: ["#e07a4f", "#e0c44f", main],
              speed: 160,
              size: 5,
              life: 0.6,
              gravity: -500,
              shape: "square",
            });
          }
        }
        if (bossFight.mutator()?.id === "meteor_shower") {
          // a meteor streaks in from the top left and slams the boss
          particles?.burst(boss.x - 260 - Math.random() * 120, boss.y - 320, {
            count: 2,
            colors: ["#e07a4f", "#e0c44f"],
            speed: 1500,
            size: 7,
            life: 0.25,
            gravity: 0,
            angle: Math.atan2(320, 300),
            spread: 0.15,
          });
          sparksAt(boss.x, boss.y, 6, ["#e07a4f", "#e0c44f"], 500);
          if (Math.random() < 0.3) sfx.meteor();
        }
        if (bossFight.combo() % 5 === 0) {
          animate(
            comboRef,
            [
              { transform: "scale(1)" },
              { transform: "scale(1.2)" },
              { transform: "scale(1)" },
            ],
            { duration: 160, easing: "ease-out" },
          );
        }
        if (!saidHurt && bossFight.bossHp() < bossFight.maxHp() * 0.35) {
          saidHurt = true;
          say(bossFight.boss().lines.hurt, true);
        }
        break;
      }
      case "crit":
        sfx.crit();
        flashBoss();
        float(`CRIT ${e.damage}`, "main", true, 20);
        hype(pick(HYPE) ?? "W", pick(palette()) ?? main);
        sparksAt(boss.x, boss.y, 60, [main, text, bossFight.boss().color], 800);
        shakeScreen(12, 260);
        punch(1.025);
        colorPulse(main, 0.35);
        glitch(140);
        animate(
          bossBarRef,
          [
            { transform: "translateX(-6px)" },
            { transform: "translateX(6px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 200 },
        );
        break;
      case "typo":
        sfx.typo();
        float(`-${e.damage}`, "error");
        shakeScreen(6, 180);
        colorPulse(error, 0.25);
        glitch(100);
        setFlashing(true);
        setTimeout(() => setFlashing(false), 120);
        if (e.brokenCombo >= 10) {
          float(`combo lost (${e.brokenCombo})`, "error", false, 10);
        }
        if (Math.random() < 0.3) say(bossFight.boss().lines.typo);
        break;
      case "jackpot": {
        sfx.power("gold");
        float(`+${e.amount}`, "main", true, 30);
        particles?.burst(boss.x, boss.y, {
          count: 24,
          colors: ["#e8b84a", "#f3d27a"],
          speed: 650,
          shape: "coin",
          size: 6,
          life: 1,
          angle: -Math.PI / 2,
          spread: Math.PI,
        });
        break;
      }
      case "insured":
        sfx.block(false);
        float(`combo saved (${e.combo})`, "main", true, 10);
        break;
      case "charge":
        sfx.charge(e.barrage);
        chargePulse?.cancel();
        chargePulse = animate(
          portraitRef,
          [
            { transform: "scale(1) rotate(0deg)" },
            { transform: "scale(1.1) rotate(-4deg)" },
            { transform: "scale(1) rotate(0deg)" },
          ],
          { duration: e.barrage ? 220 : 420, iterations: Infinity },
        );
        say(bossFight.boss().lines.attack, true);
        break;
      case "blocked":
        stopChargePulse();
        sfx.block(e.perfect);
        showBanner(
          {
            title: e.perfect ? "PERFECT BLOCK" : "BLOCKED",
            sub: `countered for ${e.damage}`,
            tone: "main",
            ms: 900,
          },
          true,
        );
        flashBoss();
        float(`${e.damage}`, "main", true, 10);
        sparksAt(boss.x, boss.y, e.perfect ? 120 : 50, [main, text], 750);
        shakeScreen(e.perfect ? 14 : 8, 260);
        colorPulse(main, e.perfect ? 0.45 : 0.3);
        if (e.perfect) {
          punch(1.03);
          hype("PERFECT", main, 2.6);
        }
        animate(
          portraitRef,
          [
            { transform: "translateX(0) rotate(0deg)" },
            { transform: "translateX(-16px) rotate(-12deg)" },
            { transform: "translateX(0) rotate(0deg)" },
          ],
          { duration: 350, easing: "ease-out" },
        );
        break;
      case "attacked":
        stopChargePulse();
        sfx.attacked();
        animate(
          portraitRef,
          [
            { transform: "scale(1) translateY(0)" },
            { transform: "scale(1.4) translateY(16px)" },
            { transform: "scale(1) translateY(0)" },
          ],
          { duration: 320, easing: "ease-in-out" },
        );
        shakeScreen(bossFight.barrage() ? 12 : 26, 480);
        colorPulse(error, bossFight.barrage() ? 0.3 : 0.55);
        glitch(bossFight.barrage() ? 150 : 320);
        animate(vignetteRef, [{ opacity: 1 }, { opacity: 0 }], {
          duration: 600,
          easing: "ease-out",
        });
        showBanner(
          {
            title: `-${e.damage} HP`,
            sub:
              e.drained > 0
                ? `stole ${Math.round(e.drained)}% overdrive, healed ${e.healed}`
                : e.healed > 0
                  ? `${bossFight.name()} healed ${e.healed}`
                  : e.boss.gimmick === "jam"
                    ? "your combo damage is jammed"
                    : "should've blocked that",
            tone: "error",
            ms: 900,
          },
          true,
        );
        if (e.boss.chaos === "quake") bodyFlag("data-gt-quake", 2200);
        if (e.boss.chaos === "dizzy") bodyFlag("data-gt-dizzy", 3000);
        if (e.boss.chaos === "bsod") bodyFlag("data-gt-bsod", 2500);
        break;
      case "shieldBreak":
        sfx.shieldBreak();
        showBanner({
          title: "SHIELD BROKEN",
          sub: "full damage now",
          tone: "main",
          ms: 1000,
        });
        sparksAt(boss.x, boss.y, 30, [text, "#ffffff"], 700);
        shakeScreen(6, 250);
        break;
      case "rage":
        sfx.rage();
        shout("ENRAGED", error, 4);
        shakeScreen(9, 350);
        break;
      case "combo": {
        const tier =
          e.combo >= 50 ? 6 : e.combo >= 20 ? 4 : e.combo >= 10 ? 2 : 0;
        if (e.name !== "FEVER") {
          sfx.combo(tier);
          shout(
            `${e.combo} ${e.name}`,
            e.combo >= 20 ? main : text,
            3 + tier / 2,
          );
        }
        break;
      }
      case "fever":
        sfx.fever();
        shout("FEVER", main, 6);
        punch(1.05, 300);
        shakeScreen(18, 450);
        colorPulse(main, 0.55);
        document.body.setAttribute("data-gt-fever", "");
        sparksAt(boss.x, boss.y, 60, [main, text], 800);
        break;
      case "feverEnd":
        document.body.removeAttribute("data-gt-fever");
        break;
      case "power": {
        sfx.power(e.kind);
        const color = POWER_COLORS[e.kind] ?? main;
        const label: Record<string, string> = {
          bomb: `BOMB -${e.amount}`,
          heal: `+${e.amount} HP`,
          freeze: `FROZEN ${e.amount}s`,
          frenzy: `FRENZY ${e.amount}s`,
          gold: `+${e.amount}`,
        };
        shout(label[e.kind] ?? e.kind, color, 4);
        colorPulse(color, 0.4);
        if (e.kind === "bomb") {
          flashBoss();
          shakeScreen(24, 500);
          glitch(250);
          particles?.burst(boss.x, boss.y, {
            count: 60,
            colors: [color, "#ffffff", bossFight.boss().color],
            speed: 800,
            shape: "square",
            size: 6,
          });
        }
        break;
      }
      case "relic":
        sfx.relic();
        showBanner({
          title: `${e.relic.name}${e.count > 1 ? ` x${e.count}` : ""}`,
          sub: `relic: ${e.relic.text}`,
          tone: "main",
          ms: 2400,
          reel: RELICS.map((r) => r.name),
        });
        break;
      case "revive":
        sfx.revive();
        showBanner(
          {
            title: "SECOND WIND",
            sub: "back up at 25 hp",
            tone: "main",
            ms: 1500,
          },
          true,
        );
        break;
      case "kill":
        stopChargePulse();
        sfx.kill();
        say(e.boss.lines.death, true);
        animate(
          portraitRef,
          [
            { transform: "scale(1) rotate(0deg)", opacity: 1 },
            {
              transform: "scale(1.3) rotate(-10deg)",
              opacity: 1,
              offset: 0.3,
            },
            { transform: "scale(0) rotate(50deg)", opacity: 0 },
          ],
          { duration: 450, easing: "ease-in" },
        );
        shakeScreen(30, 650);
        punch(1.07, 380);
        colorPulse(e.boss.color, 0.6);
        glitch(400);
        particles?.burst(boss.x, boss.y, {
          count: 400,
          colors: [e.boss.color, main, text, "#ffffff"],
          speed: 900,
          shape: "square",
          size: 7,
          life: 1.3,
          gravity: 700,
        });
        particles?.burst(boss.x, boss.y, {
          count: 80,
          colors: ["#e8b84a", "#f3d27a"],
          speed: 700,
          shape: "coin",
          size: 6,
          life: 1.4,
          angle: -Math.PI / 2,
          spread: Math.PI,
        });
        showBanner(
          {
            title: `${e.boss.name} defeated`,
            sub: `+${e.bonus} score, +${killHeal(bossFight.level())} hp`,
            tone: "main",
            ms: 1700,
          },
          true,
        );
        whiteFlash(0.35, 350);
        if (e.streak >= 2) {
          sfx.streak(e.streak);
          shout(
            STREAK_NAMES[e.streak] ?? `RAMPAGE x${e.streak}`,
            main,
            4 + Math.min(e.streak, 5) * 0.4,
          );
        }
        if (e.overkill) hype("OVERKILL", error, 3);
        hype(pick(HYPE) ?? "GG", text);
        break;
      case "spawn":
        changeVibe();
        pendingSpawn = true;
        saidHurt = false;
        clearTimeout(spawnTimeout);
        spawnTimeout = setTimeout(() => {
          pendingSpawn = false;
          setPortraitBoss(bossFight.boss());
          say(e.boss.lines.spawn, true);
          animate(
            portraitRef,
            [
              { transform: "translateY(-60px) scale(0.6)", opacity: 0 },
              {
                transform: "translateY(6px) scale(1.08)",
                opacity: 1,
                offset: 0.7,
              },
              { transform: "translateY(0) scale(1)", opacity: 1 },
            ],
            { duration: 500, easing: "ease-out" },
          );
        }, 450);
        break;
      case "newBest":
        sfx.newBest();
        shout("NEW BEST", main, 5);
        particles?.burst(window.innerWidth / 2, window.innerHeight * 0.35, {
          count: 90,
          colors: [main, text, "#e8b84a"],
          speed: 900,
          shape: "square",
          size: 6,
          life: 1.4,
        });
        break;
      case "overdriveReady":
        sfx.ready();
        hype("OVERDRIVE READY", main, 2.4);
        break;
      case "ultimate": {
        sfx.ultimate();
        fireLaser();
        shout(`OVERDRIVE -${e.damage}`, main, 5);
        setTimeout(() => {
          const b = bossCenter();
          whiteFlash(0.8, 600);
          shakeScreen(40, 800);
          punch(1.08, 420);
          colorPulse(main, 0.7);
          glitch(500);
          flashBoss();
          particles?.burst(b.x, b.y, {
            count: 500,
            colors: [main, text, "#ffffff", bossFight.boss().color],
            speed: 1100,
            shape: "square",
            size: 7,
            life: 1.3,
          });
          hype(pick(HYPE) ?? "HIM", main, 3);
        }, 250);
        break;
      }
      case "phase":
        sfx.phase();
        whiteFlash(0.5, 500);
        shout("PHASE 2", error, 5);
        shakeScreen(24, 600);
        colorPulse(error, 0.6);
        glitch(600);
        say(bossFight.boss().lines.hurt, true);
        break;
      case "mutator":
        changeVibe();
        showBanner(
          {
            title: e.mutator.name,
            sub: e.mutator.text,
            tone: "main",
            ms: 2200,
            reel: MUTATORS.map((m) => m.name),
          },
          true,
        );
        whiteFlash(0.25, 300);
        break;
      case "mutatorEnd":
        break;
      case "chest":
        sfx.chest();
        showBanner(
          {
            title:
              e.amount > 0 && e.loot === "NUKE" ? `NUKE -${e.amount}` : e.loot,
            sub: "treasure chest",
            tone: "main",
            ms: 1900,
            reel: [...CHEST_LOOT],
          },
          true,
        );
        particles?.burst(window.innerWidth / 2, window.innerHeight * 0.4, {
          count: 70,
          colors: [POWER_COLORS["chest"] ?? main, "#e8b84a", "#ffffff"],
          speed: 800,
          shape: "coin",
          size: 6,
          life: 1.2,
          angle: -Math.PI / 2,
          spread: Math.PI,
        });
        if (e.loot === "NUKE") {
          setTimeout(() => {
            whiteFlash(0.6, 500);
            shakeScreen(34, 700);
            flashBoss();
            hype("KABOOM", POWER_COLORS["bomb"] ?? error, 3.2);
          }, 900);
        }
        break;
      case "bounty":
        sfx.bounty();
        showBanner({
          title: `BOUNTY: ${e.bounty.name}`,
          sub: `${e.bounty.text}. reward: ${e.bounty.rewardText}`,
          tone: "text",
          ms: 2000,
        });
        break;
      case "bountyWin":
        sfx.bountyWin();
        shout("BOUNTY CLAIMED", main, 4.5);
        hype(e.bounty.rewardText.toUpperCase(), pick(palette()) ?? main, 2.6);
        colorPulse(main, 0.45);
        whiteFlash(0.3, 300);
        particles?.burst(window.innerWidth / 2, window.innerHeight * 0.3, {
          count: 120,
          colors: palette(),
          speed: 900,
          shape: pick(currentVibe().particles) ?? "star",
          size: 6,
          life: 1.2,
        });
        break;
      case "bountyFail":
        sfx.bountyFail();
        float("bounty failed", "sub", true, 10);
        break;
      case "wave":
        sfx.wave();
        showBanner(
          {
            title: `MINION WAVE x${e.count}`,
            sub: "type clean words to squash them. the boss hides behind them",
            tone: "error",
            ms: 1800,
          },
          true,
        );
        shakeScreen(14, 400);
        colorPulse(error, 0.35);
        break;
      case "minionKill":
        sfx.squish();
        float(e.left > 0 ? `squashed! ${e.left} left` : "squashed!", "main");
        hitBurst(boss.x + (Math.random() - 0.5) * 90, boss.y - 30, 26, 600);
        shakeScreen(7, 160);
        break;
      case "minionBite":
        sfx.bite();
        float(`-${e.damage}`, "error", false, 60);
        break;
      case "waveClear":
        sfx.kill();
        shout(`WAVE CLEARED -${e.damage}`, main, 4.5);
        whiteFlash(0.4, 400);
        shakeScreen(26, 600);
        flashBoss();
        particles?.burst(boss.x, boss.y, {
          count: 200,
          colors: palette(),
          speed: 900,
          shape: "triangle",
          size: 6,
          life: 1.1,
        });
        break;
      case "overtime":
        sfx.alarm();
        shout(`ENRAGE x${e.stacks}`, error, 4.5);
        say(bossFight.boss().lines.attack, true);
        colorPulse(error, 0.5);
        shakeScreen(18, 500);
        break;
      case "heat":
        sfx.alarm();
        showBanner({
          title: `HEAT ${e.level}`,
          sub: "the bosses hit harder and faster now",
          tone: "error",
          ms: 1600,
        });
        colorPulse(error, 0.4);
        break;
      case "dead":
        stopChargePulse();
        stopMusic();
        sfx.dead();
        showBanner(
          {
            title: "YOU DIED",
            sub: getBossFightDeathReason(),
            tone: "error",
            ms: 4000,
          },
          true,
        );
        shakeScreen(16, 500);
        break;
    }
  });

  // phase 2: the boss can't sit still
  let jitter: Animation | undefined;
  createEffect(() => {
    jitter?.cancel();
    jitter = undefined;
    if (!bossFight.phase2()) return;
    jitter = animate(
      portraitRef?.firstElementChild?.firstElementChild ?? undefined,
      [
        { translate: "0 0" },
        { translate: "-2px 1px" },
        { translate: "2px -1px" },
        { translate: "-1px -2px" },
        { translate: "0 0" },
      ],
      { duration: 160, iterations: Infinity },
    );
  });
  onCleanup(() => jitter?.cancel());

  // lag spike: blur the words while it charges
  createEffect(() => {
    const wrapper = typingTest()?.querySelector<HTMLElement>(
      '[data-ui-element="wordsWrapper"]',
    );
    if (!wrapper) return;
    wrapper.style.transition = "filter 300ms ease";
    wrapper.style.filter = bossFight.blurred() ? "blur(5px)" : "";
  });

  const onResize = (): void => {
    particles?.resize();
    background?.resize();
  };

  onMount(() => {
    if (canvasRef) particles = new ParticleLayer(canvasRef);
    if (bgCanvasRef) background = new BackgroundFx(bgCanvasRef);
    unsubscribeBeat = onBeat(({ intensity, downbeat }) => {
      if (!bossFight.started() || !isTestActive()) return;
      const base = [0.08, 0.11, 0.15, 0.2][intensity] ?? 0.08;
      colorPulse(paletteColor(), base * (downbeat ? 1.6 : 1));
      background?.beat(downbeat);
      punch(downbeat ? 1.025 : 1.012, 150);
      shakeScreen(downbeat ? 10 : 4, 130);
    });
    window.addEventListener("resize", onResize);
    // idle bob on the boss
    animate(
      portraitRef?.firstElementChild ?? undefined,
      [{ transform: "translateY(0)" }, { transform: "translateY(-5px)" }],
      {
        duration: 850,
        iterations: Infinity,
        direction: "alternate",
        easing: "ease-in-out",
      },
    );
  });

  onCleanup(() => {
    unsubscribeBeat?.();
    clearTimeout(glitchTimeout);
    unsubscribeInput();
    unsubscribeEvents();
    clearInterval(interval);
    clearTimeout(bannerTimeout);
    clearTimeout(spawnTimeout);
    clearTimeout(announceTimeout);
    clearTimeout(tauntTimeout);
    chaosTimeouts.forEach((t) => clearTimeout(t));
    window.removeEventListener("resize", onResize);
    stopMusic();
    background?.stop();
    stopChargePulse();
    powerWords.reset();
    clearBodyFlags();
    const wrapper = typingTest()?.querySelector<HTMLElement>(
      '[data-ui-element="wordsWrapper"]',
    );
    if (wrapper) wrapper.style.filter = "";
  });

  // ---- derived view state

  const bossPct = (): number =>
    Math.max(0, (bossFight.bossHp() / bossFight.maxHp()) * 100);
  const playerPct = (): number =>
    (bossFight.playerHp() / bossFight.playerMaxHp) * 100;
  const lowHp = (): boolean => playerPct() <= 35;
  const fever = (): boolean => bossFight.feverUntil() > now();
  const frenzy = (): boolean => bossFight.frenzyUntil() > now();
  const frozen = (): boolean => bossFight.frozenUntil() > now();
  // time based, so they follow the HUD clock
  const overtimeStacks = (): number => {
    void now();
    return bossFight.overtime();
  };
  const heatLevel = (): number => {
    void now();
    return bossFight.heat();
  };
  const secondsLeft = (until: number): number =>
    Math.max(0, Math.ceil((until - now()) / 1000));
  const chargeLeftPct = (): number => {
    if (!bossFight.charging()) return 0;
    const elapsed = now() - bossFight.chargeStart();
    return Math.max(0, 100 - (elapsed / bossFight.chargeMs()) * 100);
  };
  const ownedRelics = (): {
    name: string;
    text: string;
    icon: string;
    count: number;
  }[] =>
    RELICS.flatMap((r) => {
      const count = bossFight.relics()[r.id];
      return count > 0 ? [{ ...r, count }] : [];
    });
  const portraitFilter = (): string => {
    if (frozen()) return "hue-rotate(170deg) saturate(0.7) brightness(1.15)";
    if (bossFight.phase2()) return "saturate(1.4) contrast(1.15)";
    return "";
  };
  const portraitScale = (): number =>
    (bossFight.mutator()?.id === "big_head" ? 1.7 : 1) *
    (bossFight.phase2() ? 1.12 : 1);
  const comboSize = (): string => {
    const c = bossFight.combo();
    if (c >= 50) return "text-6xl";
    if (c >= 20) return "text-5xl";
    return "text-4xl";
  };
  const damageMult = (): number =>
    comboMultiplier(bossFight.combo()) * (fever() ? 2 : 1) * (frenzy() ? 2 : 1);

  return (
    <div
      ref={(el) => (hudRef = el)}
      class={cn(
        "relative mb-8 grid grid-cols-[auto_1fr_auto] items-center gap-x-6 gap-y-3 rounded-xl bg-sub-alt p-5 text-base transition-colors select-none",
        flashing() && "bg-error/20",
        fever() && "outline-2 outline-main",
      )}
      data-ui-element="bossFightHud"
      style={{
        "background-color": flashing()
          ? undefined
          : `color-mix(in srgb, ${vibe().colors[0]} 9%, var(--sub-alt-color))`,
      }}
    >
      {/* boss portrait */}
      <div class="relative size-24">
        <div ref={(el) => (portraitRef = el)} class="size-full">
          <div class="size-full">
            <div
              class="size-full transition-[filter,transform] duration-300"
              style={{
                filter: portraitFilter(),
                transform: `scale(${portraitScale()})`,
              }}
            >
              <BossPortrait
                boss={portraitBoss()}
                angry={
                  bossFight.charging() ||
                  bossFight.raged() ||
                  bossFight.phase2()
                }
                shield={bossFight.shield()}
              />
            </div>
          </div>
        </div>
        <For each={floaters()}>{(f) => <FloatingNumber floater={f} />}</For>
        <Show when={taunt()} keyed>
          {(line) => <TauntBubble text={line} />}
        </Show>
        <Show when={bossFight.minions() > 0}>
          <div class="gt-minion-orbit pointer-events-none absolute inset-0">
            <For each={Array.from({ length: bossFight.minions() })}>
              {(_, i) => (
                <i
                  class="fas fa-bug gt-minion absolute text-lg text-error"
                  style={{
                    left: `${50 + Math.cos((i() / bossFight.minionsMax()) * Math.PI * 2) * 72}%`,
                    top: `${50 + Math.sin((i() / bossFight.minionsMax()) * Math.PI * 2) * 72}%`,
                    "animation-delay": `${i() * -0.15}s`,
                  }}
                ></i>
              )}
            </For>
          </div>
        </Show>
      </div>

      {/* boss info */}
      <div class="grid min-w-0 gap-2">
        <div class="flex items-baseline gap-3">
          <span class="truncate text-xl text-text">{bossFight.name()}</span>
          <span class="truncate text-sm text-sub">
            {bossFight.boss().title}
          </span>
          <Show when={bossFight.phase2()}>
            <span class="rounded bg-error px-2 text-xs text-bg">phase 2</span>
          </Show>
          <Show when={bossFight.raged()}>
            <span class="rounded bg-error px-2 text-xs text-bg">enraged</span>
          </Show>
          <span class="ml-auto shrink-0 text-sm text-sub tabular-nums">
            lv {bossFight.level()}
          </span>
        </div>

        <div
          ref={(el) => (bossBarRef = el)}
          class={cn(
            "relative h-5 overflow-hidden rounded-md bg-bg",
            bossFight.shield() && "outline-2 outline-text",
          )}
        >
          <div
            class="h-full transition-[width] duration-150 ease-out"
            style={{
              width: `${bossPct()}%`,
              "background-color": bossFight.shield()
                ? "var(--sub-color)"
                : bossFight.boss().color,
            }}
          ></div>
          <div class="absolute inset-0 flex items-center justify-center text-xs text-text tabular-nums">
            <Show when={bossFight.shield()}>
              <i class="fas fa-fw fa-shield-alt mr-1"></i>
            </Show>
            {Math.ceil(bossFight.bossHp())} / {bossFight.maxHp()}
          </div>
        </div>

        {/* attack telegraph */}
        <div class="h-7">
          <Show
            when={bossFight.charging()}
            fallback={
              <div class="flex h-full items-center gap-2 text-sm text-sub">
                <Show
                  when={bossFight.started()}
                  fallback={
                    <span>
                      {bossFight.boss().gimmickText}. start typing to fight.
                    </span>
                  }
                >
                  <Show
                    when={frozen()}
                    fallback={
                      <>
                        <i class="fas fa-fw fa-hourglass-half"></i>
                        <span>
                          next attack in{" "}
                          {Math.max(
                            0,
                            Math.ceil(
                              (bossFight.nextAttackAt() - now()) / 1000,
                            ),
                          )}
                          s
                        </span>
                      </>
                    }
                  >
                    <span style={{ color: POWER_COLORS["freeze"] }}>
                      <i class="fas fa-fw fa-snowflake"></i> frozen for{" "}
                      {secondsLeft(bossFight.frozenUntil())}s
                    </span>
                  </Show>
                  <span class="ml-auto truncate">
                    {bossFight.boss().gimmickText}
                  </span>
                </Show>
              </div>
            }
          >
            <div class="grid h-full grid-cols-[auto_1fr_auto] items-center gap-3 text-sm">
              <span class="text-error">
                <i class="fas fa-fw fa-exclamation-triangle"></i>{" "}
                {bossFight.barrage()
                  ? "barrage! block fast"
                  : "attack incoming. type clean to block"}
              </span>
              <div class="h-2 overflow-hidden rounded bg-bg">
                <div
                  class="h-full bg-error"
                  style={{ width: `${chargeLeftPct()}%` }}
                ></div>
              </div>
              <div class="flex gap-0.5">
                <For each={Array.from({ length: bossFight.blockKeys() })}>
                  {(_, i) => (
                    <div
                      class={cn(
                        "h-3 w-1.5 rounded-sm",
                        i() < bossFight.blockProgress() ? "bg-main" : "bg-bg",
                      )}
                    ></div>
                  )}
                </For>
              </div>
            </div>
          </Show>
        </div>
      </div>

      {/* player side */}
      <div class="grid w-48 gap-2">
        <div class="flex items-end justify-between">
          <div
            ref={(el) => (comboRef = el)}
            class={cn(
              "origin-left leading-none tabular-nums",
              comboSize(),
              bossFight.combo() >= 5 ? "text-main" : "text-sub",
              bossFight.combo() >= 10 && "gt-rainbow",
            )}
          >
            {bossFight.combo()}
          </div>
          <div class="text-right text-xs leading-tight text-sub">
            combo
            <br />
            <span
              class={cn("text-sm", damageMult() > 1 ? "text-main" : "text-sub")}
            >
              {damageMult()}x dmg
            </span>
          </div>
        </div>
        <div class="h-3 overflow-hidden rounded-md bg-bg">
          <div
            class={cn(
              "h-full transition-[width,background-color] duration-200 ease-out",
              lowHp() ? "bg-error" : "bg-main",
            )}
            style={{ width: `${playerPct()}%` }}
          ></div>
        </div>
        <div class="flex justify-between text-xs text-sub tabular-nums">
          <span class={cn(lowHp() && "text-error")}>
            <i class="fas fa-fw fa-heart"></i> {bossFight.playerHp()}
          </span>
          <span class={cn(fever() && "text-main")}>
            <i class="fas fa-fw fa-star"></i> {shownScore()}
          </span>
        </div>
        <OverdriveMeter
          value={bossFight.overdrive()}
          charge={bossFight.ultCharge()}
        />
      </div>

      {/* status + relics row */}
      <div class="col-span-3 flex flex-wrap items-center gap-2 text-xs">
        <Show when={bossFight.mutator()}>
          {(m) => (
            <span class="rounded bg-text px-2 py-0.5 text-bg">
              <i class="fas fa-fw fa-dice-d20"></i> {m().name}{" "}
              {secondsLeft(bossFight.mutatorUntil())}s
            </span>
          )}
        </Show>
        <span
          class="rounded px-2 py-0.5 text-bg"
          style={{ background: vibe().colors[0] }}
        >
          <i class="fas fa-fw fa-palette"></i> {vibe().name}
        </span>
        <Show when={bossFight.bounty()} keyed>
          {(b) => (
            <span
              class="relative overflow-hidden rounded bg-text px-2 py-0.5 text-bg"
              title={`${b.text}. reward: ${b.rewardText}`}
            >
              <span
                class="absolute inset-y-0 left-0 bg-main/60"
                style={{ width: `${(b.progress / b.goal) * 100}%` }}
              ></span>
              <span class="relative">
                <i class="fas fa-fw fa-crosshairs"></i> {b.name}
                <Show when={b.goal > 1}>
                  {" "}
                  {b.progress}/{b.goal}
                </Show>{" "}
                {secondsLeft(b.until)}s → {b.rewardText}
              </span>
            </span>
          )}
        </Show>
        <Show when={bossFight.minions() > 0}>
          <span class="rounded bg-error px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-bug"></i> {bossFight.minions()} minions: boss
            takes half damage
          </span>
        </Show>
        <Show when={overtimeStacks() > 0}>
          <span class="rounded bg-error px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-angry"></i> ENRAGE x{overtimeStacks()}
          </span>
        </Show>
        <Show when={heatLevel() > 0}>
          <span class="rounded bg-error/70 px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-thermometer-full"></i> heat {heatLevel()}
          </span>
        </Show>
        <Show when={bossFight.jamUntil() > now()}>
          <span class="rounded bg-error px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-ban"></i> JAMMED{" "}
            {secondsLeft(bossFight.jamUntil())}s
          </span>
        </Show>
        <Show when={bossFight.killStreak() >= 2}>
          <span class="rounded bg-error px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-skull"></i> streak x{bossFight.killStreak()}
          </span>
        </Show>
        <Show when={fever()}>
          <span class="rounded bg-main px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-fire"></i> FEVER 2x{" "}
            {secondsLeft(bossFight.feverUntil())}s
          </span>
        </Show>
        <Show when={frenzy()}>
          <span
            class="rounded px-2 py-0.5 text-bg"
            style={{ background: POWER_COLORS["frenzy"] }}
          >
            <i class="fas fa-fw fa-bolt"></i> FRENZY 2x{" "}
            {secondsLeft(bossFight.frenzyUntil())}s
          </span>
        </Show>
        <For each={ownedRelics()}>
          {(r) => (
            <span
              class="rounded bg-bg px-2 py-0.5 text-text"
              title={`${r.name}: ${r.text}`}
            >
              <i class={cn("fas fa-fw text-main", r.icon)}></i> {r.name}
              <Show when={r.count > 1}> x{r.count}</Show>
            </span>
          )}
        </For>
        <Show when={ownedRelics().length === 0 && !fever() && !frenzy()}>
          <span class="text-sub">
            kill bosses for relics. type the colored words for power ups.
          </span>
        </Show>
        <span class="ml-auto text-sub tabular-nums">
          <i class="fas fa-fw fa-trophy"></i> best {bossFight.best()}
        </span>
        <button
          type="button"
          class="rounded bg-bg px-2 py-0.5 text-sub hover:text-text"
          title={muted() ? "unmute" : "mute"}
          onClick={() => setMuted(!muted())}
        >
          <i
            class={cn("fas fa-fw", muted() ? "fa-volume-mute" : "fa-volume-up")}
          ></i>
        </button>
      </div>

      <Show when={banner()} keyed>
        {(b) => <BannerView banner={b} />}
      </Show>

      <Portal>
        {/* speed lines behind the page */}
        <canvas
          ref={(el) => (bgCanvasRef = el)}
          class="pointer-events-none fixed inset-0 -z-10 size-full"
        ></canvas>
        <canvas
          ref={(el) => (canvasRef = el)}
          class="pointer-events-none fixed inset-0 z-50 size-full"
        ></canvas>
        {/* low hp vignette, flashes on hits */}
        <div
          ref={(el) => (vignetteRef = el)}
          class="pointer-events-none fixed inset-0 z-40 transition-opacity duration-500"
          style={{
            "box-shadow": "inset 0 0 140px 30px var(--error-color)",
            opacity: lowHp() ? 0.55 : 0,
          }}
        ></div>
        {/* fever frame */}
        <div
          class="pointer-events-none fixed inset-0 z-40 transition-opacity duration-300"
          style={{
            "box-shadow": "inset 0 0 0 6px var(--main-color)",
            opacity: fever() ? 1 : bossFight.started() ? 0.45 : 0,
          }}
        ></div>
        {/* white flash for the big moments */}
        <div
          ref={(el) => (flashRef = el)}
          class="pointer-events-none fixed inset-0 z-40 bg-text"
          style={{ opacity: 0 }}
        ></div>
        <Show when={laser()} keyed>
          {(l) => <LaserBeam laser={l} />}
        </Show>
        <For each={hypes()}>{(h) => <HypeWord hype={h} />}</For>
        {/* callouts go below the words, never on top of them */}
        <Show when={announce()} keyed>
          {(a) => <Announcer announce={a} />}
        </Show>
      </Portal>
    </div>
  );
}

function FloatingNumber(props: { floater: Floater }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    animate(
      ref,
      [
        { transform: "translate(-50%, 0) scale(0.7)", opacity: 0 },
        {
          transform: "translate(-50%, -14px) scale(1.15)",
          opacity: 1,
          offset: 0.2,
        },
        { transform: "translate(-50%, -48px) scale(1)", opacity: 0 },
      ],
      { duration: 850, easing: "ease-out", fill: "forwards" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class={cn(
        "pointer-events-none absolute z-10 whitespace-nowrap tabular-nums",
        props.floater.big ? "text-xl" : "text-sm",
        {
          "text-text": props.floater.tone === "text",
          "text-main": props.floater.tone === "main",
          "text-error": props.floater.tone === "error",
          "text-sub": props.floater.tone === "sub",
        },
      )}
      style={{ left: `${props.floater.x}%`, top: `${props.floater.y}%` }}
    >
      {props.floater.text}
    </div>
  );
}

function TauntBubble(props: { text: string }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    animate(
      ref,
      [
        { transform: "scale(0.6)", opacity: 0 },
        { transform: "scale(1.05)", opacity: 1, offset: 0.7 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 200, easing: "ease-out" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class="pointer-events-none absolute bottom-full left-16 z-20 mb-2 origin-bottom-left rounded-lg rounded-bl-none bg-bg px-3 py-1.5 text-sm whitespace-nowrap text-text shadow-lg"
    >
      {props.text}
    </div>
  );
}

/** just under the words box, so callouts never cover what you type */
function announceTop(): string {
  const words = document.querySelector('[data-ui-element="wordsWrapper"]');
  const bottom = words?.getBoundingClientRect().bottom;
  if (bottom === undefined) return "78%";
  return `${Math.min(bottom + 24, window.innerHeight - 120)}px`;
}

function Announcer(props: { announce: Announce }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    animate(
      ref,
      [
        { transform: "translate(-50%, 0) scale(2.2)", opacity: 0 },
        {
          transform: "translate(-50%, 0) scale(0.95)",
          opacity: 0.8,
          offset: 0.25,
        },
        {
          transform: "translate(-50%, 0) scale(1)",
          opacity: 0.8,
          offset: 0.75,
        },
        { transform: "translate(-50%, -20px) scale(1)", opacity: 0 },
      ],
      { duration: 1100, easing: "ease-out", fill: "forwards" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class="pointer-events-none fixed left-1/2 z-50 whitespace-nowrap"
      style={{
        top: announceTop(),
        color: props.announce.color,
        "font-size": `${props.announce.size}rem`,
        "line-height": "1",
        transform: "translate(-50%, 0)",
        "text-shadow": "0 4px 0 var(--bg-color)",
      }}
    >
      {props.announce.text}
    </div>
  );
}

function BannerView(props: { banner: Banner }): JSXElement {
  let ref: HTMLDivElement | undefined;
  // keyed: every banner mounts fresh, its props never change
  const banner = untrack(() => props.banner);
  const reel = banner.reel;
  const [title, setTitle] = createSignal(
    reel ? (pick(reel) ?? "") : banner.title,
  );
  const [landed, setLanded] = createSignal(reel === undefined);
  const timeouts: ReturnType<typeof setTimeout>[] = [];
  onCleanup(() => timeouts.forEach((t) => clearTimeout(t)));
  onMount(() => {
    if (reel) {
      // slot machine: fast flips that slow down, then land
      let flips = 0;
      const total = 12;
      const flip = (): void => {
        flips++;
        if (flips >= total) {
          setTitle(banner.title);
          setLanded(true);
          sfx.relic();
          animate(
            ref,
            [
              { transform: "translate(-50%, -50%) scale(1.25)" },
              { transform: "translate(-50%, -50%) scale(1)" },
            ],
            { duration: 220, easing: "ease-out" },
          );
          return;
        }
        setTitle(pick(reel) ?? "");
        sfx.tick();
        timeouts.push(setTimeout(flip, 40 + flips * flips * 2.2));
      };
      timeouts.push(setTimeout(flip, 40));
    }
    animate(
      ref,
      [
        { transform: "translate(-50%, -50%) scale(1.6)", opacity: 0 },
        { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
      ],
      { duration: 220, easing: "ease-out" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class="pointer-events-none absolute top-1/2 left-1/2 z-20 rounded-xl bg-bg px-8 py-3 text-center shadow-lg"
      style={{ transform: "translate(-50%, -50%)" }}
    >
      <div
        class={cn("text-3xl leading-tight", {
          "text-main": props.banner.tone === "main",
          "text-error": props.banner.tone === "error",
          "text-text": props.banner.tone === "text",
          "text-sub": props.banner.tone === "sub",
        })}
      >
        {title()}
      </div>
      <div class={cn("text-sm text-sub", !landed() && "opacity-0")}>
        {props.banner.sub}
      </div>
    </div>
  );
}

function OverdriveMeter(props: { value: number; charge: number }): JSXElement {
  const ready = (): boolean => props.value >= 100;
  const fill = (): string =>
    ready() ? `${(props.charge / ULT_KEYS) * 100}%` : `${props.value}%`;
  return (
    <div class="grid gap-1">
      <div class="flex justify-between text-xs">
        <span class={ready() ? "text-main" : "text-sub"}>
          <i class="fas fa-fw fa-meteor"></i>{" "}
          {ready() ? `type ${ULT_KEYS} clean to fire` : "overdrive"}
        </span>
        <span class="text-sub tabular-nums">
          {ready()
            ? `${props.charge}/${ULT_KEYS}`
            : `${Math.floor(props.value)}%`}
        </span>
      </div>
      <div class="h-2 overflow-hidden rounded bg-bg">
        <div
          class={cn(
            "h-full transition-[width] duration-150",
            ready() ? "bg-main" : "bg-text",
          )}
          style={{ width: fill(), opacity: ready() ? 1 : 0.55 }}
        ></div>
      </div>
    </div>
  );
}

function LaserBeam(props: { laser: Laser }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    const a = props.laser.angle;
    animate(
      ref,
      [
        { transform: `rotate(${a}deg) scale(0, 0.2)`, opacity: 1 },
        { transform: `rotate(${a}deg) scale(1, 1.6)`, opacity: 1, offset: 0.3 },
        { transform: `rotate(${a}deg) scale(1, 1)`, opacity: 1, offset: 0.7 },
        { transform: `rotate(${a}deg) scale(1, 0)`, opacity: 0 },
      ],
      { duration: 850, easing: "ease-out", fill: "forwards" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class="pointer-events-none fixed z-50 grid origin-left items-center rounded-full bg-main"
      style={{
        left: `${props.laser.x}px`,
        top: `${props.laser.y - 14}px`,
        width: `${props.laser.length}px`,
        height: "28px",
        transform: `rotate(${props.laser.angle}deg)`,
      }}
    >
      <div class="mx-2 h-2 rounded-full bg-text"></div>
    </div>
  );
}

function HypeWord(props: { hype: Hype }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    const r = props.hype.rotate;
    const enter = [
      `translate(-50%, -50%) rotate(${r}deg) scale(0.2)`,
      `translate(-50%, -50%) rotate(${r}deg) scale(3)`,
      `translate(-160%, -50%) rotate(${r}deg) scale(1)`,
      `translate(-50%, -50%) rotate(${r - 360}deg) scale(0.4)`,
      `translate(-50%, -260%) rotate(${r}deg) scale(1)`,
      `translate(-50%, -50%) rotate(${r}deg) scale(1, 0)`,
    ][props.hype.variant];
    animate(
      ref,
      [
        {
          transform: enter,
          opacity: 0,
        },
        {
          transform: `translate(-50%, -50%) rotate(${r}deg) scale(1.25)`,
          opacity: 1,
          offset: 0.2,
        },
        {
          transform: `translate(-50%, -50%) rotate(${r}deg) scale(1)`,
          opacity: 1,
          offset: 0.7,
        },
        {
          transform: `translate(-50%, -80%) rotate(${r}deg) scale(1)`,
          opacity: 0,
        },
      ],
      { duration: 1250, easing: "ease-out", fill: "forwards" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class="pointer-events-none fixed z-50 whitespace-nowrap"
      style={{
        left: `${props.hype.x}%`,
        top: `${props.hype.y}%`,
        color: props.hype.color,
        "font-size": `${props.hype.size}rem`,
        "line-height": "1",
        "text-shadow": "0 3px 0 var(--bg-color)",
        transform: "translate(-50%, -50%)",
      }}
    >
      {props.hype.text}
    </div>
  );
}
