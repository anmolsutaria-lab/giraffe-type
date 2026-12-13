import {
  createEffect,
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import { Portal } from "solid-js/web";

import { textInsertedEvent } from "../../../input/helpers/after-input";
import { getAppliedFunboxes } from "../../../states/test";
import {
  BossDef,
  bossFight,
  bossFightEvent,
  bossFightInput,
  bossFightTick,
  comboMultiplier,
  getBossFightDeathReason,
} from "../../../test/engine/funbox/boss-fight";
import { fail } from "../../../test/test-logic";
import { cn } from "../../../utils/cn";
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

/** HUD + effects for the boss fight game mode. */
export function BossFight(): JSXElement {
  return (
    <Show when={getAppliedFunboxes().includes("boss_fight")}>
      <BossFightHud />
    </Show>
  );
}

type Floater = {
  id: number;
  text: string;
  x: number;
  y: number;
  tone: "text" | "main" | "error" | "sub";
  big: boolean;
};

type Banner = { title: string; sub: string; tone: "main" | "error" | "text" };

function BossFightHud(): JSXElement {
  let hudRef: HTMLDivElement | undefined;
  let portraitRef: HTMLDivElement | undefined;
  let bossBarRef: HTMLDivElement | undefined;
  let comboRef: HTMLDivElement | undefined;
  let vignetteRef: HTMLDivElement | undefined;

  const [now, setNow] = createSignal(performance.now());
  const [floaters, setFloaters] = createSignal<Floater[]>([]);
  const [banner, setBanner] = createSignal<Banner | null>(null);
  const [flashing, setFlashing] = createSignal(false);
  let floaterId = 0;
  let bannerTimeout: ReturnType<typeof setTimeout> | undefined;
  let chargePulse: Animation | undefined;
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

  const float = (
    text: string,
    tone: Floater["tone"],
    big = false,
    spread = 40,
  ): void => {
    const id = ++floaterId;
    const x = 50 + (Math.random() - 0.5) * spread * 2;
    // start above the boss so numbers never sit on its face
    const y = -12 - Math.random() * 14;
    // keep it readable when typing fast
    setFloaters((f) => [
      ...f.slice(big ? -7 : -5),
      { id, text, x, y, tone, big },
    ]);
    setTimeout(() => setFloaters((f) => f.filter((it) => it.id !== id)), 900);
  };

  const showBanner = (b: Banner, ms = 1600): void => {
    clearTimeout(bannerTimeout);
    setBanner(b);
    bannerTimeout = setTimeout(() => setBanner(null), ms);
  };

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
      { duration: ms, easing: "ease-out" },
    );
  };

  const flashBoss = (): void => {
    animate(
      portraitRef,
      [
        { filter: "brightness(1.9)", transform: "scale(0.94)" },
        { filter: "brightness(1)", transform: "scale(1)" },
      ],
      { duration: 140, easing: "ease-out" },
    );
  };

  const stopChargePulse = (): void => {
    chargePulse?.cancel();
    chargePulse = undefined;
  };

  // input + timers
  const unsubscribeInput = textInsertedEvent.subscribe((correct) => {
    if (!bossFightInput(correct)) return;
    // let the current input event finish before ending the test
    setTimeout(() => fail(getBossFightDeathReason()), 0);
  });
  const interval = setInterval(() => {
    setNow(performance.now());
    if (bossFightTick()) {
      setTimeout(() => fail(getBossFightDeathReason()), 0);
    }
  }, 50);

  const unsubscribeEvents = bossFightEvent.subscribe((e) => {
    switch (e.type) {
      case "hit":
        if (bossFight.combo() % 3 === 0) flashBoss();
        float(`${e.damage}`, e.shielded ? "sub" : "text");
        if (bossFight.combo() % 5 === 0) {
          animate(
            comboRef,
            [
              { transform: "scale(1)" },
              { transform: "scale(1.15)" },
              { transform: "scale(1)" },
            ],
            { duration: 160, easing: "ease-out" },
          );
        }
        break;
      case "crit":
        flashBoss();
        float(`CRIT ${e.damage}`, "main", true, 20);
        shakeScreen(4, 200);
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
        float(`-${e.damage}`, "error");
        setFlashing(true);
        setTimeout(() => setFlashing(false), 120);
        if (e.brokenCombo >= 10) {
          float(`combo lost (${e.brokenCombo})`, "error", false, 10);
        }
        break;
      case "charge":
        chargePulse?.cancel();
        chargePulse = animate(
          portraitRef,
          [
            { transform: "scale(1) rotate(0deg)" },
            { transform: "scale(1.08) rotate(-3deg)" },
            { transform: "scale(1) rotate(0deg)" },
          ],
          { duration: 420, iterations: Infinity },
        );
        break;
      case "blocked":
        stopChargePulse();
        showBanner(
          { title: "BLOCKED", sub: `countered for ${e.damage}`, tone: "main" },
          1000,
        );
        flashBoss();
        float(`${e.damage}`, "main", true, 10);
        animate(
          portraitRef,
          [
            { transform: "translateX(0) rotate(0deg)" },
            { transform: "translateX(-14px) rotate(-10deg)" },
            { transform: "translateX(0) rotate(0deg)" },
          ],
          { duration: 350, easing: "ease-out" },
        );
        break;
      case "attacked":
        stopChargePulse();
        animate(
          portraitRef,
          [
            { transform: "scale(1) translateY(0)" },
            { transform: "scale(1.35) translateY(14px)" },
            { transform: "scale(1) translateY(0)" },
          ],
          { duration: 320, easing: "ease-in-out" },
        );
        shakeScreen(12, 420);
        animate(vignetteRef, [{ opacity: 1 }, { opacity: 0 }], {
          duration: 600,
          easing: "ease-out",
        });
        showBanner(
          {
            title: `-${e.damage} HP`,
            sub:
              e.healed > 0
                ? `${bossFight.name()} healed ${e.healed}`
                : "should've blocked that",
            tone: "error",
          },
          1100,
        );
        break;
      case "shieldBreak":
        showBanner(
          { title: "SHIELD BROKEN", sub: "full damage now", tone: "main" },
          1100,
        );
        shakeScreen(6, 250);
        break;
      case "rage":
        showBanner(
          { title: "ENRAGED", sub: "it's attacking faster", tone: "error" },
          1300,
        );
        shakeScreen(8, 350);
        break;
      case "kill":
        stopChargePulse();
        animate(
          portraitRef,
          [
            { transform: "scale(1) rotate(0deg)", opacity: 1 },
            { transform: "scale(1.2) rotate(-8deg)", opacity: 1, offset: 0.3 },
            { transform: "scale(0) rotate(40deg)", opacity: 0 },
          ],
          { duration: 450, easing: "ease-in" },
        );
        shakeScreen(10, 450);
        showBanner(
          {
            title: `${e.boss.name} defeated`,
            sub: `+${e.bonus} score, +20 hp`,
            tone: "main",
          },
          1800,
        );
        break;
      case "spawn":
        pendingSpawn = true;
        clearTimeout(spawnTimeout);
        spawnTimeout = setTimeout(() => {
          pendingSpawn = false;
          setPortraitBoss(bossFight.boss());
          animate(
            portraitRef,
            [
              { transform: "translateY(-60px) scale(0.6)", opacity: 0 },
              {
                transform: "translateY(6px) scale(1.05)",
                opacity: 1,
                offset: 0.7,
              },
              { transform: "translateY(0) scale(1)", opacity: 1 },
            ],
            { duration: 500, easing: "ease-out" },
          );
        }, 450);
        break;
      case "dead":
        stopChargePulse();
        showBanner(
          { title: "YOU DIED", sub: getBossFightDeathReason(), tone: "error" },
          4000,
        );
        shakeScreen(14, 500);
        break;
    }
  });

  // lag spike: blur the words while it charges
  createEffect(() => {
    const wrapper = typingTest()?.querySelector<HTMLElement>(
      '[data-ui-element="wordsWrapper"]',
    );
    if (!wrapper) return;
    wrapper.style.transition = "filter 300ms ease";
    wrapper.style.filter = bossFight.blurred() ? "blur(5px)" : "";
  });

  onMount(() => {
    // idle bob on the boss
    animate(
      portraitRef?.firstElementChild ?? undefined,
      [{ transform: "translateY(0)" }, { transform: "translateY(-4px)" }],
      {
        duration: 900,
        iterations: Infinity,
        direction: "alternate",
        easing: "ease-in-out",
      },
    );
  });

  onCleanup(() => {
    unsubscribeInput();
    unsubscribeEvents();
    clearInterval(interval);
    clearTimeout(bannerTimeout);
    clearTimeout(spawnTimeout);
    stopChargePulse();
    const wrapper = typingTest()?.querySelector<HTMLElement>(
      '[data-ui-element="wordsWrapper"]',
    );
    if (wrapper) wrapper.style.filter = "";
  });

  const bossPct = (): number =>
    Math.max(0, (bossFight.bossHp() / bossFight.maxHp()) * 100);
  const playerPct = (): number =>
    (bossFight.playerHp() / bossFight.playerMaxHp) * 100;
  const lowHp = (): boolean => playerPct() <= 35;
  const chargeLeftPct = (): number => {
    if (!bossFight.charging()) return 0;
    const elapsed = now() - bossFight.chargeStart();
    return Math.max(0, 100 - (elapsed / bossFight.chargeMs()) * 100);
  };
  const nextAttackIn = (): number =>
    Math.max(0, Math.ceil((bossFight.nextAttackAt() - now()) / 1000));

  return (
    <div
      ref={(el) => (hudRef = el)}
      class={cn(
        "relative mb-8 grid grid-cols-[auto_1fr_auto] items-center gap-6 rounded-xl bg-sub-alt p-5 text-base transition-colors select-none",
        flashing() && "bg-error/20",
      )}
      data-ui-element="bossFightHud"
    >
      {/* boss portrait */}
      <div class="relative size-24">
        <div ref={(el) => (portraitRef = el)} class="size-full">
          <div class="size-full">
            <BossPortrait
              boss={portraitBoss()}
              angry={bossFight.charging() || bossFight.raged()}
              shield={bossFight.shield()}
            />
          </div>
        </div>
        <For each={floaters()}>{(f) => <FloatingNumber floater={f} />}</For>
      </div>

      {/* boss info */}
      <div class="grid min-w-0 gap-2">
        <div class="flex items-baseline gap-3">
          <span class="truncate text-xl text-text">{bossFight.name()}</span>
          <span class="truncate text-sm text-sub">
            {bossFight.boss().title}
          </span>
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
                  <i class="fas fa-fw fa-hourglass-half"></i>
                  <span>next attack in {nextAttackIn()}s</span>
                  <span class="ml-auto truncate">
                    {bossFight.boss().gimmickText}
                  </span>
                </Show>
              </div>
            }
          >
            <div class="grid h-full grid-cols-[auto_1fr_auto] items-center gap-3 text-sm">
              <span class="text-error">
                <i class="fas fa-fw fa-exclamation-triangle"></i> attack
                incoming. type clean to block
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
      <div class="grid w-44 gap-2">
        <div class="flex items-end justify-between">
          <div
            ref={(el) => (comboRef = el)}
            class={cn(
              "origin-left text-4xl leading-none tabular-nums",
              bossFight.combo() >= 15 ? "text-main" : "text-sub",
            )}
          >
            {bossFight.combo()}
          </div>
          <div class="text-right text-xs leading-tight text-sub">
            combo
            <br />
            <span
              class={cn(
                "text-sm",
                comboMultiplier(bossFight.combo()) > 1
                  ? "text-main"
                  : "text-sub",
              )}
            >
              {comboMultiplier(bossFight.combo())}x dmg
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
          <span>
            <i class="fas fa-fw fa-star"></i> {bossFight.score()}
          </span>
        </div>
      </div>

      {/* banner */}
      <Show when={banner()}>{(b) => <BannerView banner={b()} />}</Show>

      {/* low hp vignette, flashes on hits */}
      <Portal>
        <div
          ref={(el) => (vignetteRef = el)}
          class="pointer-events-none fixed inset-0 z-50 transition-opacity duration-500"
          style={{
            "box-shadow": "inset 0 0 140px 30px var(--error-color)",
            opacity: lowHp() ? 0.55 : 0,
          }}
        ></div>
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
          transform: "translate(-50%, -14px) scale(1.1)",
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
        })}
      >
        {props.banner.title}
      </div>
      <div class="text-sm text-sub">{props.banner.sub}</div>
    </div>
  );
}
