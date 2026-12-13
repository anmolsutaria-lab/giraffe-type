import { For, JSXElement, Show } from "solid-js";

import { setConfig } from "../../../config/setters";
import { getConfig } from "../../../config/store";
import {
  Gamemode,
  GAMEMODES,
  isGamemodeFunbox,
} from "../../../constants/gamemodes";
import { navigate } from "../../../router/navigate";
import {
  BOSSES,
  getBossFightBest,
  gradeFor,
  POWER_WORDS,
  RELICS,
} from "../../../test/engine/funbox/boss-fight";
import {
  getLandminesBest,
  gradeFor as landminesGrade,
  HAZARDS,
  MINES,
  MUTATORS as LANDMINE_MUTATORS,
  PERKS,
  PICKUPS,
  ZONES,
} from "../../../test/engine/funbox/landmines";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { H2 } from "../../common/Headers";
import { getInvadersBest, gradeFor as invadersGrade } from "../invaders/game";
import { BossPortrait } from "../test/BossPortrait";

function isActive(mode: Gamemode): boolean {
  return mode.status === "playable" && getConfig.funbox.includes(mode.funbox);
}

function play(mode: Gamemode): void {
  if (mode.status === "standalone") {
    void navigate({ to: "/invaders" });
    return;
  }
  if (mode.status !== "playable") return;
  // one game mode at a time, regular funboxes can stay on
  const others = getConfig.funbox.filter((it) => !isGamemodeFunbox(it));
  setConfig("funbox", [...others, mode.funbox]);
  // runs are endless: they end when you die, not on a timer
  setConfig("mode", "time");
  setConfig("time", 0);
  void navigate({ to: "/" });
}

function stop(mode: Gamemode): void {
  if (mode.status !== "playable") return;
  setConfig(
    "funbox",
    getConfig.funbox.filter((it) => it !== mode.funbox),
  );
}

export function GamemodesPage(): JSXElement {
  const playable = GAMEMODES.filter((it) => it.status !== "soon");
  const soon = GAMEMODES.filter((it) => it.status === "soon");

  return (
    <div class="content-grid grid gap-8">
      <section class="grid gap-2">
        <H2 fa={{ icon: "fa-gamepad" }} text="gamemodes" />
        <p class="text-sub">
          giraffetype exclusives. pick one and the typing test turns into a
          game.
        </p>
      </section>

      <For each={playable}>{(mode) => <FeaturedMode mode={mode} />}</For>

      <section class="grid gap-4">
        <div class="text-sm text-sub">coming soon</div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <For each={soon}>
            {(mode) => (
              <div class="grid gap-2 rounded-xl bg-sub-alt p-5 opacity-60">
                <div class="flex items-center gap-3 text-xl text-text">
                  <i class={cn("fas fa-fw", mode.icon)}></i>
                  {mode.title}
                </div>
                <div class="text-sm text-sub">{mode.tagline}</div>
              </div>
            )}
          </For>
        </div>
      </section>
    </div>
  );
}

