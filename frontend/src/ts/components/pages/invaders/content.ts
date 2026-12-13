/**
 * Word Invaders content: enemies, bosses, upgrades, pickups, wave mutators.
 */

export type Shape =
  | "circle"
  | "triangle"
  | "square"
  | "hexagon"
  | "diamond"
  | "star"
  | "ufo"
  | "cross";

export type EnemyKind =
  | "teleporter"
  | "hive"
  | "orbiter"
  | "charger"
  | "leech"
  | "capital"
  | "minelayer"
  | "drone"
  | "scout"
  | "tank"
  | "splitter"
  | "shielded"
  | "kamikaze"
  | "zigzag"
  | "bomber"
  | "phantom"
  | "scrambler"
  | "gold"
  | "bomblet"
  | "healer"
  | "sniper";

export type EnemyDef = {
  name: string;
  text: string;
  color: string;
  shape: Shape;
  size: number;
  /** px per second at wave 1 */
  speed: number;
  len: [number, number];
  score: number;
  coins: number;
  /** first wave it can show up in */
  from: number;
  weight: number;
};

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  teleporter: {
    name: "blinker",
    text: "teleports somewhere else every few seconds",
    color: "#9fd8ff",
    shape: "diamond",
    size: 15,
    speed: 40,
    len: [5, 7],
    score: 260,
    coins: 5,
    from: 3,
    weight: 8,
  },
  hive: {
    name: "hive",
    text: "keeps spawning tiny scouts",
    color: "#e0c44f",
    shape: "hexagon",
    size: 24,
    speed: 18,
    len: [8, 11],
    score: 400,
    coins: 8,
    from: 4,
    weight: 6,
  },
  orbiter: {
    name: "orbiter",
    text: "circles around while it falls",
    color: "#ff9ad5",
    shape: "star",
    size: 14,
    speed: 42,
    len: [5, 7],
    score: 220,
    coins: 4,
    from: 2,
    weight: 9,
  },
  charger: {
    name: "charger",
    text: "starts slow, keeps speeding up",
    color: "#ff7043",
    shape: "triangle",
    size: 16,
    speed: 20,
    len: [6, 8],
    score: 260,
    coins: 5,
    from: 3,
    weight: 8,
  },
  leech: {
    name: "leech",
    text: "latches onto your ship and drains your combo until you kill it",
    color: "#a0e070",
    shape: "circle",
    size: 13,
    speed: 70,
    len: [5, 7],
    score: 300,
    coins: 6,
    from: 5,
    weight: 5,
  },
  capital: {
    name: "capital ship",
    text: "huge. three long words of armor",
    color: "#8aa0b8",
    shape: "square",
    size: 34,
    speed: 12,
    len: [10, 14],
    score: 900,
    coins: 18,
    from: 6,
    weight: 3,
  },
  minelayer: {
    name: "minelayer",
    text: "leaves floating letter mines behind it",
    color: "#e06b8a",
    shape: "ufo",
    size: 20,
    speed: 26,
    len: [7, 9],
    score: 320,
    coins: 6,
    from: 4,
    weight: 6,
  },
  drone: {
    name: "drone",
    text: "the basic grunt",
    color: "#7fb069",
    shape: "circle",
    size: 16,
    speed: 46,
    len: [5, 8],
    score: 100,
    coins: 2,
    from: 1,
    weight: 30,
  },
  scout: {
    name: "scout",
    text: "short word, fast",
    color: "#5fd4ff",
    shape: "triangle",
    size: 12,
    speed: 80,
    len: [3, 5],
    score: 120,
    coins: 2,
    from: 1,
    weight: 22,
  },
  tank: {
    name: "tank",
    text: "long word, slow, big",
    color: "#c9a55a",
    shape: "square",
    size: 26,
    speed: 26,
    len: [9, 14],
    score: 300,
    coins: 6,
    from: 2,
    weight: 12,
  },
  splitter: {
    name: "splitter",
    text: "splits into 2 scouts when it dies",
    color: "#e083d6",
    shape: "diamond",
    size: 20,
    speed: 38,
    len: [6, 8],
    score: 200,
    coins: 4,
    from: 2,
    weight: 10,
  },
  shielded: {
    name: "shielded",
    text: "needs 2 words: the shield, then the ship",
    color: "#7f9fff",
    shape: "hexagon",
    size: 22,
    speed: 32,
    len: [5, 7],
    score: 260,
    coins: 5,
    from: 3,
    weight: 9,
  },
  kamikaze: {
    name: "kamikaze",
    text: "stops, aims, then dives straight at you",
    color: "#ff5a4f",
    shape: "triangle",
    size: 15,
    speed: 40,
    len: [5, 7],
    score: 220,
    coins: 4,
    from: 3,
    weight: 9,
  },
  zigzag: {
    name: "zigzag",
    text: "weaves side to side",
    color: "#c6f25f",
    shape: "star",
    size: 15,
    speed: 48,
    len: [5, 7],
    score: 160,
    coins: 3,
    from: 2,
    weight: 12,
  },
  bomber: {
    name: "bomber",
    text: "drops one-letter bomblets on you",
    color: "#ff9a2e",
    shape: "ufo",
    size: 24,
    speed: 22,
    len: [7, 9],
    score: 280,
    coins: 6,
    from: 4,
    weight: 7,
  },
  phantom: {
    name: "phantom",
    text: "its word fades in and out",
    color: "#b98cff",
    shape: "circle",
    size: 16,
    speed: 40,
    len: [6, 8],
    score: 240,
    coins: 4,
    from: 4,
    weight: 7,
  },
  scrambler: {
    name: "scrambler",
    text: "scrambles its letters until you lock on",
    color: "#ff7eb6",
    shape: "cross",
    size: 17,
    speed: 36,
    len: [6, 8],
    score: 240,
    coins: 4,
    from: 5,
    weight: 6,
  },
  gold: {
    name: "gold ship",
    text: "rare. flies across. pays a fortune",
    color: "#f2c84b",
    shape: "ufo",
    size: 20,
    speed: 70,
    len: [5, 8],
    score: 800,
    coins: 30,
    from: 2,
    weight: 2,
  },
  bomblet: {
    name: "bomblet",
    text: "one letter, falling fast",
    color: "#ff6a3d",
    shape: "circle",
    size: 8,
    speed: 95,
    len: [1, 1],
    score: 40,
    coins: 0,
    from: 99,
    weight: 0,
  },
  healer: {
    name: "medic",
    text: "regrows letters on its friends",
    color: "#7fe0a8",
    shape: "cross",
    size: 18,
    speed: 30,
    len: [6, 8],
    score: 260,
    coins: 5,
    from: 6,
    weight: 5,
  },
  sniper: {
    name: "sniper",
    text: "parks at the top and shoots. kill it fast",
    color: "#e0e0e0",
    shape: "diamond",
    size: 16,
    speed: 54,
    len: [7, 9],
    score: 300,
    coins: 6,
    from: 5,
    weight: 5,
  },
};

