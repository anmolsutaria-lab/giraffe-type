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
import { getAppliedFunboxes } from "../../../states/test";
import {
  getLandminesDeathReason,
  HazardId,
  isMine,
  landmines,
  landminesChainBlast,
  landminesEvent,
  landminesKey,
  landminesLightFuse,
  landminesTick,
  landminesWord,
  Mark,
  MINES,
  PICKUPS,
  streakMultiplier,
} from "../../../test/engine/funbox/landmines";
import {
  getActiveWordIndex,
  getTestId,
  isTestActive,
} from "../../../test/engine/state";
import { fail } from "../../../test/test-logic";
import { cn } from "../../../utils/cn";
import { BackgroundFx } from "./boss-fight/background";
import { ParticleLayer } from "./boss-fight/particles";
import {
  muffle,
  muted,
  onBeat,
  setMusicIntensity,
  setMuted,
  sfx,
  startMusic,
  stopMusic,
} from "./boss-fight/sfx";
import { nextVibe, ShakeStyle, Vibe } from "./boss-fight/vibes";
import { Minefield, RadarCell } from "./landmines/minefield";

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function animate(
  el: Element | undefined | null,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | undefined {
  if (!el || reducedMotion()) return undefined;
  return el.animate(frames, options);
}

function pick<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

const FIRE = ["#ff6a3d", "#ffb03d", "#fff2c8", "#e0533f", "#6b6b6b"];
const VIBE_VARS = ["--gt-c1", "--gt-c2", "--gt-c3", "--gt-c4"];
const HAZARD_FLAGS: Partial<Record<HazardId, string>> = {
  blackout: "data-gt-blackout",
  quake: "data-gt-mquake",
  golden: "data-gt-golden",
};
const BODY_FLAGS = [
  "data-gt-blackout",
  "data-gt-mquake",
  "data-gt-golden",
  "data-gt-shellshock",
  "data-gt-letters",
  "data-gt-danger",
  "data-gt-fogzone",
];

const BOOM_WORDS = [
  "KABOOM",
  "BOOM",
  "RIP",
  "OOF",
  "SKILL ISSUE",
  "FRAGGED",
  "SPLAT",
  "WASTED",
  "THAT HURT",
  "BLOWN UP",
  "CRATERED",
];

const DEFUSE_HYPE = [
  "CLEAN",
  "SNIP",
  "SURGEON",
  "STEADY",
  "CALM HANDS",
  "BOMB SQUAD",
  "EZ",
  "NO SWEAT",
  "DEFUSED",
  "SAFE",
  "WIRE CUT",
  "COOL HEAD",
  "PRECISION",
  "TOO CLEAN",
  "ICE COLD",
];

type Tone = "text" | "main" | "error" | "sub";
type Banner = { title: string; sub: string; tone: Tone; ms: number };
type Shout = { id: number; text: string; color: string; size: number };
type Hype = {
  id: number;
  text: string;
  x: number;
  y: number;
  rotate: number;
  color: string;
  size: number;
  variant: number;
};
type Floater = {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
};

/** HUD + effects for the landmines game mode. */
export function Landmines(): JSXElement {
  return (
    <Show when={getAppliedFunboxes().includes("landmines")}>
      <LandminesHud />
    </Show>
  );
}

function LandminesHud(): JSXElement {
  let hudRef: HTMLDivElement | undefined;
  let heartsRef: HTMLDivElement | undefined;
  let canvasRef: HTMLCanvasElement | undefined;
  let bgCanvasRef: HTMLCanvasElement | undefined;
  let flashRef: HTMLDivElement | undefined;
  let redRef: HTMLDivElement | undefined;
  let particles: ParticleLayer | undefined;
  let background: BackgroundFx | undefined;
  let unsubscribeBeat: (() => void) | undefined;

  const [now, setNow] = createSignal(performance.now());
  const [banner, setBanner] = createSignal<Banner | null>(null);
  const [shoutLine, setShout] = createSignal<Shout | null>(null);
  const [hypes, setHypes] = createSignal<Hype[]>([]);
  const [floaters, setFloaters] = createSignal<Floater[]>([]);
  const [radar, setRadar] = createSignal<RadarCell[]>([]);
  const [cracks, setCracks] = createSignal(0);
  const [shownScore, setShownScore] = createSignal(0);
  let shoutId = 0;
  let hypeId = 0;
  let floaterId = 0;
  let bannerQueue: Banner[] = [];
  let bannerTimeout: ReturnType<typeof setTimeout> | undefined;
  let shoutTimeout: ReturnType<typeof setTimeout> | undefined;
  let crackTimeout: ReturnType<typeof setTimeout> | undefined;
  let lastHeartbeat = 0;
  let lastFuseTick = 0;
  let nextSapperAt = 0;
  const timeouts: ReturnType<typeof setTimeout>[] = [];

  const typingTest = (): HTMLElement | null =>
    hudRef?.closest<HTMLElement>("#typingTest") ?? null;
  const field = new Minefield(typingTest);

  // ---- vibes: every zone and hazard flips the look
  const [vibe, setVibe] = createSignal<Vibe>(nextVibe(undefined));
  const currentVibe = (): Vibe => untrack(vibe);
  const palette = (): string[] => currentVibe().colors;
  let pulseIndex = 0;
  const paletteColor = (): string =>
    palette()[pulseIndex++ % palette().length] as string;
  createEffect(() => {
    const v = vibe();
    v.colors.forEach((c, i) =>
      document.body.style.setProperty(VIBE_VARS[i] as string, c),
    );
    document.body.setAttribute("data-gt-letters", v.letters);
    document.body.style.transition = "background-color 600ms ease";
    document.body.style.backgroundColor = v.tint;
  });
  const changeVibe = (): void => {
    const v = nextVibe(currentVibe());
    setVibe(v);
    hype(v.name.toUpperCase(), v.colors[0], 1.6);
  };

  // ---- visual helpers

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
    clearTimeout(shoutTimeout);
    setShout({ id: ++shoutId, text, color, size });
    shoutTimeout = setTimeout(() => setShout(null), 1100);
  };

  const hype = (text: string, color: string, size = 2.2): void => {
    const id = ++hypeId;
    const top = Math.random() < 0.5;
    const y = top ? 4 + Math.random() * 14 : 76 + Math.random() * 14;
    setHypes((h) => [
      ...h.slice(-5),
      {
        id,
        text,
        x: 8 + Math.random() * 84,
        y,
        rotate: (Math.random() - 0.5) * 30,
        color,
        size,
        variant: Math.floor(Math.random() * 6),
      },
    ]);
    timeouts.push(
      setTimeout(() => setHypes((h) => h.filter((it) => it.id !== id)), 1300),
    );
  };

  /** score popups that rise off the word you just finished */
  const floatAt = (
    rect: DOMRect | undefined,
    text: string,
    color: string,
  ): void => {
    if (!rect) return;
    const id = ++floaterId;
    setFloaters((f) => [
      ...f.slice(-7),
      { id, text, x: rect.left + rect.width / 2, y: rect.top, color },
    ]);
    timeouts.push(
      setTimeout(
        () => setFloaters((f) => f.filter((it) => it.id !== id)),
        1000,
      ),
    );
  };

  const shakeScreen = (strength: number, ms = 300): void => {
    const s = strength;
    animate(
      typingTest(),
      [
        { transform: "translate(0, 0)" },
        {
          transform: `translate(${-s}px, ${s * 0.6}px) rotate(${-s * 0.04}deg)`,
        },
        {
          transform: `translate(${s}px, ${-s * 0.4}px) rotate(${s * 0.04}deg)`,
        },
        { transform: `translate(${-s * 0.6}px, ${s * 0.3}px)` },
        { transform: `translate(${s * 0.3}px, 0)` },
        { transform: "translate(0, 0)" },
      ],
      { duration: ms, easing: "ease-out", composite: "add" },
    );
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
  const microShake = (strength: number): void => {
    const style = pick(currentVibe().shakes) ?? "jolt";
    animate(
      typingTest(),
      [
        { transform: "none" },
        { transform: SHAKES[style](strength) },
        { transform: "none" },
      ],
      { duration: 90, composite: "add" },
    );
  };

  const whiteFlash = (strength = 0.6, ms = 450): void => {
    animate(flashRef, [{ opacity: strength }, { opacity: 0 }], {
      duration: ms,
      easing: "ease-out",
    });
  };
  const redFlash = (strength = 0.6, ms = 700): void => {
    animate(redRef, [{ opacity: strength }, { opacity: 0 }], {
      duration: ms,
      easing: "ease-out",
    });
  };
  const colorPulse = (color: string, alpha: number): void => {
    background?.pulse(color, alpha);
  };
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
  const bodyFlag = (name: string, ms: number): void => {
    document.body.setAttribute(name, "");
    timeouts.push(setTimeout(() => document.body.removeAttribute(name), ms));
  };

  const center = (rect: DOMRect | undefined): { x: number; y: number } =>
    rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };

  const explosion = (rect: DOMRect | undefined, nuke: boolean): void => {
    const { x, y } = center(rect);
    const scale = nuke ? 2 : 1;
    particles?.burst(x, y, {
      count: 1,
      colors: ["#fff2c8"],
      speed: 0,
      size: nuke ? 26 : 14,
      life: 0.6,
      gravity: 0,
      shape: "ring",
    });
    particles?.burst(x, y, {
      count: 160 * scale,
      colors: FIRE,
      speed: 1100 * scale,
      size: 6,
      life: 1.1,
      shape: "spark",
    });
    particles?.burst(x, y, {
      count: 60 * scale,
      colors: ["#6b6b6b", "#3d3d3d", "#8a7a6a"],
      speed: 700 * scale,
      size: 7,
      life: 1.6,
      shape: "square",
      gravity: 1300,
    });
    particles?.burst(x, y, {
      count: 30,
      colors: palette(),
      speed: 500,
      size: 5,
      life: 1,
      shape: pick(currentVibe().particles) ?? "star",
    });
  };

  const crack = (): void => {
    setCracks((c) => c + 1);
    clearTimeout(crackTimeout);
    crackTimeout = setTimeout(() => setCracks(0), 1800);
  };

  const heartsShatter = (): void => {
    animate(
      heartsRef,
      [
        { transform: "scale(1.6) rotate(-8deg)", filter: "brightness(2)" },
        { transform: "scale(0.9) rotate(4deg)", filter: "brightness(1)" },
        { transform: "scale(1) rotate(0)" },
      ],
      { duration: 500, easing: "ease-out" },
    );
  };

  // ---- run state

  const failRun = (): void => {
    setTimeout(() => fail(getLandminesDeathReason()), 0);
  };

  const lastFinishedRect = new Map<number, DOMRect | undefined>();
  const rectFor = (index: number): DOMRect | undefined =>
    field.rect(index) ?? lastFinishedRect.get(index);

  // mystery reveals happen in update(): show what it turned out to be
  const revealMystery = (index: number, mark: Mark | undefined): void => {
    const rect = field.rect(index);
    if (mark === undefined) {
      floatAt(rect, "dud!", "#b98cff");
      return;
    }
    const info = isMine(mark) ? MINES[mark] : PICKUPS[mark];
    floatAt(rect, `it's a ${info.label}!`, info.color);
    sfx.armed();
  };

  const unsubscribeInput = textInsertedEvent.subscribe((correct) => {
    const index = getActiveWordIndex();
    const mark = field.markAt(index);
    if (!correct) field.onTypo();
    if (landminesKey(correct, index, mark, field.wordText(index))) failRun();
    if (correct) {
      const danger = isMine(mark);
      microShake(danger ? 4 : 2.5);
      colorPulse(paletteColor(), danger ? 0.07 : 0.035);
      if (danger) sfx.fuseTick(false);
      else sfx.hit(Math.min(landmines.streak(), 30));
    } else if (!isMine(mark)) {
      sfx.typo();
      shakeScreen(5, 160);
    }
  });

  const interval = setInterval(() => {
    const t = performance.now();
    setNow(t);
    const activeIndex = getActiveWordIndex();
    if (landminesTick(field.wordText(landmines.fuseIndex()))) failRun();

    const { finished, reached } = field.update();
    for (const w of finished) {
      if (w.index === landmines.fuseIndex()) {
        field.setFuseProgress(w.index, undefined);
      }
      if (landminesWord(w.index, w.mark, w.clean)) failRun();
      if (w.mark === undefined && w.clean && landmines.streak() % 10 === 0) {
        floatAt(
          w.rect,
          `x${streakMultiplier(landmines.streak())}`,
          palette()[0] ?? "#fff",
        );
      }
      lastFinishedRect.set(w.index, w.rect);
    }
    if (reached) {
      if (reached.mystery) revealMystery(reached.index, reached.mark);
      if (reached.mark === "fuse") {
        landminesLightFuse(reached.index, field.wordText(reached.index).length);
      }
    }

    // the fuse burns down on the word itself
    const fuse = landmines.fuseIndex();
    if (fuse >= 0) {
      const left = (landmines.fuseUntil() - t) / landmines.fuseMs();
      field.setFuseProgress(fuse, left);
      const every = left < 0.3 ? 90 : left < 0.6 ? 180 : 320;
      if (t - lastFuseTick > every) {
        lastFuseTick = t;
        sfx.fuseTick(left < 0.3);
        if (left < 0.3) microShake(5);
      }
    }

    // standing on a live mine: heartbeat + red edges
    const onMine =
      isTestActive() &&
      isMine(field.markAt(activeIndex)) &&
      field.markAt(activeIndex) !== "mystery";
    if (onMine) document.body.setAttribute("data-gt-danger", "");
    else document.body.removeAttribute("data-gt-danger");
    if (onMine && t - lastHeartbeat > 650) {
      lastHeartbeat = t;
      sfx.heartbeat();
      redFlash(0.18, 500);
    }

    // sapper: mines keep appearing ahead
    if (landmines.hazard()?.id === "sapper" && t >= nextSapperAt) {
      nextSapperAt = t + 1100;
      const index = field.armRandom("mine");
      if (index !== undefined) {
        sfx.armed();
        field.flag(index, "data-gt-target", 900);
      }
    }

    setRadar(field.radar(11));
    if (isTestActive() && field.fogActive()) {
      document.body.setAttribute("data-gt-fogzone", "");
    } else {
      document.body.removeAttribute("data-gt-fogzone");
    }

    const live = landmines.started() && isTestActive();
    if (live) {
      startMusic();
      setMusicIntensity(
        landmines.streak() >= 10 || landmines.hazard() !== null ? 3 : 2,
      );
    } else {
      stopMusic();
    }
    background?.set(
      currentVibe().background,
      landmines.hazard()?.good === false
        ? ["#e0533f", ...palette().slice(0, 2)]
        : palette(),
      live,
      1 + Math.min(landmines.streak(), 60) / 40,
    );

    const target = landmines.score();
    const shown = shownScore();
    if (shown !== target) {
      const step = Math.max(1, Math.ceil((target - shown) * 0.25));
      setShownScore(shown + step > target ? target : shown + step);
    }
  }, 50);

  createEffect(
    on(
      getTestId,
      () => {
        field.reset();
        particles?.clear();
        bannerQueue = [];
        clearTimeout(bannerTimeout);
        bannerTimeout = undefined;
        setBanner(null);
        setShout(null);
        setHypes([]);
        setFloaters([]);
        setCracks(0);
        setShownScore(0);
        lastFinishedRect.clear();
        setVibe(nextVibe(currentVibe()));
        for (const name of BODY_FLAGS) {
          if (name !== "data-gt-letters") document.body.removeAttribute(name);
        }
      },
      { defer: true },
    ),
  );

  // ---- game events

  const unsubscribeEvents = landminesEvent.subscribe((e) => {
    const main = "#7fe0a8";
    switch (e.type) {
      case "boom": {
        const rect = rectFor(e.index);
        const nuke = e.kind === "nuke";
        field.setBlown(e.index);
        field.setFuseProgress(e.index, undefined);
        if (e.kind === "cluster") {
          const pack = field.clusterNeighbors(e.index);
          landminesChainBlast(pack);
          pack.forEach((i, n) => {
            field.setBlown(i);
            timeouts.push(
              setTimeout(
                () => {
                  explosion(field.rect(i), false);
                  sfx.boom();
                  shakeScreen(24, 400);
                },
                180 * (n + 1),
              ),
            );
          });
        }
        explosion(rect, nuke);
        if (nuke) {
          sfx.nuke();
          muffle(4.5);
          whiteFlash(1, 1600);
          shakeScreen(60, 1400);
          colorPulse("#c6f25f", 0.9);
          shout("NUCLEAR", "#c6f25f", 6);
          hype("-2 LIVES", "#e0533f", 3);
        } else {
          sfx.boom();
          muffle(2.4);
          whiteFlash(0.75, 500);
          shakeScreen(40, 750);
          colorPulse("#e0533f", 0.65);
          shout(pick(BOOM_WORDS) ?? "BOOM", "#ff6a3d", 5);
        }
        sfx.ring();
        redFlash(0.7, 900);
        crack();
        heartsShatter();
        bodyFlag("data-gt-shellshock", nuke ? 1500 : 700);
        punch(1.06, 300);
        for (let i = 0; i < 3; i++) {
          hype(pick(BOOM_WORDS) ?? "BOOM", pick(FIRE) ?? "#ff6a3d", 2.6);
        }
        if (e.lives === 1) {
          showBanner(
            {
              title: "LAST LIFE",
              sub: "one more and it's over",
              tone: "error",
              ms: 1600,
            },
            true,
          );
        }
        break;
      }
      case "blocked": {
        const { x, y } = center(rectFor(e.index));
        field.setBlown(e.index);
        sfx.boom();
        sfx.shieldBlock();
        particles?.burst(x, y, {
          count: 1,
          colors: ["#5fd4ff"],
          speed: 0,
          size: 20,
          life: 0.7,
          gravity: 0,
          shape: "ring",
        });
        particles?.burst(x, y, {
          count: 120,
          colors: ["#5fd4ff", "#e8f6ff", ...FIRE.slice(0, 2)],
          speed: 900,
          size: 5,
          life: 0.9,
        });
        shout("SHIELD BLOCKED", "#5fd4ff", 4.5);
        whiteFlash(0.4, 350);
        shakeScreen(22, 450);
        colorPulse("#5fd4ff", 0.5);
        break;
      }
      case "saved": {
        field.disarm(e.index);
        sfx.snip();
        floatAt(rectFor(e.index), "kit saved you", "#7fe0a8");
        shout("CLOSE ONE", "#7fe0a8", 3.5);
        colorPulse("#7fe0a8", 0.35);
        break;
      }
      case "defused": {
        const rect = lastFinishedRect.get(e.index);
        const info = MINES[e.kind];
        const { x, y } = center(rect);
        sfx.snip();
        sfx.defuseChain(e.chain);
        floatAt(rect, `+${e.points}`, info.color);
        particles?.burst(x, y, {
          count: e.kind === "nuke" ? 160 : 50,
          colors: [info.color, "#ffffff", ...palette().slice(0, 2)],
          speed: e.kind === "nuke" ? 1000 : 550,
          size: 5,
          life: 0.8,
          shape:
            e.kind === "gold"
              ? "coin"
              : (pick(currentVibe().particles) ?? "star"),
        });
        colorPulse(info.color, 0.25);
        punch(1.03, 160);
        if (e.kind === "nuke") {
          shout("NUKE DEFUSED", "#c6f25f", 5);
          whiteFlash(0.5, 500);
          shakeScreen(30, 600);
        } else if (e.clutch) {
          shout("CLUTCH", "#ff9a2e", 5);
          hype("LAST SECOND", "#ff9a2e", 2.6);
          whiteFlash(0.35, 300);
          shakeScreen(16, 350);
        } else if (e.chain >= 3) {
          shout(
            `CHAIN x${e.chain}`,
            info.color,
            3.5 + Math.min(e.chain, 10) * 0.15,
          );
        }
        if (Math.random() < 0.45) {
          hype(pick(DEFUSE_HYPE) ?? "CLEAN", pick(palette()) ?? main, 2.2);
        }
        break;
      }
      case "clusterCleared":
        sfx.bountyWin();
        shout(`CLUSTER CLEARED +${e.points}`, MINES.cluster.color, 4);
        whiteFlash(0.3, 300);
        colorPulse(MINES.cluster.color, 0.5);
        break;
      case "pickup": {
        const info = PICKUPS[e.kind];
        const { x, y } = center(lastFinishedRect.get(e.index));
        sfx.pickup();
        particles?.burst(x, y, {
          count: 70,
          colors: [info.color, "#ffffff"],
          speed: 700,
          size: 6,
          life: 1,
          shape: e.kind === "double" ? "star" : "square",
        });
        showBanner({
          title: info.label.toUpperCase(),
          sub: info.text,
          tone: "main",
          ms: 1300,
        });
        colorPulse(info.color, 0.4);
        break;
      }
      case "dropped":
        sfx.bountyFail();
        floatAt(
          lastFinishedRect.get(e.index),
          `dropped the ${PICKUPS[e.kind].label}`,
          "#8a8a8a",
        );
        break;
      case "shrapnel": {
        const armed = field.shrapnel(e.after, e.count);
        if (armed.length === 0) break;
        timeouts.push(
          setTimeout(() => {
            sfx.armed();
            shout("SHRAPNEL", "#ff6a3d", 3);
            armed.forEach((i) => field.flag(i, "data-gt-target", 900));
          }, 500),
        );
        break;
      }
      case "fuse":
        sfx.armed();
        shout("FUSE LIT", MINES.fuse.color, 3);
        break;
      case "zone":
        sfx.zone();
        changeVibe();
        showBanner(
          {
            title: `ZONE ${e.number}: ${e.zone.name.toUpperCase()}`,
            sub: e.zone.text,
            tone: "main",
            ms: 2600,
          },
          true,
        );
        whiteFlash(0.5, 500);
        shakeScreen(20, 500);
        particles?.burst(window.innerWidth / 2, window.innerHeight * 0.35, {
          count: 160,
          colors: palette(),
          speed: 1000,
          size: 6,
          life: 1.3,
          shape: pick(currentVibe().particles) ?? "star",
        });
        break;
      case "hazard": {
        const flag = HAZARD_FLAGS[e.hazard.id];
        if (flag !== undefined) document.body.setAttribute(flag, "");
        if (e.hazard.good) sfx.pickup();
        else sfx.siren();
        changeVibe();
        showBanner(
          {
            title: e.hazard.name,
            sub: e.hazard.text,
            tone: e.hazard.good ? "main" : "error",
            ms: 1800,
          },
          true,
        );
        colorPulse(e.hazard.good ? "#f2c84b" : "#e0533f", 0.55);
        shakeScreen(18, 500);
        switch (e.hazard.id) {
          case "carpet": {
            const armed = field.armNext(6, "mine");
            armed.forEach((i, n) =>
              timeouts.push(
                setTimeout(() => {
                  sfx.armed();
                  field.flag(i, "data-gt-target", 700);
                }, n * 90),
              ),
            );
            break;
          }
          case "airstrike":
            for (let n = 0; n < 3; n++) {
              timeouts.push(
                setTimeout(() => {
                  const i = field.armRandom("fuse");
                  if (i !== undefined) {
                    field.flag(i, "data-gt-target", 1100);
                    sfx.armed();
                  }
                }, n * 350),
              );
            }
            break;
          case "shuffle":
            field.shuffle();
            shout("SHUFFLED", "#e0533f", 3.5);
            break;
          case "supply":
            field.supply(3);
            break;
          case "sapper":
            nextSapperAt = 0;
            break;
          default:
            break;
        }
        break;
      }
      case "hazardEnd": {
        const flag = HAZARD_FLAGS[e.hazard.id];
        if (flag !== undefined) document.body.removeAttribute(flag);
        break;
      }
      case "streak":
        sfx.combo(Math.min(6, Math.floor(e.streak / 10)));
        shout(e.name, pick(palette()) ?? main, 4.5);
        hype(`${e.streak} CLEAN`, pick(palette()) ?? main, 2.6);
        whiteFlash(0.25, 250);
        particles?.burst(window.innerWidth / 2, window.innerHeight * 0.3, {
          count: 90,
          colors: palette(),
          speed: 900,
          size: 5,
          life: 1,
          shape: pick(currentVibe().particles) ?? "spark",
        });
        break;
      case "streakLost":
        hype(`${e.streak} STREAK GONE`, "#8a8a8a", 1.8);
        break;
      case "heat":
        sfx.alarm();
        showBanner({
          title: `HEAT ${e.level}`,
          sub: "denser field, shorter fuses",
          tone: "error",
          ms: 1600,
        });
        colorPulse("#e0533f", 0.4);
        break;
      case "newBest":
        sfx.newBest();
        shout("NEW BEST", "#f2c84b", 5);
        break;
      case "dead":
        stopMusic();
        sfx.dead();
        showBanner(
          {
            title: "BLOWN TO BITS",
            sub: getLandminesDeathReason(),
            tone: "error",
            ms: 4000,
          },
          true,
        );
        break;
    }
  });

  const onResize = (): void => {
    particles?.resize();
    background?.resize();
  };

  onMount(() => {
    if (canvasRef) particles = new ParticleLayer(canvasRef);
    if (bgCanvasRef) background = new BackgroundFx(bgCanvasRef);
    unsubscribeBeat = onBeat(({ intensity, downbeat }) => {
      if (!landmines.started() || !isTestActive()) return;
      const base = [0.06, 0.09, 0.12, 0.17][intensity] ?? 0.06;
      colorPulse(paletteColor(), base * (downbeat ? 1.6 : 1));
      background?.beat(downbeat);
      punch(downbeat ? 1.02 : 1.01, 150);
      shakeScreen(downbeat ? 7 : 3, 130);
    });
    window.addEventListener("resize", onResize);
  });

  onCleanup(() => {
    unsubscribeBeat?.();
    unsubscribeInput();
    unsubscribeEvents();
    clearInterval(interval);
    clearTimeout(bannerTimeout);
    clearTimeout(shoutTimeout);
    clearTimeout(crackTimeout);
    timeouts.forEach((t) => clearTimeout(t));
    window.removeEventListener("resize", onResize);
    stopMusic();
    background?.stop();
    field.reset();
    for (const name of BODY_FLAGS) document.body.removeAttribute(name);
    for (const name of VIBE_VARS) document.body.style.removeProperty(name);
    document.body.style.removeProperty("background-color");
    document.body.style.removeProperty("transition");
  });

  // ---- derived view state

  const secondsLeft = (until: number): number =>
    Math.max(0, Math.ceil((until - now()) / 1000));
  const hazardPct = (): number =>
    Math.max(0, ((landmines.hazardUntil() - now()) / 8000) * 100);
  const fusePct = (): number =>
    landmines.fuseIndex() < 0
      ? 0
      : Math.max(
          0,
          ((landmines.fuseUntil() - now()) / landmines.fuseMs()) * 100,
        );
  const zonePct = (): number =>
    ((landmines.depth() % landmines.zoneWords) / landmines.zoneWords) * 100;
  const detector = (): boolean => landmines.detectorUntil() > now();
  const doubled = (): boolean => landmines.doubleUntil() > now();
  const heatLevel = (): number => {
    void now();
    return landmines.heat();
  };

  return (
    <div
      ref={(el) => (hudRef = el)}
      class="relative mb-8 grid gap-3 rounded-xl p-5 text-base select-none"
      data-ui-element="landminesHud"
      style={{
        "background-color": `color-mix(in srgb, ${vibe().colors[0]} 9%, var(--sub-alt-color))`,
      }}
    >
      {/* top row: lives, zone, score */}
      <div class="grid grid-cols-[auto_1fr_auto] items-center gap-6">
        <div ref={(el) => (heartsRef = el)} class="flex gap-1 text-3xl">
          <For each={Array.from({ length: landmines.maxLives })}>
            {(_, i) => (
              <Show when={i() < Math.max(landmines.lives(), 3)}>
                <i
                  class={cn(
                    "fas fa-heart transition-all duration-300",
                    i() < landmines.lives()
                      ? "text-error"
                      : "text-bg opacity-60",
                    i() < landmines.lives() &&
                      landmines.lives() === 1 &&
                      "gt-heart-last",
                  )}
                ></i>
              </Show>
            )}
          </For>
          <Show when={landmines.shields() > 0}>
            <span class="ml-2 text-2xl" style={{ color: PICKUPS.shield.color }}>
              <i class="fas fa-shield-alt"></i>
              <Show when={landmines.shields() > 1}>
                <span class="text-base">x{landmines.shields()}</span>
              </Show>
            </span>
          </Show>
        </div>

        <div class="grid min-w-0 gap-1">
          <div class="flex items-baseline gap-3">
            <span class="truncate text-xl text-text">
              zone {landmines.zoneNumber()}: {landmines.zone().name}
            </span>
            <span class="truncate text-sm text-sub">
              {landmines.zone().text}
            </span>
            <span class="ml-auto shrink-0 text-sm text-sub tabular-nums">
              {landmines.depth()}m deep
            </span>
          </div>
          <div class="h-2 overflow-hidden rounded bg-bg">
            <div
              class="h-full transition-[width] duration-200"
              style={{ width: `${zonePct()}%`, background: vibe().colors[0] }}
            ></div>
          </div>
        </div>

        <div class="grid justify-items-end">
          <span
            class={cn(
              "text-4xl tabular-nums",
              doubled() ? "text-main" : "text-text",
            )}
          >
            {shownScore()}
          </span>
          <span class="text-xs text-sub tabular-nums">
            x{streakMultiplier(landmines.streak())} · {landmines.streak()} clean
            <Show when={landmines.chain() >= 2}>
              {" "}
              · chain {landmines.chain()}
            </Show>
          </span>
        </div>
      </div>

      {/* radar: the next 11 words */}
      <div class="grid grid-cols-[auto_1fr] items-center gap-3">
        <span class="text-xs text-sub">
          <i class="fas fa-fw fa-satellite-dish"></i> radar
        </span>
        <div class="grid grid-cols-11 gap-1">
          <For each={radar()}>{(cell) => <RadarSlot cell={cell} />}</For>
        </div>
      </div>

      {/* fuse bar */}
      <Show when={landmines.fuseIndex() >= 0}>
        <div class="grid grid-cols-[auto_1fr] items-center gap-3">
          <span class="text-sm" style={{ color: MINES.fuse.color }}>
            <i class="fas fa-fw fa-stopwatch"></i> FUSE
          </span>
          <div class="h-3 overflow-hidden rounded bg-bg">
            <div
              class={cn("h-full", fusePct() < 30 && "animate-pulse")}
              style={{
                width: `${fusePct()}%`,
                background: fusePct() < 30 ? "#e0533f" : MINES.fuse.color,
              }}
            ></div>
          </div>
        </div>
      </Show>

      {/* status chips */}
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span
          class="rounded px-2 py-0.5 text-bg"
          style={{ background: vibe().colors[0] }}
        >
          <i class="fas fa-fw fa-palette"></i> {vibe().name}
        </span>
        <Show when={landmines.hazard()} keyed>
          {(h) => (
            <span
              class={cn(
                "relative overflow-hidden rounded px-2 py-0.5 text-bg",
                h.good ? "bg-main" : "bg-error",
              )}
            >
              <span
                class="absolute inset-y-0 left-0 bg-bg/25"
                style={{ width: `${hazardPct()}%` }}
              ></span>
              <span class="relative">
                <i class="fas fa-fw fa-exclamation-triangle"></i> {h.name}{" "}
                {secondsLeft(landmines.hazardUntil())}s
              </span>
            </span>
          )}
        </Show>
        <Show when={landmines.kit() > 0}>
          <span
            class="rounded px-2 py-0.5 text-bg"
            style={{ background: PICKUPS.kit.color }}
          >
            <i class="fas fa-fw fa-toolbox"></i> kit x{landmines.kit()}
          </span>
        </Show>
        <Show when={detector()}>
          <span
            class="rounded px-2 py-0.5 text-bg"
            style={{ background: PICKUPS.detector.color }}
          >
            <i class="fas fa-fw fa-satellite-dish"></i> detector{" "}
            {secondsLeft(landmines.detectorUntil())}s
          </span>
        </Show>
        <Show when={doubled()}>
          <span
            class="rounded px-2 py-0.5 text-bg"
            style={{ background: PICKUPS.double.color }}
          >
            <i class="fas fa-fw fa-star"></i> 2x{" "}
            {secondsLeft(landmines.doubleUntil())}s
          </span>
        </Show>
        <Show when={heatLevel() > 0}>
          <span class="rounded bg-error/70 px-2 py-0.5 text-bg">
            <i class="fas fa-fw fa-thermometer-full"></i> heat {heatLevel()}
          </span>
        </Show>
        <span class="text-sub tabular-nums">
          <i class="fas fa-fw fa-cut"></i> {landmines.defused()} defused ·{" "}
          {landmines.booms()} booms
        </span>
        <span class="ml-auto text-sub tabular-nums">
          <i class="fas fa-fw fa-trophy"></i> best {landmines.best()}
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
        <canvas
          ref={(el) => (bgCanvasRef = el)}
          class="pointer-events-none fixed inset-0 -z-10 size-full"
        ></canvas>
        <canvas
          ref={(el) => (canvasRef = el)}
          class="pointer-events-none fixed inset-0 z-50 size-full"
        ></canvas>
        {/* blackout: the lights go out behind the words */}
        <div
          class="pointer-events-none fixed inset-0 transition-opacity duration-300"
          style={{
            "z-index": "-5",
            background: "#030303",
            opacity: landmines.hazard()?.id === "blackout" ? 0.92 : 0,
          }}
        ></div>
        {/* danger edges: always a little red while you stand on a mine */}
        <div
          ref={(el) => (redRef = el)}
          class="pointer-events-none fixed inset-0 z-40"
          style={{
            "box-shadow": "inset 0 0 160px 40px #e0533f",
            opacity: 0,
          }}
        ></div>
        <div
          class="pointer-events-none fixed inset-0 z-40 transition-opacity duration-500"
          style={{
            "box-shadow": "inset 0 0 140px 30px var(--error-color)",
            opacity: landmines.lives() === 1 && landmines.started() ? 0.5 : 0,
          }}
        ></div>
        <div
          ref={(el) => (flashRef = el)}
          class="pointer-events-none fixed inset-0 z-40 bg-text"
          style={{ opacity: 0 }}
        ></div>
        <Show when={cracks() > 0}>
          <CrackOverlay seed={cracks()} />
        </Show>
        <For each={floaters()}>{(f) => <WordFloater floater={f} />}</For>
        <For each={hypes()}>{(h) => <HypeWord hype={h} />}</For>
        <Show when={shoutLine()} keyed>
          {(s) => <ShoutLine shout={s} />}
        </Show>
      </Portal>
    </div>
  );
}

