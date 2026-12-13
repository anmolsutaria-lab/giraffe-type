import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
  untrack,
} from "solid-js";

import { cn } from "../../../utils/cn";
import { BackgroundFx } from "../test/boss-fight/background";
import {
  muffle,
  muted,
  onBeat,
  setMusicIntensity,
  setMuted,
  sfx,
  startMusic,
  stopMusic,
} from "../test/boss-fight/sfx";
import { nextVibe, Vibe } from "../test/boss-fight/vibes";
import { ENEMIES, HYPE, PICKUPS, UPGRADES } from "./content";
import { gradeFor, InvadersGame, Snapshot } from "./game";

type Shout = { id: number; text: string; color: string; size: number };
type Hype = {
  id: number;
  text: string;
  x: number;
  y: number;
  rotate: number;
  color: string;
};
type Banner = { id: number; title: string; sub: string; color: string };

function pick<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return v === "" ? fallback : v;
}

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const INVADERS_CSS = `
.gt-inv-hype { transform: translate(-50%, -50%) rotate(var(--r)); animation: gt-inv-hype 1.2s ease-out forwards; }
@keyframes gt-inv-hype {
  0% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--r)) scale(0.2); }
  20% { opacity: 1; transform: translate(-50%, -50%) rotate(var(--r)) scale(1.25); }
  70% { opacity: 1; transform: translate(-50%, -50%) rotate(var(--r)) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -90%) rotate(var(--r)) scale(1); }
}
.gt-inv-shout { transform: translateX(-50%); animation: gt-inv-shout 1s ease-out forwards; }
@keyframes gt-inv-shout {
  0% { opacity: 0; transform: translateX(-50%) scale(2.2); }
  25% { opacity: 0.9; transform: translateX(-50%) scale(0.95); }
  75% { opacity: 0.9; transform: translateX(-50%) scale(1); }
  100% { opacity: 0; transform: translateX(-50%) translateY(-20px); }
}
.gt-inv-pop { animation: gt-inv-pop 0.22s ease-out; }
@keyframes gt-inv-pop { from { opacity: 0; scale: 1.5; } to { opacity: 1; scale: 1; } }
.gt-inv-rainbow { animation: gt-inv-rainbow 0.6s linear infinite; }
@keyframes gt-inv-rainbow {
  0%, 100% { color: #7fb069; } 25% { color: #ff7eb6; } 50% { color: #5fd4ff; } 75% { color: #f2c84b; }
}
@media (prefers-reduced-motion: reduce) {
  .gt-inv-hype, .gt-inv-shout, .gt-inv-pop, .gt-inv-rainbow { animation: none; }
}
`;