export type BossId =
  | "mothership"
  | "hydra"
  | "core"
  | "glitch"
  | "worm"
  | "carrier"
  | "twins"
  | "typewriter";

export type BossDef = {
  id: BossId;
  name: string;
  text: string;
  color: string;
  /** how many parts, and their word length */
  parts: number;
  len: [number, number];
  lines: string[];
};

export const BOSSES: BossDef[] = [
  {
    id: "mothership",
    name: "THE MOTHERSHIP",
    text: "armored plates. keeps launching drones",
    color: "#7fb069",
    parts: 4,
    len: [8, 12],
    lines: ["launch the fleet", "you can't stop them all", "more. MORE."],
  },
  {
    id: "hydra",
    name: "THE HYDRA",
    text: "3 heads. a head regrows unless you kill the others fast",
    color: "#e083d6",
    parts: 3,
    len: [5, 7],
    lines: ["cut one, two grow back", "hsssss", "we are many"],
  },
  {
    id: "core",
    name: "THE LASER CORE",
    text: "charges a giant beam. type the BLOCK word to deflect it",
    color: "#ff5a4f",
    parts: 4,
    len: [7, 10],
    lines: ["charging", "nowhere to hide", "100% power"],
  },
  {
    id: "glitch",
    name: "THE GLITCH",
    text: "scrambles its words and teleports around",
    color: "#b98cff",
    parts: 5,
    len: [5, 8],
    lines: ["01101000 01101001", "s̷t̶a̴t̸i̵c̶", "where am i now"],
  },
  {
    id: "worm",
    name: "THE WORM",
    text: "a giant snake of words. it speeds up as it shrinks",
    color: "#c6f25f",
    parts: 8,
    len: [4, 6],
    lines: ["slither", "i'm coming down", "crunch time"],
  },
  {
    id: "carrier",
    name: "THE CARRIER",
    text: "launches kamikaze squadrons non stop",
    color: "#8aa0b8",
    parts: 4,
    len: [9, 12],
    lines: ["squadron, go", "scramble the fighters", "all wings attack"],
  },
  {
    id: "twins",
    name: "THE TWINS",
    text: "two bosses. kill one side and the other goes berserk",
    color: "#ff7eb6",
    parts: 6,
    len: [6, 8],
    lines: ["we share one brain", "you'll never get us both", "BROTHER!"],
  },
  {
    id: "typewriter",
    name: "THE TYPEWRITER",
    text: "machine-guns letter bullets at you. shoot them down",
    color: "#e0e0e0",
    parts: 4,
    len: [9, 12],
    lines: ["clack clack clack", "how fast are you really", "ding!"],
  },
];