function RadarSlot(props: { cell: RadarCell }): JSXElement {
  const info = (): { color: string; icon: string } | undefined => {
    const m = props.cell.mark;
    if (m === undefined) return undefined;
    return isMine(m) ? MINES[m] : PICKUPS[m];
  };
  return (
    <div
      class={cn(
        "grid h-8 place-items-center rounded text-sm transition-colors",
        props.cell.active ? "outline-2 outline-text" : "",
      )}
      style={{
        background: props.cell.blown
          ? "#3a2a22"
          : info()
            ? `color-mix(in srgb, ${info()?.color} 35%, var(--bg-color))`
            : "var(--bg-color)",
      }}
    >
      <Show
        when={!props.cell.blown}
        fallback={<i class="fas fa-fire text-error/70"></i>}
      >
        <Show
          when={info()}
          fallback={
            <Show
              when={props.cell.fog}
              fallback={
                <Show
                  when={
                    props.cell.number !== undefined && props.cell.number > 0
                  }
                >
                  <span
                    class="font-bold"
                    style={{
                      color: ["", "#5fa8ff", "#7fe0a8", "#ff6a3d"][
                        props.cell.number ?? 0
                      ],
                    }}
                  >
                    {props.cell.number}
                  </span>
                </Show>
              }
            >
              <i class="fas fa-smog text-sub/60"></i>
            </Show>
          }
        >
          {(i) => (
            <i class={cn("fas", i().icon)} style={{ color: i().color }}></i>
          )}
        </Show>
      </Show>
    </div>
  );
}