function FeaturedMode(props: { mode: Gamemode }): JSXElement {
  return (
    <section
      class={cn(
        "grid gap-6 rounded-xl bg-sub-alt p-6 md:p-8",
        isActive(props.mode) && "outline-2 outline-main",
      )}
    >
      <div class="flex flex-wrap items-center gap-4">
        <i class={cn("fas fa-fw text-4xl text-main", props.mode.icon)}></i>
        <div class="grid">
          <div class="text-3xl text-text">{props.mode.title}</div>
          <div class="text-sub">{props.mode.tagline}</div>
        </div>
        <Show when={props.mode.id === "invaders" && getInvadersBest() > 0}>
          <div class="grid rounded-lg bg-bg px-4 py-2 text-center">
            <span class="text-xs text-sub">
              <i class="fas fa-fw fa-trophy"></i> best
            </span>
            <span class="text-xl text-main tabular-nums">
              {getInvadersBest()}{" "}
              <span class="text-sm text-sub">
                {invadersGrade(getInvadersBest())}
              </span>
            </span>
          </div>
        </Show>
        <Show when={props.mode.id === "landmines" && getLandminesBest() > 0}>
          <div class="grid rounded-lg bg-bg px-4 py-2 text-center">
            <span class="text-xs text-sub">
              <i class="fas fa-fw fa-trophy"></i> best
            </span>
            <span class="text-xl text-main tabular-nums">
              {getLandminesBest()}{" "}
              <span class="text-sm text-sub">
                {landminesGrade(getLandminesBest())}
              </span>
            </span>
          </div>
        </Show>
        <Show when={props.mode.id === "boss_fight" && getBossFightBest() > 0}>
          <div class="grid rounded-lg bg-bg px-4 py-2 text-center">
            <span class="text-xs text-sub">
              <i class="fas fa-fw fa-trophy"></i> best
            </span>
            <span class="text-xl text-main tabular-nums">
              {getBossFightBest()}{" "}
              <span class="text-sm text-sub">
                {gradeFor(getBossFightBest())}
              </span>
            </span>
          </div>
        </Show>
        <div class="ml-auto flex gap-2">
          <Show
            when={isActive(props.mode)}
            fallback={
              <Button
                variant="button"
                text="play"
                fa={{ icon: "fa-play", fixedWidth: true }}
                class="px-6 py-3 text-lg"
                onClick={() => play(props.mode)}
              />
            }
          >
            <Button
              variant="button"
              text="continue"
              fa={{ icon: "fa-play", fixedWidth: true }}
              class="px-6 py-3 text-lg"
              onClick={() => void navigate({ to: "/" })}
            />
            <Button
              variant="button"
              text="turn off"
              fa={{ icon: "fa-times", fixedWidth: true }}
              class="px-6 py-3 text-lg"
              onClick={() => stop(props.mode)}
            />
          </Show>
        </div>
      </div>

      <ul class="grid list-none gap-2 p-0">
        <For each={props.mode.rules}>
          {(rule) => (
            <li class="flex gap-3">
              <i class="fas fa-fw fa-angle-right mt-1 text-main"></i>
              <span>{rule}</span>
            </li>
          )}
        </For>
      </ul>

      <Show when={props.mode.id === "boss_fight"}>
        <div class="grid gap-3">
          <div class="text-sm text-sub">the bosses</div>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <For each={BOSSES}>
              {(boss, i) => (
                <div class="grid justify-items-center gap-2 rounded-lg bg-bg p-4 text-center">
                  <div class="size-16">
                    <BossPortrait boss={boss} angry={false} shield={false} />
                  </div>
                  <div class="text-text">{boss.name}</div>
                  <div class="text-xs text-sub">
                    lv {i() + 1} · {boss.gimmickText}
                  </div>
                </div>
              )}
            </For>
          </div>
        </div>

        <div class="grid gap-3">
          <div class="text-sm text-sub">power words</div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <For each={Object.entries(POWER_WORDS)}>
              {([_kind, info]) => (
                <div class="grid gap-1 rounded-lg bg-bg p-3">
                  <span
                    class="w-max rounded px-2 text-xs text-bg uppercase"
                    style={{ background: info.color }}
                  >
                    {info.label}
                  </span>
                  <span class="text-sm text-sub">{info.text}</span>
                </div>
              )}
            </For>
          </div>
        </div>

        <div class="grid gap-3">
          <div class="text-sm text-sub">relics (one drops per kill)</div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <For each={RELICS}>
              {(relic) => (
                <div class="grid gap-1 rounded-lg bg-bg p-3">
                  <span class="text-text">
                    <i class={cn("fas fa-fw text-main", relic.icon)}></i>{" "}
                    {relic.name}
                  </span>
                  <span class="text-xs text-sub">
                    {relic.text} (max {relic.max})
                  </span>
                </div>
              )}
            </For>
          </div>
        </div>
      </Show>

      <Show when={props.mode.id === "landmines"}>
        <LegendGrid
          title="mines"
          items={Object.values(MINES).map((m) => ({
            label: m.label,
            text: m.text,
            color: m.color,
            icon: m.icon,
          }))}
        />
        <LegendGrid
          title="pickups"
          items={Object.values(PICKUPS).map((p) => ({
            label: p.label,
            text: p.text,
            color: p.color,
            icon: p.icon,
          }))}
        />
        <div class="grid gap-3">
          <div class="text-sm text-sub">zones (a new one every 25 words)</div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <For each={ZONES}>
              {(zone) => (
                <div class="grid gap-1 rounded-lg bg-bg p-3">
                  <span class="text-text">{zone.name}</span>
                  <span class="text-xs text-sub">{zone.text}</span>
                </div>
              )}
            </For>
          </div>
        </div>
        <div class="grid gap-3">
          <div class="text-sm text-sub">mutators</div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <For each={LANDMINE_MUTATORS}>
              {(m) => (
                <div class="grid gap-1 rounded-lg bg-bg p-3">
                  <span class="text-text">{m.name.toLowerCase()}</span>
                  <span class="text-xs text-sub">{m.text}</span>
                </div>
              )}
            </For>
          </div>
        </div>
        <div class="grid gap-3">
          <div class="text-sm text-sub">perks (one per zone)</div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <For each={PERKS}>
              {(perk) => (
                <div class="grid gap-1 rounded-lg bg-bg p-3">
                  <span class="text-text">
                    <i class={cn("fas fa-fw text-main", perk.icon)}></i>{" "}
                    {perk.name}
                  </span>
                  <span class="text-xs text-sub">
                    {perk.text} (max {perk.max})
                  </span>
                </div>
              )}
            </For>
          </div>
        </div>
        <div class="grid gap-3">
          <div class="text-sm text-sub">hazards</div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <For each={HAZARDS}>
              {(hazard) => (
                <div class="grid gap-1 rounded-lg bg-bg p-3">
                  <span class={hazard.good ? "text-main" : "text-error"}>
                    {hazard.name.toLowerCase()}
                  </span>
                  <span class="text-xs text-sub">{hazard.text}</span>
                </div>
              )}
            </For>
          </div>
        </div>
      </Show>
    </section>
  );
}

function LegendGrid(props: {
  title: string;
  items: { label: string; text: string; color: string; icon: string }[];
}): JSXElement {
  return (
    <div class="grid gap-3">
      <div class="text-sm text-sub">{props.title}</div>
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <For each={props.items}>
          {(item) => (
            <div class="grid gap-1 rounded-lg bg-bg p-3">
              <span
                class="w-max rounded px-2 text-xs text-bg uppercase"
                style={{ background: item.color }}
              >
                <i class={cn("fas fa-fw", item.icon)}></i> {item.label}
              </span>
              <span class="text-sm text-sub">{item.text}</span>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