export type EliteId = "armored" | "swift" | "regen" | "volatile" | "giant";

export const ELITES: Record<
  EliteId,
  { name: string; text: string; color: string }
> = {
  armored: {
    name: "ARMORED",
    text: "an extra word of armor",
    color: "#9fb8ff",
  },
  swift: { name: "SWIFT", text: "60% faster", color: "#5fd4ff" },
  regen: {
    name: "REGEN",
    text: "grows letters back if you leave it alone",
    color: "#7fe0a8",
  },
  volatile: {
    name: "VOLATILE",
    text: "bursts into letter bullets when it dies",
    color: "#ff6a3d",
  },
  giant: { name: "GIANT", text: "huge, with a long word", color: "#f2c84b" },
};

export type EventId =
  | "asteroids"
  | "reinforcements"
  | "emp"
  | "flare"
  | "blackhole"
  | "convoy"
  | "supplydrop"
  | "letterstorm"
  | "elitesquad"
  | "warp";

export const EVENTS: {
  id: EventId;
  name: string;
  text: string;
  good: boolean;
}[] = [
  {
    id: "asteroids",
    name: "ASTEROID FIELD",
    text: "rocks with words drifting through",
    good: false,
  },
  {
    id: "reinforcements",
    name: "REINFORCEMENTS",
    text: "a squad just warped in",
    good: false,
  },
  {
    id: "emp",
    name: "EMP",
    text: "every word on screen just scrambled",
    good: false,
  },
  {
    id: "flare",
    name: "SOLAR FLARE",
    text: "you're blind for a second",
    good: false,
  },
  {
    id: "blackhole",
    name: "BLACK HOLE",
    text: "it pulls everything in and speeds it up",
    good: false,
  },
  {
    id: "convoy",
    name: "GOLD CONVOY",
    text: "a line of gold ships. cash in",
    good: true,
  },
  {
    id: "supplydrop",
    name: "SUPPLY DROP",
    text: "crates with pickups falling",
    good: true,
  },
  {
    id: "letterstorm",
    name: "LETTER STORM",
    text: "letter bullets from every direction",
    good: false,
  },
  {
    id: "elitesquad",
    name: "ELITE SQUAD",
    text: "three elites at once",
    good: false,
  },
  {
    id: "warp",
    name: "WARP SPEED",
    text: "everything moves 2x for 5s, points 2x too",
    good: false,
  },
];

export type PickupKind =
  | "bomb"
  | "freeze"
  | "rapid"
  | "shield"
  | "nuke"
  | "slowmo"
  | "coins"
  | "heart";