export function InvadersPage(): JSXElement {
  let canvasRef: HTMLCanvasElement | undefined;
  let bgRef: HTMLCanvasElement | undefined;
  let boxRef: HTMLDivElement | undefined;
  let game: InvadersGame | undefined;
  let background: BackgroundFx | undefined;
  let unsubscribeBeat: (() => void) | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  const timeouts: ReturnType<typeof setTimeout>[] = [];

  const [snap, setSnap] = createSignal<Snapshot | null>(null);
  const [shoutLine, setShout] = createSignal<Shout | null>(null);
  const [hypes, setHypes] = createSignal<Hype[]>([]);
  const [banner, setBanner] = createSignal<Banner | null>(null);
  const [vibe, setVibe] = createSignal<Vibe>(nextVibe(undefined));
  const [feed, setFeed] = createSignal<
    { id: number; text: string; color: string }[]
  >([]);
  const addFeed = (text: string, color: string): void => {
    const fid = ++id;
    setFeed((f) => [...f.slice(-5), { id: fid, text, color }]);
    timeouts.push(
      setTimeout(() => setFeed((f) => f.filter((x) => x.id !== fid)), 3500),
    );
  };
  let id = 0;
  let shoutTimeout: ReturnType<typeof setTimeout> | undefined;
  let bannerTimeout: ReturnType<typeof setTimeout> | undefined;

  const palette = (): string[] => untrack(vibe).colors;

  const shout = (text: string, color: string, size = 3.5): void => {
    clearTimeout(shoutTimeout);
    setShout({ id: ++id, text, color, size });
    shoutTimeout = setTimeout(() => setShout(null), 1000);
  };
  const hype = (text: string, color?: string): void => {
    const hid = ++id;
    setHypes((h) => [
      ...h.slice(-5),
      {
        id: hid,
        text,
        x: 8 + Math.random() * 84,
        y:
          Math.random() < 0.5
            ? 8 + Math.random() * 18
            : 62 + Math.random() * 22,
        rotate: (Math.random() - 0.5) * 30,
        color: color ?? pick(palette()) ?? "#fff",
      },
    ]);
    timeouts.push(
      setTimeout(() => setHypes((h) => h.filter((x) => x.id !== hid)), 1200),
    );
  };
  const showBanner = (
    title: string,
    sub: string,
    color: string,
    ms = 2000,
  ): void => {
    clearTimeout(bannerTimeout);
    setBanner({ id: ++id, title, sub, color });
    bannerTimeout = setTimeout(() => setBanner(null), ms);
  };
  const pulse = (color: string, alpha: number): void =>
    background?.pulse(color, alpha);
  const shakeBox = (s: number, ms = 300): void => {
    if (!boxRef || reducedMotion()) return;
    boxRef.animate(
      [
        { transform: "translate(0,0)" },
        { transform: `translate(${-s}px, ${s * 0.6}px)` },
        { transform: `translate(${s}px, ${-s * 0.4}px)` },
        { transform: "translate(0,0)" },
      ],
      { duration: ms, composite: "add" },
    );
  };
  const changeVibe = (): void => {
    const v = nextVibe(untrack(vibe));
    setVibe(v);
    document.body.style.transition = "background-color 600ms ease";
    document.body.style.backgroundColor = v.tint;
  };

  const onEvent = (
    e: Parameters<ConstructorParameters<typeof InvadersGame>[1]>[0],
  ): void => {
    const main = cssVar("--main-color", "#7fb069");
    const error = cssVar("--error-color", "#c9594b");
    switch (e.type) {
      case "hit":
        sfx.hit(Math.min(e.combo, 40));
        pulse(pick(palette()) ?? main, 0.03);
        if (Math.random() < 0.07) hype(pick(HYPE) ?? "W");
        break;
      case "miss":
        sfx.typo();
        shakeBox(3, 120);
        break;
      case "jam":
        sfx.alarm();
        shout("OVERHEATED", error, 4);
        pulse(error, 0.4);
        break;
      case "snipe":
        sfx.crit();
        if (Math.random() < 0.3) {
          hype(
            pick(["SNIPED", "INTERCEPTED", "DENIED", "NOT TODAY"]) ?? "SNIPED",
          );
        }
        break;
      case "kill":
        if (e.kind === "boss") sfx.shieldBreak();
        else sfx.kill();
        pulse(pick(palette()) ?? main, 0.12);
        shakeBox(e.kind === "tank" || e.kind === "boss" ? 10 : 4, 200);
        if (e.kind === "gold") shout("JACKPOT", "#f2c84b", 4);
        if (e.elite) {
          shout(`${e.name.toUpperCase()} DOWN`, pick(palette()) ?? main, 3.5);
          pulse("#ffffff", 0.25);
        }
        addFeed(
          `${e.name} +${Math.round(e.points)}`,
          e.elite ? "#f2c84b" : "var(--text-color)",
        );
        break;
      case "streak":
        sfx.streak(4);
        shout(e.name, pick(palette()) ?? main, 4.5);
        pulse(pick(palette()) ?? main, 0.35);
        break;
      case "combo":
        sfx.combo(Math.min(6, Math.floor(e.combo / 25) + 1));
        shout(e.name, pick(palette()) ?? main, 4.5);
        hype(`${e.combo} COMBO`);
        break;
      case "comboLost":
        hype(`${e.combo} COMBO LOST`, "#8a8a8a");
        break;
      case "fever":
        sfx.fever();
        changeVibe();
        showBanner("FEVER", "double points, rainbow lasers", main, 1300);
        for (let i = 0; i < 3; i++) hype("FEVER");
        break;
      case "feverEnd":
        hype("fever over", "#8a8a8a");
        break;
      case "hurt":
        sfx.attacked();
        muffle(1.2);
        pulse(error, 0.6);
        shakeBox(18, 450);
        shout(e.hearts <= 1 ? "LAST HEART" : "HULL BREACH", error, 4.5);
        break;
      case "secondChance":
        sfx.revive();
        showBanner(
          "SECOND CHANCE",
          "back from the dead with 1 heart",
          main,
          1800,
        );
        pulse(main, 0.8);
        break;
      case "event":
        if (e.good) sfx.pickup();
        else sfx.siren();
        showBanner(e.name, e.text, e.good ? main : error, 1600);
        pulse(e.good ? "#f2c84b" : error, 0.45);
        shakeBox(10, 300);
        changeVibe();
        break;
      case "elite":
        hype(`${e.name} ELITE`, "#f2c84b");
        break;
      case "reroll":
        sfx.tick();
        hype("REROLLED", "#f2b63a");
        break;
      case "berserk":
        sfx.rage();
        shout("BERSERK", error, 5);
        pulse(error, 0.6);
        break;
      case "leech":
        sfx.bite();
        shout("LEECH ON YOU", "#a0e070", 3.5);
        break;
      case "danger":
        sfx.heartbeat();
        pulse(error, 0.25);
        break;
      case "shieldHit":
        sfx.shieldBlock();
        shout("SHIELD UP", "#7f9fff", 3.5);
        break;
      case "pickup":
        sfx.pickup();
        pulse(PICKUPS[e.kind].color, 0.35);
        if (e.kind === "nuke") {
          sfx.nuke();
          shout("NUKE", PICKUPS.nuke.color, 6);
        }
        break;
      case "bomb":
        sfx.boom();
        muffle(1.5);
        shout("BOMB", "#ff6a3d", 6);
        pulse("#ff6a3d", 0.7);
        shakeBox(26, 600);
        break;
      case "overdriveReady":
        sfx.ready();
        shout("OVERDRIVE READY", main, 3.5);
        hype("PRESS SPACE", main);
        break;
      case "overdrive":
        sfx.ultimate();
        shout("OVERDRIVE", "#ffffff", 6);
        changeVibe();
        break;
      case "wave":
        changeVibe();
        sfx.zone();
        if (e.boss) {
          sfx.siren();
          showBanner(`BOSS: ${e.boss.name}`, e.boss.text, error, 2600);
        } else {
          showBanner(
            `WAVE ${e.wave}`,
            e.mutators.length > 0
              ? e.mutators.map((m) => `${m.name}: ${m.text}`).join(" + ")
              : "get ready",
            main,
            2400,
          );
        }
        break;
      case "waveClear":
        sfx.bountyWin();
        shout(e.perfect ? "PERFECT WAVE" : "WAVE CLEAR", main, 5);
        pulse(main, 0.5);
        break;
      case "shop":
        sfx.chest();
        break;
      case "bought":
        sfx.relic();
        shout(e.upgrade.name.toUpperCase(), main, 3.5);
        break;
      case "cantAfford":
        sfx.bountyFail();
        hype("NOT ENOUGH COINS", "#8a8a8a");
        break;
      case "bossLine":
        hype(e.line, error);
        break;
      case "bossPart":
        sfx.boom();
        shakeBox(14, 400);
        break;
      case "bossDown":
        sfx.nuke();
        muffle(2);
        showBanner(
          `${e.name} DESTROYED`,
          `+${Math.round(e.points)}`,
          main,
          2600,
        );
        for (let i = 0; i < 4; i++) {
          hype(pick(["BOSS DOWN", "GG", "NO DIFF", "OBLITERATED"]) ?? "GG");
        }
        pulse("#ffffff", 0.9);
        break;
      case "beamCharge":
        sfx.charge(false);
        shout("TYPE THE BLUE WORD", "#5fd4ff", 3.5);
        break;
      case "beamBlocked":
        sfx.block(true);
        shout("DEFLECTED", "#5fd4ff", 4.5);
        break;
      case "regrow":
        sfx.rage();
        hype("A HEAD GREW BACK", "#e083d6");
        break;
      case "newBest":
        sfx.newBest();
        shout("NEW BEST", "#f2c84b", 4.5);
        break;
      case "gameOver":
        stopMusic();
        sfx.dead();
        muffle(3);
        shakeBox(30, 800);
        break;
    }
  };

  const onKey = (ev: KeyboardEvent): void => {
    if (!game || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (game.key(ev.key)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  };

  const onResize = (): void => {
    game?.resize();
    background?.resize();
  };

  onMount(() => {
    if (!canvasRef || !bgRef) return;
    background = new BackgroundFx(bgRef);
    game = new InvadersGame(canvasRef, onEvent);
    game.colors = {
      main: cssVar("--main-color", "#7fb069"),
      text: cssVar("--text-color", "#d3dbd4"),
      sub: cssVar("--sub-color", "#5a6b5f"),
      error: cssVar("--error-color", "#c9594b"),
      bg: cssVar("--bg-color", "#1c211e"),
    };
    game.start();
    changeVibe();
    void fetch("/languages/english_1k.json")
      .then(async (r) => (await r.json()) as { words?: string[] })
      .then((data) => {
        if (data.words) game?.setWords(data.words);
      })
      .catch(() => undefined);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    unsubscribeBeat = onBeat(({ downbeat }) => {
      if (game?.phase !== "wave") return;
      pulse(pick(palette()) ?? "#fff", downbeat ? 0.09 : 0.05);
      background?.beat(downbeat);
    });
    poll = setInterval(() => {
      if (!game) return;
      const s = game.snapshot();
      setSnap(s);
      const live = s.phase === "wave" && !s.paused;
      if (live) {
        startMusic();
        setMusicIntensity(s.combo >= 25 || s.boss ? 3 : 2);
      } else {
        stopMusic();
      }
      background?.set(
        untrack(vibe).background,
        palette(),
        live || s.phase === "shop",
        1 + Math.min(s.combo, 80) / 40,
      );
    }, 60);
    if (import.meta.env.DEV) {
      (window as unknown as { __inv: InvadersGame }).__inv = game;
    }
  });

  onCleanup(() => {
    game?.stop();
    background?.stop();
    stopMusic();
    unsubscribeBeat?.();
    clearInterval(poll);
    clearTimeout(shoutTimeout);
    clearTimeout(bannerTimeout);
    timeouts.forEach((t) => clearTimeout(t));
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    document.body.style.removeProperty("background-color");
    document.body.style.removeProperty("transition");
  });

  const hearts = (): boolean[] => {
    const s = snap();
    if (!s) return [];
    return Array.from({ length: s.maxHearts }, (_, i) => i < s.hearts);
  };

  return (
    <div class="content-grid">
      <style>{INVADERS_CSS}</style>
      <canvas
        ref={(el) => (bgRef = el)}
        class="pointer-events-none fixed inset-0 -z-10 size-full"
      ></canvas>
      <div class="grid gap-3 select-none">
        {/* HUD */}
        <div
          class="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl px-5 py-3"
          style={{
            "background-color": `color-mix(in srgb, ${vibe().colors[0]} 9%, var(--sub-alt-color))`,
          }}
        >
          <div class="flex gap-1 text-2xl">
            <For each={hearts()}>
              {(full) => (
                <i
                  class={cn(
                    "fas fa-heart",
                    full ? "text-error" : "text-bg opacity-60",
                  )}
                ></i>
              )}
            </For>
            <Show when={(snap()?.shields ?? 0) > 0}>
              <span class="ml-1 text-xl" style={{ color: "#7f9fff" }}>
                <i class="fas fa-shield-alt"></i>
              </span>
            </Show>
          </div>
          <div class="grid">
            <span class="text-xs text-sub">wave</span>
            <span class="text-2xl text-text tabular-nums">
              {snap()?.wave ?? 0}
            </span>
          </div>
          <div class="grid">
            <span class="text-xs text-sub">combo x{snap()?.mult ?? 1}</span>
            <span
              class={cn(
                "text-2xl tabular-nums",
                (snap()?.fever ?? 0) > 0
                  ? "gt-inv-rainbow"
                  : (snap()?.combo ?? 0) >= 10
                    ? "text-main"
                    : "text-sub",
              )}
            >
              {snap()?.combo ?? 0}
            </span>
          </div>
          <div class="grid min-w-40 gap-1">
            <span class="text-xs text-sub">
              <i class="fas fa-fw fa-meteor"></i>{" "}
              {(snap()?.overdrive ?? 0) >= 100
                ? "OVERDRIVE: press space"
                : "overdrive"}
            </span>
            <div class="h-2 overflow-hidden rounded bg-bg">
              <div
                class={cn(
                  "h-full",
                  (snap()?.overdrive ?? 0) >= 100
                    ? "animate-pulse bg-main"
                    : "bg-text/60",
                )}
                style={{ width: `${snap()?.overdrive ?? 0}%` }}
              ></div>
            </div>
          </div>
          <div class="grid min-w-28 gap-1">
            <span
              class={cn("text-xs", snap()?.jammed ? "text-error" : "text-sub")}
            >
              <i class="fas fa-fw fa-thermometer-half"></i>{" "}
              {snap()?.jammed ? "JAMMED" : "gun heat"}
            </span>
            <div class="h-2 overflow-hidden rounded bg-bg">
              <div
                class={cn(
                  "h-full",
                  (snap()?.heat ?? 0) > 66 || snap()?.jammed
                    ? "bg-error"
                    : "bg-text/50",
                )}
                style={{
                  width: `${snap()?.jammed ? 100 : (snap()?.heat ?? 0)}%`,
                }}
              ></div>
            </div>
          </div>
          <div class="text-sm text-sub">
            <i class="fas fa-fw fa-bomb"></i> {snap()?.bombs ?? 0} bombs{" "}
            <span class="text-xs">(enter)</span>
          </div>
          <div class="text-sm" style={{ color: "#f2b63a" }}>
            <i class="fas fa-fw fa-coins"></i> {snap()?.coins ?? 0}
          </div>
          <div class="ml-auto grid justify-items-end">
            <span class="text-3xl text-text tabular-nums">
              {snap()?.score ?? 0}
            </span>
            <span class="text-xs text-sub tabular-nums">
              best {snap()?.best ?? 0}
            </span>
          </div>
          <button
            type="button"
            class="rounded bg-bg px-2 py-0.5 text-sub hover:text-text"
            title={muted() ? "unmute" : "mute"}
            onClick={() => setMuted(!muted())}
          >
            <i
              class={cn(
                "fas fa-fw",
                muted() ? "fa-volume-mute" : "fa-volume-up",
              )}
            ></i>
          </button>
          {/* status chips */}
          <div class="flex w-full flex-wrap gap-2 text-xs">
            <span
              class="rounded px-2 py-0.5 text-bg"
              style={{ background: vibe().colors[0] }}
            >
              <i class="fas fa-fw fa-palette"></i> {vibe().name}
            </span>
            <For each={snap()?.mutators ?? []}>
              {(m) => (
                <span class="rounded bg-text px-2 py-0.5 text-bg">
                  <i class="fas fa-fw fa-dice"></i> {m}
                </span>
              )}
            </For>
            <Show when={snap()?.event}>
              {(ev) => (
                <span class="rounded bg-error px-2 py-0.5 text-bg">
                  <i class="fas fa-fw fa-exclamation-triangle"></i> {ev()}
                </span>
              )}
            </Show>
            <Show when={(snap()?.warp ?? 0) > 0}>
              <span class="rounded bg-main px-2 py-0.5 text-bg">
                WARP {Math.ceil(snap()?.warp ?? 0)}s
              </span>
            </Show>
            <Show when={snap()?.leeched}>
              <span
                class="rounded px-2 py-0.5 text-bg"
                style={{ background: "#a0e070" }}
              >
                LEECHED: kill it
              </span>
            </Show>
            <Show when={snap()?.boss}>
              {(b) => (
                <span class="rounded bg-error px-2 py-0.5 text-bg">
                  <i class="fas fa-fw fa-skull"></i> {b().name} {b().parts}/
                  {b().max}
                </span>
              )}
            </Show>
            <Show when={(snap()?.fever ?? 0) > 0}>
              <span class="rounded bg-main px-2 py-0.5 text-bg">
                <i class="fas fa-fw fa-fire"></i> FEVER{" "}
                {Math.ceil(snap()?.fever ?? 0)}s
              </span>
            </Show>
            <Show when={(snap()?.freeze ?? 0) > 0}>
              <span
                class="rounded px-2 py-0.5 text-bg"
                style={{ background: PICKUPS.freeze.color }}
              >
                FREEZE {Math.ceil(snap()?.freeze ?? 0)}s
              </span>
            </Show>
            <Show when={(snap()?.rapid ?? 0) > 0}>
              <span
                class="rounded px-2 py-0.5 text-bg"
                style={{ background: PICKUPS.rapid.color }}
              >
                RAPID FIRE {Math.ceil(snap()?.rapid ?? 0)}s
              </span>
            </Show>
            <Show when={(snap()?.slowmo ?? 0) > 0}>
              <span
                class="rounded px-2 py-0.5 text-bg"
                style={{ background: PICKUPS.slowmo.color }}
              >
                SLOW-MO {Math.ceil(snap()?.slowmo ?? 0)}s
              </span>
            </Show>
            <For
              each={UPGRADES.filter(
                (u) =>
                  (snap()?.upgrades[u.id] ?? 0) > 0 &&
                  u.id !== "repair" &&
                  u.id !== "bombbay",
              )}
            >
              {(u) => (
                <span
                  class="rounded bg-bg px-2 py-0.5 text-text"
                  title={u.text}
                >
                  {u.name}
                  <Show when={(snap()?.upgrades[u.id] ?? 0) > 1}>
                    {" "}
                    x{snap()?.upgrades[u.id]}
                  </Show>
                </span>
              )}
            </For>
            <span class="ml-auto text-sub">
              tab pauses · backspace drops your target
            </span>
          </div>
        </div>

        {/* the game */}
        <div
          ref={(el) => (boxRef = el)}
          class="relative overflow-hidden rounded-xl"
          style={{
            height: "calc(100vh - 290px)",
            "min-height": "420px",
            "background-color":
              "color-mix(in srgb, var(--bg-color) 70%, transparent)",
          }}
        >
          <canvas
            ref={(el) => (canvasRef = el)}
            class="absolute inset-0 size-full"
          ></canvas>

          <Show when={banner()} keyed>
            {(b) => (
              <div class="gt-inv-pop pointer-events-none absolute top-1/3 left-1/2 z-10 -translate-x-1/2 rounded-xl bg-bg/90 px-8 py-3 text-center shadow-lg">
                <div class="text-3xl" style={{ color: b.color }}>
                  {b.title}
                </div>
                <div class="text-sm text-sub">{b.sub}</div>
              </div>
            )}
          </Show>

          <Show when={snap()?.paused}>
            <Overlay title="paused" sub="press tab to keep going" />
          </Show>

          <Show when={snap()?.phase === "ready"}>
            <Overlay
              title="word invaders"
              sub="enemies carry words. type a word to shoot it down before it reaches you"
              word="start"
              buffer={snap()?.buffer ?? ""}
            >
              <div class="grid max-w-xl grid-cols-2 gap-x-6 gap-y-1 text-left text-sm text-sub">
                <span>type a first letter to lock on</span>
                <span>enter: bomb (clears the screen)</span>
                <span>finish the word to kill it</span>
                <span>space: overdrive laser when full</span>
                <span>backspace: drop your target</span>
                <span>tab: pause</span>
                <span>one-letter bullets: type them to shoot them down</span>
                <span>missing heats your gun. too hot and it jams</span>
              </div>
            </Overlay>
          </Show>

          <Show when={snap()?.phase === "shop"}>
            <div class="absolute inset-0 z-10 grid place-items-center bg-bg/80">
              <div class="grid w-full max-w-3xl gap-4 p-6">
                <div class="flex items-baseline justify-between">
                  <span class="text-3xl text-main">shop</span>
                  <span class="text-xl" style={{ color: "#f2b63a" }}>
                    <i class="fas fa-coins"></i> {snap()?.coins ?? 0}
                  </span>
                </div>
                <div class="text-sm text-sub">
                  type a word to buy. type <b class="text-text">next</b> for
                  wave {(snap()?.wave ?? 0) + 1}
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <For each={snap()?.shop ?? []}>
                    {(o) => (
                      <div
                        class={cn(
                          "grid gap-1 rounded-lg bg-sub-alt p-4",
                          (snap()?.coins ?? 0) < o.cost && "opacity-50",
                        )}
                      >
                        <div class="flex items-baseline justify-between">
                          <span class="text-lg text-text">
                            {o.upgrade.name}
                          </span>
                          <span style={{ color: "#f2b63a" }}>{o.cost}</span>
                        </div>
                        <span class="text-sm text-sub">{o.upgrade.text}</span>
                        <TypeWord word={o.word} buffer={snap()?.buffer ?? ""} />
                      </div>
                    )}
                  </For>
                </div>
                <div class="flex items-center justify-center gap-6">
                  <TypeWord word="next" buffer={snap()?.buffer ?? ""} big />
                  <span class="grid justify-items-center text-xs text-sub">
                    <TypeWord
                      word={snap()?.rerollWord ?? "reroll"}
                      buffer={snap()?.buffer ?? ""}
                    />
                    new upgrades for {snap()?.rerollCost ?? 0} coins
                  </span>
                </div>
              </div>
            </div>
          </Show>

          <Show when={snap()?.phase === "over"}>
            <Overlay
              title="ship destroyed"
              sub={`wave ${snap()?.wave ?? 0} · ${snap()?.kills ?? 0} kills · max combo ${snap()?.maxCombo ?? 0} · ${snap()?.accuracy ?? 100}% accuracy`}
              word="again"
              buffer={snap()?.buffer ?? ""}
            >
              <div class="text-5xl text-main tabular-nums">
                {snap()?.score ?? 0}{" "}
                <span class="text-2xl text-sub">
                  {gradeFor(snap()?.score ?? 0)}
                </span>
              </div>
              <div class="text-sm text-sub">best {snap()?.best ?? 0}</div>
            </Overlay>
          </Show>

          <div class="pointer-events-none absolute top-3 right-3 z-10 grid justify-items-end gap-1 text-xs">
            <For each={feed()}>
              {(f) => (
                <span
                  class="gt-inv-pop rounded bg-bg/70 px-2 py-0.5"
                  style={{ color: f.color }}
                >
                  {f.text}
                </span>
              )}
            </For>
          </div>
          <For each={hypes()}>
            {(h) => (
              <div
                class="gt-inv-hype pointer-events-none absolute z-20 text-2xl whitespace-nowrap"
                style={{
                  left: `${h.x}%`,
                  top: `${h.y}%`,
                  color: h.color,
                  "--r": `${h.rotate}deg`,
                  "text-shadow": "0 3px 0 var(--bg-color)",
                }}
              >
                {h.text}
              </div>
            )}
          </For>
          <Show when={shoutLine()} keyed>
            {(s) => (
              <div
                class="gt-inv-shout pointer-events-none absolute bottom-24 left-1/2 z-20 whitespace-nowrap"
                style={{
                  color: s.color,
                  "font-size": `${s.size}rem`,
                  "line-height": "1",
                  "text-shadow": "0 4px 0 var(--bg-color)",
                }}
              >
                {s.text}
              </div>
            )}
          </Show>
        </div>

        <EnemyLegend />
      </div>
    </div>
  );
}

function Overlay(props: {
  title: string;
  sub: string;
  word?: string;
  buffer?: string;
  children?: JSXElement;
}): JSXElement {
  return (
    <div class="absolute inset-0 z-10 grid place-items-center bg-bg/75">
      <div class="grid justify-items-center gap-4 p-6 text-center">
        <div class="text-5xl text-main">{props.title}</div>
        <div class="max-w-xl text-sub">{props.sub}</div>
        {props.children}
        <Show when={props.word}>
          {(w) => (
            <div class="grid justify-items-center gap-1">
              <span class="text-xs text-sub">type</span>
              <TypeWord word={w()} buffer={props.buffer ?? ""} big />
            </div>
          )}
        </Show>
      </div>
    </div>
  );
}

function TypeWord(props: {
  word: string;
  buffer: string;
  big?: boolean;
}): JSXElement {
  const typed = (): number =>
    props.word.startsWith(props.buffer) ? props.buffer.length : 0;
  return (
    <span
      class={cn(
        "rounded bg-bg px-3 py-1 font-mono tracking-wider",
        props.big ? "text-3xl" : "text-lg",
      )}
    >
      <span class="text-main">{props.word.slice(0, typed())}</span>
      <span class="text-text">{props.word.slice(typed())}</span>
    </span>
  );
}

function EnemyLegend(): JSXElement {
  const kinds = (Object.keys(ENEMIES) as (keyof typeof ENEMIES)[]).filter(
    (k) => ENEMIES[k].weight > 0 || k === "bomblet",
  );
  return (
    <div class="flex flex-wrap gap-2 text-xs text-sub">
      <For each={kinds}>
        {(k) => (
          <span class="rounded bg-sub-alt px-2 py-1" title={ENEMIES[k].text}>
            <span style={{ color: ENEMIES[k].color }}>●</span> {ENEMIES[k].name}
          </span>
        )}
      </For>
    </div>
  );
}
