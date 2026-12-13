import { FunboxName } from "@monkeytype/schemas/configs";

/**
 * giraffetype game modes. Each playable one runs on a funbox under the hood,
 * but they live on their own page and are hidden from the funbox menus.
 */
export type Gamemode = {
  id: string;
  title: string;
  tagline: string;
  icon: string;
  rules: string[];
} & ({ status: "playable"; funbox: FunboxName } | { status: "soon" });

export const GAMEMODES: Gamemode[] = [
  {
    id: "boss_fight",
    status: "playable",
    funbox: "boss_fight",
    title: "boss fight",
    tagline: "type to hit. typos hit back.",
    icon: "fa-dragon",
    rules: [
      "every correct key damages the boss, the faster you type the faster it drops",
      "combos stack a damage multiplier, every 25th key in a row crits",
      "bosses telegraph attacks: type clean keys before the bar runs out to block and counter",
      "each boss has a gimmick, beat all 5 and they come back stronger",
      "hit 0 hp and the run is over",
    ],
  },
  {
    id: "landmines",
    status: "soon",
    title: "landmines",
    tagline: "some words are armed.",
    icon: "fa-bomb",
    rules: ["one typo on a marked word ends the run"],
  },
  {
    id: "crumble",
    status: "soon",
    title: "crumble",
    tagline: "your words fall apart.",
    icon: "fa-cubes",
    rules: ["typed letters break off and fall off the screen"],
  },
  {
    id: "rising_floor",
    status: "soon",
    title: "rising floor",
    tagline: "keep up or drop out.",
    icon: "fa-level-up-alt",
    rules: ["the wpm you need keeps climbing, fall under it and you're out"],
  },
];

export const GAMEMODE_FUNBOXES: ReadonlySet<FunboxName> = new Set(
  GAMEMODES.flatMap((it) => (it.status === "playable" ? [it.funbox] : [])),
);

export function isGamemodeFunbox(name: FunboxName): boolean {
  return GAMEMODE_FUNBOXES.has(name);
}