export const PICKUPS: Record<
  PickupKind,
  { name: string; text: string; color: string; icon: string; weight: number }
> = {
  bomb: {
    name: "+1 BOMB",
    text: "press enter to clear the screen",
    color: "#ff6a3d",
    icon: "B",
    weight: 16,
  },
  freeze: {
    name: "FREEZE",
    text: "every enemy stops for 4s",
    color: "#5fd4ff",
    icon: "F",
    weight: 14,
  },
  rapid: {
    name: "RAPID FIRE",
    text: "every letter hits twice for 6s",
    color: "#c6f25f",
    icon: "R",
    weight: 14,
  },
  shield: {
    name: "SHIELD",
    text: "blocks the next hit",
    color: "#7f9fff",
    icon: "S",
    weight: 12,
  },
  nuke: {
    name: "NUKE",
    text: "everything on screen dies",
    color: "#f2c84b",
    icon: "N",
    weight: 5,
  },
  slowmo: {
    name: "SLOW-MO",
    text: "the world moves at half speed for 5s",
    color: "#b98cff",
    icon: "T",
    weight: 12,
  },
  coins: {
    name: "COIN BAG",
    text: "+25 coins",
    color: "#f2b63a",
    icon: "$",
    weight: 16,
  },
  heart: {
    name: "+1 HEART",
    text: "repairs your ship",
    color: "#ff7eb6",
    icon: "+",
    weight: 6,
  },
};

export type UpgradeId =
  | "heatsink"
  | "shredder"
  | "secondchance"
  | "greed"
  | "timewarp"
  | "bigbombs"
  | "sharpshooter"
  | "shieldregen"
  | "reroll"
  | "spread"
  | "crit"
  | "slow"
  | "hull"
  | "bombbay"
  | "magnet"
  | "turret"
  | "chain"
  | "steady"
  | "overcharge"
  | "shieldgen"
  | "wingman"
  | "fevercore"
  | "repair"
  | "lucky"
  | "vampire";

export type UpgradeDef = {
  id: UpgradeId;
  name: string;
  text: string;
  cost: number;
  max: number;
};

export const UPGRADES: UpgradeDef[] = [
  {
    id: "heatsink",
    name: "Heat Sink",
    text: "your gun overheats 40% slower",
    cost: 40,
    max: 2,
  },
  {
    id: "shredder",
    name: "Bullet Shredder",
    text: "every 3s it shoots down the closest letter bullet",
    cost: 55,
    max: 2,
  },
  {
    id: "secondchance",
    name: "Second Chance",
    text: "once per run: survive a killing hit with 1 heart",
    cost: 90,
    max: 1,
  },
  {
    id: "greed",
    name: "Greed",
    text: "+1 coin for every kill",
    cost: 35,
    max: 3,
  },
  {
    id: "timewarp",
    name: "Time Warp",
    text: "losing a heart slows time for 3s",
    cost: 45,
    max: 1,
  },
  {
    id: "bigbombs",
    name: "Big Bombs",
    text: "bombs also freeze everything for 3s",
    cost: 50,
    max: 1,
  },
  {
    id: "sharpshooter",
    name: "Sharpshooter",
    text: "kills with no miss in the word pay +50%",
    cost: 40,
    max: 2,
  },
  {
    id: "shieldregen",
    name: "Shield Regen",
    text: "a free shield every 2 waves",
    cost: 60,
    max: 1,
  },
  {
    id: "spread",
    name: "Spread Shot",
    text: "every kill knocks a letter off 2 nearby enemies",
    cost: 40,
    max: 3,
  },
  {
    id: "crit",
    name: "Crit Rounds",
    text: "15% of letters also hit the next letter",
    cost: 35,
    max: 3,
  },
  {
    id: "slow",
    name: "Stasis Field",
    text: "enemies move 12% slower",
    cost: 45,
    max: 3,
  },
  {
    id: "hull",
    name: "Hull Plating",
    text: "+1 max heart and heal 1",
    cost: 60,
    max: 2,
  },
  {
    id: "bombbay",
    name: "Bomb Bay",
    text: "+2 bombs right now",
    cost: 30,
    max: 99,
  },
  {
    id: "magnet",
    name: "Coin Magnet",
    text: "50% more coins",
    cost: 35,
    max: 2,
  },
  {
    id: "turret",
    name: "Auto Turret",
    text: "every 4s it shoots a letter off the closest enemy",
    cost: 55,
    max: 3,
  },
  {
    id: "chain",
    name: "Chain Lightning",
    text: "kills zap the nearest enemy for 2 letters",
    cost: 50,
    max: 2,
  },
  {
    id: "steady",
    name: "Steady Aim",
    text: "your first 2 typos each wave don't break the combo",
    cost: 30,
    max: 2,
  },
  {
    id: "overcharge",
    name: "Overcharge",
    text: "overdrive charges 35% faster",
    cost: 40,
    max: 3,
  },
  {
    id: "shieldgen",
    name: "Shield Generator",
    text: "start every wave with a shield",
    cost: 70,
    max: 1,
  },
  {
    id: "wingman",
    name: "Wingman",
    text: "a drone that kills the closest small enemy every 7s",
    cost: 65,
    max: 2,
  },
  {
    id: "fevercore",
    name: "Fever Core",
    text: "fever lasts 3s longer",
    cost: 30,
    max: 3,
  },
  {
    id: "repair",
    name: "Repair",
    text: "heal 1 heart",
    cost: 35,
    max: 99,
  },
  {
    id: "lucky",
    name: "Lucky Charm",
    text: "pickups drop twice as often",
    cost: 40,
    max: 2,
  },
  {
    id: "vampire",
    name: "Vampire Rounds",
    text: "every 40 kills heals a heart",
    cost: 60,
    max: 1,
  },
];

