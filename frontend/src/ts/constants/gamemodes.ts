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
      "combos stack up to 5x damage fast, every 20 combo starts FEVER (double damage and score)",
      "bosses telegraph attacks and barrages: type clean keys before the bar runs out to block, block fast for a perfect counter",
      "colored power words show up in the text: type one perfectly for a bomb, heal, freeze, frenzy or gold",
      "every boss you kill drops a random relic that stacks for the rest of the run",
      "fill OVERDRIVE by typing clean, blocking and killing, then type 10 clean keys to fire a laser for 20% of the boss's hp",
      "chaos mutators roll back to back from the first second: crit storm, big head, gold rush, double trouble, bullet time, disco inferno, meteor shower, earthquake",
      "every boss hits phase 2 at half hp. kill fast for OVERKILL, chain kills for DOUBLE, TRIPLE and QUAD KILL bonuses",
      "5 bosses with their own gimmicks and chaos attacks, beat them all and they come back stronger",
      "hit 0 hp and the run is over. chase the high score",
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