/** cracked-glass lines over the screen after a blast */
function CrackOverlay(props: { seed: number }): JSXElement {
  let ref: SVGSVGElement | undefined;
  const cx = 30 + Math.random() * 40;
  const cy = 30 + Math.random() * 30;
  const lines = Array.from({ length: 9 }, (_, i) => {
    let x = cx;
    let y = cy;
    const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
    const points = [`${x},${y}`];
    for (let k = 0; k < 4; k++) {
      const len = 6 + Math.random() * 12;
      x += Math.cos(angle + (Math.random() - 0.5) * 0.8) * len;
      y += Math.sin(angle + (Math.random() - 0.5) * 0.8) * len;
      points.push(`${x},${y}`);
    }
    return points.join(" ");
  });
  onMount(() => {
    animate(
      ref,
      [{ opacity: 0.9 }, { opacity: 0.9, offset: 0.5 }, { opacity: 0 }],
      {
        duration: 1800,
        fill: "forwards",
      },
    );
  });
  return (
    <svg
      ref={(el) => (ref = el)}
      class="pointer-events-none fixed inset-0 z-40 size-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      data-seed={props.seed}
    >
      <For each={lines}>
        {(points) => (
          <polyline
            points={points}
            fill="none"
            stroke="white"
            opacity="0.8"
            style={{ "stroke-width": "0.25" }}
          ></polyline>
        )}
      </For>
    </svg>
  );
}