export type WaveMutatorId =
  | "letterrain"
  | "elites"
  | "teleport"
  | "invisible"
  | "shortfuse"
  | "minefield"
  | "capital"
  | "hives"
  | "swarm"
  | "heavy"
  | "kamikaze"
  | "phantom"
  | "goldrush"
  | "speed"
  | "tiny"
  | "long"
  | "reverse"
  | "quake"
  | "fog"
  | "doublecoins"
  | "chaos"
  | "meteors"
  | "giants"
  | "blackout";

export const WAVE_MUTATORS: {
  id: WaveMutatorId;
  name: string;
  text: string;
}[] = [
  { id: "swarm", name: "SWARM", text: "twice the enemies, all small" },
  { id: "heavy", name: "HEAVY METAL", text: "tanks everywhere" },
  { id: "kamikaze", name: "KAMIKAZE NIGHT", text: "they all dive" },
  { id: "phantom", name: "GHOST FLEET", text: "every word fades in and out" },
  { id: "goldrush", name: "GOLD RUSH", text: "gold ships keep flying by" },
  { id: "speed", name: "HYPERSPEED", text: "everything is 40% faster" },
  { id: "tiny", name: "TINY WORDS", text: "short words, way more of them" },
  { id: "long", name: "LONG WORDS", text: "long words only" },
  {
    id: "reverse",
    name: "REVERSE GRAVITY",
    text: "you're at the top now. they come from below",
  },
  { id: "quake", name: "EARTHQUAKE", text: "the whole screen shakes" },
  { id: "fog", name: "FOG", text: "you can't read a word until it gets close" },
  { id: "doublecoins", name: "PAYDAY", text: "double coins" },
  { id: "chaos", name: "CHAOS", text: "every enemy type at once" },
  {
    id: "meteors",
    name: "METEOR SHOWER",
    text: "bomblets rain the whole wave",
  },
  { id: "giants", name: "GIANTS", text: "everything is huge" },
  {
    id: "blackout",
    name: "BLACKOUT",
    text: "lights off. only the close ones glow",
  },
  {
    id: "letterrain",
    name: "LETTER RAIN",
    text: "letter bullets pour down all wave",
  },
  { id: "elites", name: "ELITE WAVE", text: "every enemy is an elite" },
  { id: "teleport", name: "BLINK STORM", text: "everything teleports" },
  {
    id: "invisible",
    name: "CLOAKED",
    text: "the ships are invisible. only their words show",
  },
  {
    id: "shortfuse",
    name: "SHORT FUSE",
    text: "enemies speed up as they get close",
  },
  { id: "minefield", name: "MINEFIELD", text: "letter mines everywhere" },
  { id: "capital", name: "CAPITAL FLEET", text: "capital ships lead the wave" },
  { id: "hives", name: "HIVE MIND", text: "hives everywhere" },
];

