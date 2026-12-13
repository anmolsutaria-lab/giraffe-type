import { createSignal, JSXElement, onCleanup, Show } from "solid-js";

import { textInsertedEvent } from "../../../input/helpers/after-input";
import { getAppliedFunboxes } from "../../../states/test";
import {
  bossFight,
  bossFightEvent,
  bossFightInput,
  getBossFightDeathReason,
  bossMaxHp,
  bossName,
  comboMultiplier,
} from "../../../test/engine/funbox/boss-fight";
import { fail } from "../../../test/test-logic";
import { cn } from "../../../utils/cn";

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** HUD for the boss_fight funbox: boss bar, player bar, combo counter. */
export function BossFight(): JSXElement {
  return (
    <Show when={getAppliedFunboxes().includes("boss_fight")}>
      <BossFightHud />
    </Show>
  );
}

function BossFightHud(): JSXElement {
  let hudRef: HTMLDivElement | undefined;
  let bossBarRef: HTMLDivElement | undefined;
  let comboRef: HTMLDivElement | undefined;

  const [callout, setCallout] = createSignal<{
    text: string;
    tone: "main" | "error" | "text";
  } | null>(null);
  let calloutTimeout: ReturnType<typeof setTimeout> | undefined;

  const showCallout = (
    text: string,
    tone: "main" | "error" | "text",
    ms = 900,
  ): void => {
    clearTimeout(calloutTimeout);
    setCallout({ text, tone });
    calloutTimeout = setTimeout(() => setCallout(null), ms);
  };

  const shake = (el: HTMLElement | undefined, strength: number): void => {
    if (!el || reducedMotion()) return;
    const s = strength;
    el.animate(
      [
        { transform: "translate(0, 0)" },
        { transform: `translate(${-s}px, ${s / 2}px)` },
        { transform: `translate(${s}px, ${-s / 2}px)` },
        { transform: `translate(${-s / 2}px, 0)` },
        { transform: "translate(0, 0)" },
      ],
      { duration: 220, easing: "ease-out" },
    );
  };

  const pop = (el: HTMLElement | undefined, scale: number): void => {
    if (!el || reducedMotion()) return;
    el.animate(
      [
        { transform: "scale(1)" },
        { transform: `scale(${scale})` },
        { transform: "scale(1)" },
      ],
      { duration: 160, easing: "ease-out" },
    );
  };

  const unsubscribeInput = textInsertedEvent.subscribe((correct) => {
    if (!bossFightInput(correct)) return;
    // let the current input event finish before ending the test
    setTimeout(() => fail(getBossFightDeathReason()), 0);
  });

  const unsubscribe = bossFightEvent.subscribe((e) => {
    switch (e.type) {
      case "hit":
        if (bossFight.combo() % 5 === 0) pop(comboRef, 1.12);
        break;
      case "crit":
        shake(bossBarRef, 6);
        pop(comboRef, 1.3);
        showCallout(`crit ${e.damage}`, "main");
        break;
      case "hurt":
        shake(hudRef, 5);
        if (e.brokenCombo >= 10) {
          showCallout(`combo broken (${e.brokenCombo})`, "error");
        }
        break;
      case "kill":
        pop(bossBarRef, 1.04);
        showCallout(`${e.name} down`, "text", 1400);
        break;
      case "dead":
        showCallout("you died", "error", 3000);
        break;
    }
  });
  onCleanup(() => {
    unsubscribe();
    unsubscribeInput();
    clearTimeout(calloutTimeout);
  });

  const bossPct = (): number =>
    Math.max(0, (bossFight.bossHp() / bossMaxHp()) * 100);
  const playerPct = (): number =>
    (bossFight.playerHp() / bossFight.playerMaxHp) * 100;
  const playerLow = (): boolean => playerPct() <= 30;

  return (
    <div
      ref={(el) => (hudRef = el)}
      class="relative mb-6 grid grid-cols-[1fr_auto] items-end gap-x-8 text-base select-none"
      data-ui-element="bossFightHud"
    >
      <div class="grid gap-2">
        <div class="flex items-baseline justify-between text-sm">
          <span class="text-text">{bossName()}</span>
          <span class="text-sub">
            lv {bossFight.level()} · {Math.ceil(bossFight.bossHp())}/
            {bossMaxHp()}
          </span>
        </div>
        <div
          ref={(el) => (bossBarRef = el)}
          class="h-3 overflow-hidden rounded-(--roundness) bg-sub-alt"
        >
          <div
            class="h-full bg-error transition-[width] duration-150 ease-out"
            style={{ width: `${bossPct()}%` }}
          ></div>
        </div>

        <div class="mt-1 flex items-center gap-3 text-sm">
          <span class="w-8 text-sub">you</span>
          <div class="h-1.5 flex-1 overflow-hidden rounded-(--roundness) bg-sub-alt">
            <div
              class={cn(
                "h-full transition-[width,background-color] duration-200 ease-out",
                playerLow() ? "bg-error" : "bg-main",
              )}
              style={{ width: `${playerPct()}%` }}
            ></div>
          </div>
          <span
            class={cn(
              "w-8 text-right tabular-nums",
              playerLow() ? "text-error" : "text-sub",
            )}
          >
            {bossFight.playerHp()}
          </span>
        </div>
      </div>

      <div class="grid min-w-20 justify-items-end leading-none">
        <div
          ref={(el) => (comboRef = el)}
          class={cn(
            "origin-right text-[2.5rem] tabular-nums transition-colors",
            bossFight.combo() >= 15 ? "text-main" : "text-sub",
          )}
        >
          {bossFight.combo()}
        </div>
        <div class="mt-1 text-sm text-sub">combo · {comboMultiplier()}x</div>
      </div>

      <Show when={callout()}>
        {(c) => (
          <div
            class={cn(
              "pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 text-sm whitespace-nowrap",
              {
                "text-main": c().tone === "main",
                "text-error": c().tone === "error",
                "text-text": c().tone === "text",
              },
            )}
          >
            {c().text}
          </div>
        )}
      </Show>
    </div>
  );
}