function WordFloater(props: { floater: Floater }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    animate(
      ref,
      [
        { transform: "translate(-50%, 0) scale(0.6)", opacity: 0 },
        {
          transform: "translate(-50%, -20px) scale(1.2)",
          opacity: 1,
          offset: 0.2,
        },
        { transform: "translate(-50%, -70px) scale(1)", opacity: 0 },
      ],
      { duration: 950, easing: "ease-out", fill: "forwards" },
    );
  });
  return (
    <div
      ref={(el) => (ref = el)}
      class="pointer-events-none fixed z-50 text-xl whitespace-nowrap tabular-nums"
      style={{
        left: `${props.floater.x}px`,
        top: `${props.floater.y}px`,
        color: props.floater.color,
        "text-shadow": "0 2px 0 var(--bg-color)",
      }}
    >
      {props.floater.text}
    </div>
  );
}

function shoutTop(): string {
  const words = document.querySelector('[data-ui-element="wordsWrapper"]');
  const bottom = words?.getBoundingClientRect().bottom;
  if (bottom === undefined) return "78%";
  return `${Math.min(bottom + 24, window.innerHeight - 120)}px`;
}

function ShoutLine(props: { shout: Shout }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
    animate(
      ref,
      [
        { transform: "translate(-50%, 0) scale(2.2)", opacity: 0 },
        {
          transform: "translate(-50%, 0) scale(0.95)",
          opacity: 0.85,
          offset: 0.25,
        },
        {
          transform: "translate(-50%, 0) scale(1)",
          opacity: 0.85,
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
        top: shoutTop(),
        color: props.shout.color,
        "font-size": `${props.shout.size}rem`,
        "line-height": "1",
        transform: "translate(-50%, 0)",
        "text-shadow": "0 4px 0 var(--bg-color)",
      }}
    >
      {props.shout.text}
    </div>
  );
}

function BannerView(props: { banner: Banner }): JSXElement {
  let ref: HTMLDivElement | undefined;
  onMount(() => {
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
        {props.banner.title}
      </div>
      <div class="text-sm text-sub">{props.banner.sub}</div>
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
        { transform: enter, opacity: 0 },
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
        transform: "translate(-50%, -50%)",
        "text-shadow": "0 3px 0 var(--bg-color)",
      }}
    >
      {props.hype.text}
    </div>
  );
}