export const COMBO_TIERS: { at: number; name: string }[] = [
  { at: 10, name: "LOCKED IN" },
  { at: 25, name: "ON FIRE" },
  { at: 50, name: "UNSTOPPABLE" },
  { at: 75, name: "GODLIKE" },
  { at: 100, name: "BEYOND" },
  { at: 150, name: "ASCENDED" },
];

export const KILL_STREAKS: [number, string][] = [
  [2, "DOUBLE KILL"],
  [3, "TRIPLE KILL"],
  [4, "QUAD KILL"],
  [5, "PENTA KILL"],
  [7, "RAMPAGE"],
  [10, "ANNIHILATION"],
];

export const HYPE = [
  "SHEESH",
  "LOCKED IN",
  "COOKING",
  "DIABOLICAL",
  "TOO EASY",
  "AURA +1000",
  "CRACKED",
  "NO MERCY",
  "GOATED",
  "SPEED DEMON",
  "MAIN CHARACTER",
  "FINGERS OF STEEL",
  "ACE PILOT",
  "TOP GUN",
  "FLAWLESS",
  "ABSOLUTE CINEMA",
  "LET HIM COOK",
  "NO DIFF",
  "SPACE COWBOY",
  "INVADERS WHO",
  "PEW PEW",
  "STAR KILLER",
];

/** used until the word list loads, and as a backup */
export const FALLBACK_WORDS =
  "about after again air all also always animal another answer any around away back ball bank base bear beat because become bed before begin being bell best better between big bird black blue boat body bone book born both bottom box boy bring brother brown build burn busy call came camp can car card care carry case cat catch cause center chair chance change charge check child city class clean clear climb clock close cloud coast cold color come common cook corner could count country course cover cross crowd cry cut dance dark day deal dear deep desert design dinner direct doctor dog door double down draw dream dress drink drive drop dry during each early earth east easy eat edge egg eight energy enough enter even evening event every exact example eye face fact fall family famous far farm fast father fear feel few field fight figure fill final find fine finger fire first fish five floor flower fly follow food foot force forest form forward four free fresh friend front fruit full game garden gate gather gentle ghost giant gift girl give glass gold good grass great green ground group grow guess guide gun hair half hand happy hard hat have head heart heat heavy help here high hill history hold hole home hope horse hot hour house huge human hunt idea inch island jump just keep key kind king kitchen knife know lake land large last late laugh lead learn leave left letter light like line lion list little live long look lost loud love low lucky machine magic main make map mark market master matter meet metal middle might mind minute mirror model money month moon more morning mother mountain mouse mouth move music name narrow nation near need never new next night noise north note number object ocean offer office often open orange order other outside page paint paper party pass past path people perfect person pick picture piece place plain plan planet plant play please pocket point power press pretty print problem pull push queen question quick quiet race radio rain reach ready reason record region remember repeat rest rich ride right ring river road rock room root rope round rule safe sail salt sand save scale school science score season seat second seed sense serve seven shadow shape share sharp shell shine ship shoe shop short shout show side sign silver simple since sing single sister size skill sky sleep slow small smell smile snow soft soldier solid song sound south space speak speed spell spirit spring square stand star start state station steam steel step stick still stone stop storm story straight strange stream street strong study sugar summer sun supply sure surface swim system table tail take talk teach team tell thank thick thin thing think third three throw thunder ticket tiger time tiny tired today tool tooth total touch tower town track trade train travel tree trip trouble truck true trust turn twelve twenty under unit until upon valley value village visit voice wait walk wall want warm wash watch water wave weather week weight west wheel white whole wide wild wind window winter wire wish woman wonder wood word work world write yard year yellow young zero".split(
    " ",
  );
