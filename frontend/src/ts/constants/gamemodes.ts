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
} & (
  | { status: "playable"; funbox: FunboxName }
  /** its own page instead of the typing test */
  | { status: "standalone"; route: string }
  | { status: "soon" }
);

export const GAMEMODES: Gamemode[] = [
  {
    id: "invaders",
    status: "standalone",
    route: "/invaders",
    title: "word invaders",
    tagline: "they fly at you. you type them out of the sky.",
    icon: "fa-space-shuttle",
    rules: [
      "a whole new game: enemies carry words and fly at your ship. type a word to shoot it down",
      "enemies shoot one-letter bullets at you. type the letter to shoot it down, even mid-word",
      "missing heats your gun. miss too much and it jams for a second",
      "elites (armored, swift, regen, volatile, giant), mid-wave events (black holes, EMPs, solar flares, letter storms, gold convoys) and 2 stacked mutators from wave 6",
      "type a first letter to lock on, every correct letter is a shot. backspace drops your target",
      "if one reaches the bottom line you lose a heart. 3 hearts to start",
      "20 enemy types: scouts, tanks, splitters, shielded, kamikazes, zigzags, bombers, phantoms, scramblers, medics, snipers, blinkers, hives, orbiters, chargers, leeches, minelayers, capital ships, gold ships",
      "a boss every 5th wave, 8 of them: the mothership, the hydra, the laser core, the glitch, the worm, the carrier, the twins and the typewriter",
      "24 wave mutators: reverse gravity, fog, blackout, cloaked, letter rain, elite wave, blink storm, giants, hyperspeed, chaos...",
      "between waves a shop: type an upgrade's word to buy it, or reroll. 24 upgrades like auto turret, bullet shredder, wingman, second chance",
      "pickups ride on enemies: bombs, freeze, rapid fire, shields, nukes, slow-mo, coins, hearts",
      "enter fires a bomb, space fires the overdrive laser when the meter is full",
      "combo up to 6x, FEVER every 30 combo, kill streaks up to ANNIHILATION",
    ],
  },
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
      "colored power words show up in the text, all of them are good: type one perfectly for a bomb (hurts the boss), heal, freeze, frenzy, gold or a treasure chest",
      "bounties pop up with the reward shown up front: clean streaks, speed trials, blocks, power words, untouchable",
      "minion waves: the boss hides behind bugs, squash each one with a clean word",
      "every boss you kill drops a random relic that stacks for the rest of the run",
      "fill OVERDRIVE by typing clean, blocking and killing, then type 10 clean keys to fire a laser for 20% of the boss's hp",
      "14 chaos mutators roll back to back from the first second, and the fight keeps flipping between 24 looks",
      "every boss hits phase 2 at half hp. kill fast for OVERKILL, chain kills for DOUBLE, TRIPLE and QUAD KILL bonuses",
      "9 bosses with their own gimmicks and chaos attacks, beat them all and they come back stronger",
      "a boss you can't kill in 45s enrages, and every minute of the run turns up the heat",
      "runs are endless: hit 0 hp and it's over. chase the high score",
    ],
  },
  {
    id: "landmines",
    status: "playable",
    funbox: "landmines",
    title: "landmines",
    tagline: "some words are armed. watch your step.",
    icon: "fa-bomb",
    rules: [
      "words ahead get armed. one typo on a mine word and it blows: you lose a life. you start with 3",
      "type a mine word clean to defuse it for points. defuses chain, and clean words build a streak up to 5x",
      "every typo can plant a new mine ahead, and stalling on a word for 2s arms it with a fuse",
      "your key combo builds up to 5x, every 25 combo starts FEVER (double everything)",
      "13 mutators roll back to back from the first second: big boom, gold rush, domino, hot potato, invisible ink, frenzy...",
      "defusing fills the DETONATOR. full? type 10 clean keys and the next 4 mines blow up for points",
      "every new zone drafts a random perk that stacks for the run (10 of them)",
      "every 4th zone is the MINELAYER: a boss that keeps planting mines. defuse enough to blow it up for a life and a perk",
      "6 kinds of mines: plain, fuse (finish the word before the timer), nuke (2 lives), cluster (3 in a row, one slip sets off the pack), mystery and gold",
      "pickup words in dashed boxes (rare): shield, defuse kit, metal detector, extra life, 2x score. type them clean to grab them",
      "the radar in the HUD shows the next 11 words, so you can see what's coming",
      "every 25 words you hit a new zone with its own rules: minesweeper numbers, fog, all fuses, nukes, cluster packs, buried mines, the gauntlet, the vault",
      "hazards hit every ~6s: carpet bombing, sappers, airstrikes, mine shuffles, blackouts, earthquakes. sometimes it's golden hour or a supply drop",
      "blasts throw shrapnel that arms the next words. every 45s the field gets denser and the fuses shorter",
      "runs are endless: lose your last life and it's over. chase the high score",
    ],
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

/** game mode funboxes with endless runs: never repeated, never timed out */
const ENDLESS_FUNBOXES: ReadonlySet<string> = new Set([
  "boss_fight",
  "landmines",
]);

export function isEndlessRun(funboxes: readonly string[]): boolean {
  return funboxes.some((it) => ENDLESS_FUNBOXES.has(it));
}

export function isGamemodeFunbox(name: FunboxName): boolean {
  return GAMEMODE_FUNBOXES.has(name);
}
