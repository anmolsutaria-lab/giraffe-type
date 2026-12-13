import {
  BOSSES,
  BossDef,
  COMBO_TIERS,
  ELITES,
  EliteId,
  ENEMIES,
  EnemyKind,
  EVENTS,
  EventId,
  FALLBACK_WORDS,
  KILL_STREAKS,
  PICKUPS,
  PickupKind,
  Shape,
  UPGRADES,
  UpgradeDef,
  UpgradeId,
  WAVE_MUTATORS,
  WaveMutatorId,
} from "./content";

/**
 * Word Invaders: enemies carry words and fly at your ship. Type a word's
 * first letter to lock on, every correct letter is a shot, finishing the
 * word kills it. Enemies shoot one-letter bullets: type the letter to shoot
 * it down, even while locked on to something else. Missing overheats the
 * gun. Waves with stacking mutators, mid-wave events, elites, a boss every
 * 5th wave, a shop between waves where you type an upgrade's word to buy it.
 *
 * Self contained: owns its canvas, its loop and its keyboard input. The page
 * listens to events for the DOM effects (callouts, banners, sound).
 */

export type GameEvent =
  | { type: "hit"; combo: number }
  | { type: "miss" }
  | { type: "jam" }
  | { type: "snipe" }
  | {
      type: "kill";
      kind: EnemyKind | "boss";
      name: string;
      x: number;
      y: number;
      points: number;
      streak: number;
      elite: boolean;
    }
  | { type: "streak"; name: string }
  | { type: "combo"; combo: number; name: string }
  | { type: "comboLost"; combo: number }
  | { type: "fever" }
  | { type: "feverEnd" }
  | { type: "hurt"; hearts: number }
  | { type: "shieldHit" }
  | { type: "secondChance" }
  | { type: "pickup"; kind: PickupKind }
  | { type: "bomb" }
  | { type: "overdriveReady" }
  | { type: "overdrive" }
  | {
      type: "wave";
      wave: number;
      boss: BossDef | null;
      mutators: { name: string; text: string }[];
    }
  | { type: "event"; name: string; text: string; good: boolean }
  | { type: "elite"; name: string }
  | { type: "waveClear"; wave: number; perfect: boolean; bonus: number }
  | { type: "shop" }
  | { type: "bought"; upgrade: UpgradeDef }
  | { type: "reroll" }
  | { type: "cantAfford" }
  | { type: "bossLine"; line: string }
  | { type: "bossPart" }
  | { type: "bossDown"; name: string; points: number }
  | { type: "berserk" }
  | { type: "beamCharge" }
  | { type: "beamBlocked" }
  | { type: "regrow" }
  | { type: "leech" }
  | { type: "danger" }
  | { type: "newBest"; score: number }
  | { type: "gameOver" };

type Enemy = {
  id: number;
  kind: EnemyKind;
  word: string;
  typed: number;
  /** armor words left after this one */
  extraWords: string[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: Shape;
  age: number;
  hitFlash: number;
  pickup: PickupKind | undefined;
  /** kamikaze: 0 drifting, 1 aiming, 2 diving. leech: 1 latched. 9 asteroid */
  phase: number;
  timer: number;
  shootTimer: number;
  lastHit: number;
  /** a one-letter bullet: can be shot while locked onto something else */
  bullet: boolean;
  elite: EliteId | undefined;
  bossPart: boolean;
  /** twins: which side */
  group: number;
  clean: boolean;
  dead: boolean;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  square: boolean;
  text: string | undefined;
};

type Ring = {
  x: number;
  y: number;
  r: number;
  max: number;
  color: string;
  life: number;
};
type Shot = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
  width: number;
};
type Floater = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  size: number;
};

export type Phase = "ready" | "wave" | "shop" | "over";

export type ShopOffer = { upgrade: UpgradeDef; word: string; cost: number };

export type Snapshot = {
  phase: Phase;
  wave: number;
  score: number;
  best: number;
  coins: number;
  hearts: number;
  maxHearts: number;
  shields: number;
  bombs: number;
  combo: number;
  mult: number;
  maxCombo: number;
  fever: number;
  overdrive: number;
  heat: number;
  jammed: boolean;
  kills: number;
  freeze: number;
  rapid: number;
  slowmo: number;
  warp: number;
  mutators: string[];
  event: string | null;
  boss: { name: string; parts: number; max: number } | null;
  enemies: number;
  shop: ShopOffer[];
  rerollWord: string;
  rerollCost: number;
  buffer: string;
  upgrades: Partial<Record<UpgradeId, number>>;
  accuracy: number;
  paused: boolean;
  leeched: boolean;
};

const BEST_KEY = "giraffetype-invaders-best";
const FEVER_AT = 30;
const FEVER_SECONDS = 7;
const START_HEARTS = 3;
const BLOCK_WORDS = [
  "block",
  "dodge",
  "deflect",
  "shield",
  "parry",
  "evade",
  "duck",
  "guard",
  "brace",
  "cover",
];
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
/** passive damage (spread, chain, turret) never takes a word below this */
const PASSIVE_FLOOR = 2;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)] as T;
}

function loadBest(): number {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(v: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(v));
  } catch {
    // not saved, fine
  }
}

export function gradeFor(score: number): string {
  if (score >= 600000) return "S+";
  if (score >= 300000) return "S";
  if (score >= 120000) return "A";
  if (score >= 50000) return "B";
  if (score >= 15000) return "C";
  return "D";
}

export function getInvadersBest(): number {
  return loadBest();
}

export class InvadersGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private emit: (e: GameEvent) => void;
  private words: string[] = FALLBACK_WORDS;
  private raf = 0;
  private last = 0;
  private w = 800;
  private h = 600;
  private dpr = 1;
  private font = "monospace";
  colors = {
    main: "#7fb069",
    text: "#d3dbd4",
    sub: "#5a6b5f",
    error: "#c9594b",
    bg: "#1c211e",
  };

  phase: Phase = "ready";
  paused = false;
  private enemies: Enemy[] = [];
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private shots: Shot[] = [];
  private floaters: Floater[] = [];
  private nextId = 1;
  private target: Enemy | null = null;
  wave = 0;
  private toSpawn = 0;
  private spawnTimer = 0;
  private score = 0;
  private best = loadBest();
  private newBestShown = false;
  private coins = 0;
  private hearts = START_HEARTS;
  private maxHearts = START_HEARTS;
  private shields = 0;
  private bombs = 1;
  private combo = 0;
  private maxCombo = 0;
  private feverLeft = 0;
  private overdrive = 0;
  private overdriveLeft = 0;
  private overdriveX = 0;
  private heat = 0;
  private jamLeft = 0;
  private freezeLeft = 0;
  private rapidLeft = 0;
  private slowmoLeft = 0;
  private warpLeft = 0;
  private blindLeft = 0;
  private blackHole: { x: number; y: number; left: number } | null = null;
  private kills = 0;
  private keys = 0;
  private misses = 0;
  private hitThisWave = false;
  private typosForgiven = 0;
  private secondChanceUsed = false;
  private streakCount = 0;
  private streakTimer = 0;
  private shake = 0;
  private zoom = 0;
  private hitstop = 0;
  private flash = 0;
  private flashColor = "#ffffff";
  private time = 0;
  private turretTimer = 0;
  private wingmanTimer = 0;
  private shredderTimer = 0;
  private eventTimer = 0;
  private eventName: string | null = null;
  private eventLeft = 0;
  private dangerCooldown = 0;
  private mutators: WaveMutatorId[] = [];
  private boss: BossDef | null = null;
  private bossMax = 0;
  private bossX = 0;
  private bossY = 110;
  private bossTimer = 0;
  private berserk = false;
  private beamCharge = 0;
  private beamWord: Enemy | null = null;
  private hydraClock = 0;
  private upgrades: Partial<Record<UpgradeId, number>> = {};
  private shop: ShopOffer[] = [];
  private rerollWord = "reroll";
  private rerollCost = 15;
  private buffer = "";
  private stars: { x: number; y: number; z: number }[] = [];

  constructor(canvas: HTMLCanvasElement, emit: (e: GameEvent) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.emit = emit;
    this.font = getComputedStyle(document.body).fontFamily || "monospace";
    for (let i = 0; i < 140; i++) {
      this.stars.push({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) });
    }
    this.resize();
  }

  setWords(words: string[]): void {
    const clean = words.filter((w) => /^[a-z]+$/.test(w));
    if (clean.length > 200) this.words = clean;
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(300, rect.width);
    this.h = Math.max(300, rect.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  start(): void {
    this.last = performance.now();
    const loop = (t: number): void => {
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (!this.paused) this.update(dt);
      this.render();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  snapshot(): Snapshot {
    const bossParts = this.enemies.filter((e) => e.bossPart && !e.dead).length;
    return {
      phase: this.phase,
      wave: this.wave,
      score: this.score,
      best: this.best,
      coins: this.coins,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      shields: this.shields,
      bombs: this.bombs,
      combo: this.combo,
      mult: this.comboMult(),
      maxCombo: this.maxCombo,
      fever: this.feverLeft,
      overdrive: this.overdrive,
      heat: this.heat,
      jammed: this.jamLeft > 0,
      kills: this.kills,
      freeze: this.freezeLeft,
      rapid: this.rapidLeft,
      slowmo: this.slowmoLeft,
      warp: this.warpLeft,
      mutators: this.mutators.map(
        (m) => WAVE_MUTATORS.find((w) => w.id === m)?.name ?? m,
      ),
      event: this.eventLeft > 0 ? this.eventName : null,
      boss: this.boss
        ? { name: this.boss.name, parts: bossParts, max: this.bossMax }
        : null,
      enemies:
        this.enemies.filter((e) => !e.dead && !e.bullet).length + this.toSpawn,
      shop: this.shop,
      rerollWord: this.rerollWord,
      rerollCost: this.rerollCost,
      buffer: this.buffer,
      upgrades: this.upgrades,
      accuracy:
        this.keys === 0
          ? 100
          : Math.round(((this.keys - this.misses) / this.keys) * 100),
      paused: this.paused,
      leeched: this.enemies.some(
        (e) => !e.dead && e.kind === "leech" && e.phase === 1,
      ),
    };
  }

  private up(id: UpgradeId): number {
    return this.upgrades[id] ?? 0;
  }

  private has(m: WaveMutatorId): boolean {
    return this.mutators.includes(m);
  }

  // ---- input

  /** returns true when the key was used by the game */
  key(k: string): boolean {
    if (k === "Tab") {
      if (this.phase === "wave") this.paused = !this.paused;
      return true;
    }
    if (this.paused) return false;
    if (this.phase === "ready" || this.phase === "over") {
      return this.menuType(
        k,
        this.phase === "ready" ? ["start"] : ["again"],
        () => {
          this.newGame();
        },
      );
    }
    if (this.phase === "shop") {
      const options = [
        ...this.shop.map((o) => o.word),
        "next",
        this.rerollWord,
      ];
      return this.menuType(k, options, (word) => {
        if (word === "next") {
          this.startWave();
          return;
        }
        if (word === this.rerollWord) {
          this.reroll();
          return;
        }
        const offer = this.shop.find((o) => o.word === word);
        if (offer) this.buy(offer);
      });
    }
    if (k === "Enter") {
      this.fireBomb();
      return true;
    }
    if (k === " ") {
      this.fireOverdrive();
      return true;
    }
    if (k === "Backspace") {
      this.target = null;
      return true;
    }
    if (k.length !== 1) return false;
    const ch = k.toLowerCase();
    if (!/[a-z]/.test(ch)) return true;
    this.typeLetter(ch);
    return true;
  }

  private menuType(
    k: string,
    options: string[],
    done: (word: string) => void,
  ): boolean {
    if (k === "Backspace") {
      this.buffer = this.buffer.slice(0, -1);
      return true;
    }
    if (k.length !== 1 || !/[a-zA-Z]/.test(k)) return k === "Enter";
    const next = this.buffer + k.toLowerCase();
    if (options.some((o) => o.startsWith(next))) {
      this.buffer = next;
      const match = options.find((o) => o === next);
      if (match !== undefined) {
        this.buffer = "";
        done(match);
      }
    } else {
      this.buffer = "";
      this.emit({ type: "miss" });
    }
    return true;
  }

  private typeLetter(ch: string): void {
    this.keys++;
    if (this.jamLeft > 0) {
      this.emit({ type: "jam" });
      return;
    }
    let t = this.target && !this.target.dead ? this.target : null;
    if (t && t.word[t.typed] !== ch) {
      // snap shot: a letter bullet can be shot down without losing your lock
      const bullet = this.closestBullet(ch);
      if (bullet) {
        this.hitEnemy(bullet, 1, true);
        this.emit({ type: "snipe" });
        return;
      }
    }
    if (!t) {
      const options = this.enemies.filter(
        (e) => !e.dead && e.word[e.typed] === ch && this.visible(e),
      );
      options.sort((a, b) => this.danger(b) - this.danger(a));
      t = options[0] ?? null;
      this.target = t?.bullet === true ? null : t;
    }
    if (!t || t.word[t.typed] !== ch) {
      this.miss();
      return;
    }
    this.heat = Math.max(0, this.heat - 2);
    const crit = Math.random() < this.up("crit") * 0.15 ? 1 : 0;
    this.hitEnemy(t, (this.rapidLeft > 0 ? 2 : 1) + crit, true);
  }

  private closestBullet(ch: string): Enemy | undefined {
    return this.enemies
      .filter((e) => !e.dead && e.bullet && e.word[e.typed] === ch)
      .sort((a, b) => this.danger(b) - this.danger(a))[0];
  }

  private miss(): void {
    this.misses++;
    if (this.target) this.target.clean = false;
    this.heat += 34 * (1 - this.up("heatsink") * 0.4);
    if (this.heat >= 100) {
      this.heat = 0;
      this.jamLeft = 1.4;
      this.emit({ type: "jam" });
    }
    if (this.typosForgiven < this.up("steady") * 2) {
      this.typosForgiven++;
    } else if (this.combo > 0) {
      if (this.combo >= 10) {
        this.emit({ type: "comboLost", combo: this.combo });
      }
      this.combo = 0;
    }
    this.shake = Math.max(this.shake, 5);
    this.emit({ type: "miss" });
  }

  /** remove letters; `own` = typed by the player. passive hits never kill */
  private hitEnemy(e: Enemy, letters: number, own: boolean): void {
    const ship = this.ship();
    const floor = own ? 0 : PASSIVE_FLOOR;
    for (let i = 0; i < letters && e.word.length - e.typed > floor; i++) {
      const ch = e.word[e.typed] ?? "";
      e.typed++;
      // the shot letter flies off as debris
      this.particles.push({
        x: e.x + rand(-8, 8),
        y: e.y + e.size + 18,
        vx: rand(-160, 160),
        vy: rand(-260, -120),
        life: 0.7,
        max: 0.7,
        size: 18,
        color: own ? this.colors.main : "#9fd8ff",
        square: false,
        text: ch,
      });
      this.shots.push({
        x1: ship.x + rand(-4, 4),
        y1: ship.y + (this.has("reverse") ? 14 : -14),
        x2: e.x,
        y2: e.y,
        life: 0.1,
        color:
          this.feverLeft > 0
            ? pick(this.palette())
            : own
              ? this.colors.main
              : "#9fd8ff",
        width: this.feverLeft > 0 ? 5 : 3,
      });
    }
    e.hitFlash = 0.08;
    e.lastHit = this.time;
    e.y -= this.has("reverse") ? -4 : 4;
    this.burst(e.x, e.y, 10, [e.color, "#ffffff"], 220);
    if (own) {
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      const tier = COMBO_TIERS.find((c) => c.at === this.combo);
      if (tier) {
        this.emit({ type: "combo", combo: this.combo, name: tier.name });
      }
      if (this.combo % FEVER_AT === 0) {
        this.feverLeft = FEVER_SECONDS + this.up("fevercore") * 3;
        this.emit({ type: "fever" });
      }
      this.addScore(10 * this.comboMult());
      this.addOverdrive(0.6);
      this.shake = Math.max(this.shake, 1.5);
      this.emit({ type: "hit", combo: this.combo });
    }
    if (e.typed >= e.word.length) this.wordDone(e);
  }

  private wordDone(e: Enemy): void {
    const next = e.extraWords.shift();
    if (next !== undefined) {
      e.word = next;
      e.typed = 0;
      this.burst(e.x, e.y, 40, ["#9fb8ff", "#ffffff"], 380);
      this.rings.push({
        x: e.x,
        y: e.y,
        r: e.size,
        max: e.size * 3,
        color: "#9fb8ff",
        life: 0.4,
      });
      if (e.extraWords.length === 0 && e.kind !== "capital") {
        e.color = ENEMIES[e.kind].color;
      }
      return;
    }
    this.killEnemy(e, true);
  }

  private killEnemy(e: Enemy, own: boolean): void {
    if (e.dead) return;
    e.dead = true;
    if (this.target === e) this.target = null;

    if (e === this.beamWord) {
      this.beamWord = null;
      this.beamCharge = 0;
      this.emit({ type: "beamBlocked" });
      this.burst(e.x, e.y, 80, ["#5fd4ff", "#ffffff"], 600);
      this.rings.push({
        x: e.x,
        y: e.y,
        r: 10,
        max: 160,
        color: "#5fd4ff",
        life: 0.5,
      });
      return;
    }
    if (e.bullet) {
      this.addScore(25 * this.comboMult());
      this.burst(e.x, e.y, 14, [e.color, "#fff2c8"], 240);
      return;
    }

    this.kills++;
    this.streakCount = this.streakTimer > 0 ? this.streakCount + 1 : 1;
    this.streakTimer = 1.8;
    const streak = KILL_STREAKS.find(([n]) => n === this.streakCount);
    if (streak) this.emit({ type: "streak", name: streak[1] });

    const def = ENEMIES[e.kind];
    const sharp =
      own && e.clean && this.up("sharpshooter") > 0
        ? 1 + this.up("sharpshooter") * 0.5
        : 1;
    const points =
      (e.bossPart ? 1500 : def.score) *
      (e.elite ? 2 : 1) *
      this.comboMult() *
      (this.feverLeft > 0 ? 2 : 1) *
      (this.warpLeft > 0 ? 2 : 1) *
      sharp;
    this.addScore(points);
    const coinMult =
      (1 + this.up("magnet") * 0.5) * (this.has("doublecoins") ? 2 : 1);
    this.coins += Math.round(
      ((e.bossPart ? 15 : def.coins) + this.up("greed")) *
        coinMult *
        (e.elite ? 2 : 1),
    );
    this.addOverdrive(e.bossPart ? 12 : 4);
    this.explode(e.x, e.y, e.size, e.color);
    this.hitstop = Math.max(
      this.hitstop,
      e.bossPart || e.kind === "capital" ? 0.09 : 0.035,
    );
    this.zoom = Math.max(this.zoom, e.bossPart || e.elite ? 0.05 : 0.02);
    this.addFloater(
      e.x,
      e.y - 20,
      `+${Math.round(points)}`,
      e.color,
      e.elite ? 22 : 16,
    );
    this.emit({
      type: "kill",
      kind: e.bossPart ? "boss" : e.kind,
      name: e.elite ? `${ELITES[e.elite].name} ${def.name}` : def.name,
      x: e.x,
      y: e.y,
      points,
      streak: this.streakCount,
      elite: e.elite !== undefined,
    });

    if (
      this.up("vampire") > 0 &&
      this.kills % 40 === 0 &&
      this.hearts < this.maxHearts
    ) {
      this.hearts++;
      this.addFloater(
        this.ship().x,
        this.ship().y - 40,
        "+1 heart",
        "#ff7eb6",
        18,
      );
    }
    if (e.pickup) this.collect(e.pickup, e.x, e.y);
    if (e.kind === "splitter") {
      for (const dx of [-28, 28]) this.spawnEnemy("scout", e.x + dx, e.y);
    }
    if (e.elite === "volatile") {
      for (let i = 0; i < 3; i++) {
        this.spawnBullet(e.x + rand(-20, 20), e.y, "#ff6a3d");
      }
    }
    // passive splash: spread and chain lightning, never lethal
    const near = this.enemies
      .filter((o) => !o.dead && o !== e && !o.bossPart && !o.bullet)
      .sort(
        (a, b) =>
          Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y),
      );
    for (let i = 0; i < Math.min(2, this.up("spread")); i++) {
      const o = near[i];
      if (o) this.hitEnemy(o, 1, false);
    }
    if (this.up("chain") > 0 && near[0]) {
      const o = near[0];
      this.shots.push({
        x1: e.x,
        y1: e.y,
        x2: o.x,
        y2: o.y,
        life: 0.25,
        color: "#9fd8ff",
        width: 4,
      });
      this.hitEnemy(o, this.up("chain"), false);
    }
    if (e.bossPart) {
      this.emit({ type: "bossPart" });
      if (this.boss?.id === "hydra") this.hydraClock = 5;
      if (this.boss?.id === "twins" && !this.berserk) {
        const sideLeft = this.enemies.some(
          (o) => !o.dead && o.bossPart && o.group === e.group,
        );
        if (!sideLeft) {
          this.berserk = true;
          this.emit({ type: "berserk" });
        }
      }
      this.shake = Math.max(this.shake, 16);
    }
  }

  private collect(kind: PickupKind, x: number, y: number): void {
    this.emit({ type: "pickup", kind });
    this.addFloater(x, y - 36, PICKUPS[kind].name, PICKUPS[kind].color, 18);
    this.rings.push({
      x,
      y,
      r: 10,
      max: 90,
      color: PICKUPS[kind].color,
      life: 0.5,
    });
    switch (kind) {
      case "bomb":
        this.bombs++;
        break;
      case "freeze":
        this.freezeLeft = 4;
        break;
      case "rapid":
        this.rapidLeft = 6;
        break;
      case "shield":
        this.shields = Math.min(3, this.shields + 1);
        break;
      case "nuke":
        this.nuke();
        break;
      case "slowmo":
        this.slowmoLeft = 5;
        break;
      case "coins":
        this.coins += 25;
        break;
      case "heart":
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        break;
    }
  }

  private nuke(): void {
    this.flash = 1;
    this.flashColor = "#fff2c8";
    this.shake = 34;
    this.hitstop = 0.12;
    this.rings.push({
      x: this.w / 2,
      y: this.h / 2,
      r: 10,
      max: Math.max(this.w, this.h),
      color: "#fff2c8",
      life: 0.7,
    });
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.bossPart) {
        e.typed = Math.min(e.word.length - 1, e.typed + 3);
      } else {
        this.killEnemy(e, false);
      }
    }
  }

  private fireBomb(): void {
    if (this.bombs <= 0) {
      this.emit({ type: "miss" });
      return;
    }
    this.bombs--;
    this.emit({ type: "bomb" });
    this.nuke();
    if (this.up("bigbombs") > 0) {
      this.freezeLeft = Math.max(this.freezeLeft, 3);
    }
  }

  private fireOverdrive(): void {
    if (this.overdrive < 100) return;
    this.overdrive = 0;
    this.overdriveLeft = 2.6;
    this.overdriveX = 0;
    this.emit({ type: "overdrive" });
  }

  private addOverdrive(n: number): void {
    if (this.overdrive >= 100 || this.overdriveLeft > 0) return;
    this.overdrive = Math.min(
      100,
      this.overdrive + n * (1 + this.up("overcharge") * 0.35),
    );
    if (this.overdrive >= 100) this.emit({ type: "overdriveReady" });
  }

  private addScore(n: number): void {
    this.score += Math.round(n);
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(this.best);
      if (!this.newBestShown && this.score > 5000) {
        this.newBestShown = true;
        this.emit({ type: "newBest", score: this.score });
      }
    }
  }

  comboMult(): number {
    const c = this.combo;
    if (c >= 150) return 6;
    if (c >= 100) return 5;
    if (c >= 50) return 4;
    if (c >= 25) return 3;
    if (c >= 10) return 2;
    return 1;
  }

  palette(): string[] {
    return [
      this.colors.main,
      "#ff7eb6",
      "#5fd4ff",
      "#f2c84b",
      "#c6f25f",
      "#b98cff",
    ];
  }

  // ---- flow

  newGame(): void {
    this.enemies = [];
    this.particles = [];
    this.rings = [];
    this.shots = [];
    this.floaters = [];
    this.target = null;
    this.wave = 0;
    this.score = 0;
    this.newBestShown = false;
    this.best = loadBest();
    this.coins = 0;
    this.hearts = START_HEARTS;
    this.maxHearts = START_HEARTS;
    this.shields = 0;
    this.bombs = 1;
    this.combo = 0;
    this.maxCombo = 0;
    this.feverLeft = 0;
    this.overdrive = 0;
    this.overdriveLeft = 0;
    this.heat = 0;
    this.jamLeft = 0;
    this.freezeLeft = 0;
    this.rapidLeft = 0;
    this.slowmoLeft = 0;
    this.warpLeft = 0;
    this.blindLeft = 0;
    this.blackHole = null;
    this.kills = 0;
    this.keys = 0;
    this.misses = 0;
    this.secondChanceUsed = false;
    this.upgrades = {};
    this.buffer = "";
    this.startWave();
  }

  private startWave(): void {
    this.wave++;
    this.phase = "wave";
    this.shop = [];
    this.hitThisWave = false;
    this.typosForgiven = 0;
    this.target = null;
    this.beamWord = null;
    this.beamCharge = 0;
    this.berserk = false;
    this.eventTimer = rand(5, 8);
    this.eventLeft = 0;
    const isBoss = this.wave % 5 === 0;
    this.boss = isBoss
      ? (BOSSES[(this.wave / 5 - 1) % BOSSES.length] as BossDef)
      : null;
    // mutators from wave 2, a second one stacks on from wave 6
    let count = 0;
    if (!isBoss && this.wave >= 6) count = 2;
    else if (!isBoss && this.wave >= 2) count = 1;
    const pool = [...WAVE_MUTATORS];
    const chosen: (typeof WAVE_MUTATORS)[number][] = [];
    while (chosen.length < count && pool.length > 0) {
      const i = Math.floor(Math.random() * pool.length);
      chosen.push(pool.splice(i, 1)[0] as (typeof WAVE_MUTATORS)[number]);
    }
    this.mutators = chosen.map((m) => m.id);
    const many = this.has("swarm") || this.has("tiny") ? 1.4 : 1;
    this.toSpawn = isBoss ? 0 : Math.round((8 + this.wave * 2.5) * many);
    this.spawnTimer = 0.8;
    if (this.up("shieldgen") > 0) this.shields = Math.max(this.shields, 1);
    if (this.up("shieldregen") > 0 && this.wave % 2 === 0) {
      this.shields = Math.min(3, this.shields + 1);
    }
    if (this.boss) this.spawnBoss(this.boss);
    if (this.has("capital")) {
      for (let i = 0; i < 2; i++) {
        this.spawnEnemy("capital", this.w * (0.3 + i * 0.4));
      }
    }
    this.emit({
      type: "wave",
      wave: this.wave,
      boss: this.boss,
      mutators: chosen.map((m) => ({ name: m.name, text: m.text })),
    });
  }

  private openShop(): void {
    this.phase = "shop";
    this.buffer = "";
    this.rerollCost = 15 + this.wave * 2;
    this.rollShop();
    this.emit({ type: "shop" });
  }

  private rollShop(): void {
    const options = UPGRADES.filter((u) => this.up(u.id) < u.max);
    const chosen: UpgradeDef[] = [];
    while (chosen.length < 4 && options.length > 0) {
      const i = Math.floor(Math.random() * options.length);
      chosen.push(options.splice(i, 1)[0] as UpgradeDef);
    }
    const firsts = new Set<string>(["n", "r"]);
    this.shop = chosen.map((upgrade) => {
      let word = this.plainWord(4, 7);
      for (let i = 0; i < 30 && firsts.has(word.slice(0, 1)); i++) {
        word = this.plainWord(4, 7);
      }
      firsts.add(word.slice(0, 1));
      const scale = 1 + this.up(upgrade.id) * 0.5 + this.wave * 0.05;
      return { upgrade, word, cost: Math.round(upgrade.cost * scale) };
    });
  }

  private reroll(): void {
    if (this.coins < this.rerollCost) {
      this.emit({ type: "cantAfford" });
      return;
    }
    this.coins -= this.rerollCost;
    this.rerollCost += 10;
    this.rollShop();
    this.emit({ type: "reroll" });
  }

  private buy(offer: ShopOffer): void {
    if (this.coins < offer.cost) {
      this.emit({ type: "cantAfford" });
      return;
    }
    this.coins -= offer.cost;
    const id = offer.upgrade.id;
    this.upgrades = { ...this.upgrades, [id]: this.up(id) + 1 };
    if (id === "hull") {
      this.maxHearts++;
      this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    }
    if (id === "bombbay") this.bombs += 2;
    if (id === "repair") {
      this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    }
    this.shop = this.shop.filter((o) => o !== offer);
    this.emit({ type: "bought", upgrade: offer.upgrade });
  }

  // ---- spawning

  private plainWord(min: number, max: number): string {
    const pool = this.words.filter((w) => w.length >= min && w.length <= max);
    return pick(pool.length > 10 ? pool : this.words);
  }

  private wordOf(min: number, max: number): string {
    let lenMin = min;
    let lenMax = max;
    if (this.has("long")) {
      lenMin = Math.max(min, 8);
      lenMax = Math.max(max, 12);
    } else if (this.has("tiny")) {
      lenMin = Math.min(min, 3);
      lenMax = Math.min(max, 4);
    }
    const pool = this.words.filter(
      (w) => w.length >= lenMin && w.length <= lenMax,
    );
    const list = pool.length > 10 ? pool : this.words;
    // a first letter nobody else on screen starts with
    const taken = new Set(
      this.enemies.filter((e) => !e.dead).map((e) => e.word[e.typed]),
    );
    for (let i = 0; i < 30; i++) {
      const w = pick(list);
      if (!taken.has(w[0] ?? "")) return w;
    }
    return pick(list);
  }

  private pickKind(): EnemyKind {
    const forced: Partial<Record<WaveMutatorId, EnemyKind[]>> = {
      heavy: ["tank", "tank", "shielded", "capital"],
      kamikaze: ["kamikaze", "charger"],
      swarm: ["scout", "scout", "zigzag", "orbiter"],
      tiny: ["scout", "drone"],
      goldrush: ["gold", "drone", "scout"],
      teleport: ["teleporter"],
      hives: ["hive", "drone"],
      minefield: ["minelayer", "drone"],
    };
    for (const m of this.mutators) {
      const f = forced[m];
      if (f && Math.random() < 0.65) return pick(f);
    }
    const options = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => {
      const d = ENEMIES[k];
      return d.weight > 0 && (d.from <= this.wave || this.has("chaos"));
    });
    const total = options.reduce((s, k) => s + ENEMIES[k].weight, 0);
    let roll = Math.random() * total;
    for (const k of options) {
      roll -= ENEMIES[k].weight;
      if (roll <= 0) return k;
    }
    return "drone";
  }

  private spawnBullet(x: number, y: number, color: string): void {
    const e = this.spawnEnemy("bomblet", x, y);
    e.color = color;
    e.bullet = true;
    const ship = this.ship();
    const d = Math.hypot(ship.x - x, ship.y - y) || 1;
    const speed = ENEMIES.bomblet.speed * (1 + this.wave * 0.03);
    e.vx = ((ship.x - x) / d) * speed;
    e.vy = ((ship.y - y) / d) * speed;
  }

  private spawnEnemy(kind: EnemyKind, x?: number, y?: number): Enemy {
    const def = ENEMIES[kind];
    const giant = (this.has("giants") ? 1.6 : 1) * 1.35;
    const word =
      kind === "bomblet"
        ? pick(this.freeLetters())
        : this.wordOf(def.len[0], def.len[1]);
    const reverse = this.has("reverse");
    const e: Enemy = {
      id: this.nextId++,
      kind,
      word,
      typed: 0,
      extraWords: [],
      x: x ?? rand(60, this.w - 60),
      y: y ?? (reverse ? this.h + 20 : -20),
      vx: 0,
      vy: 0,
      size: def.size * giant,
      color: def.color,
      shape: def.shape,
      age: 0,
      hitFlash: 0,
      pickup: undefined,
      phase: 0,
      timer: rand(1, 2.5),
      shootTimer: rand(2, 4),
      lastHit: 0,
      bullet: kind === "bomblet",
      elite: undefined,
      bossPart: false,
      group: 0,
      clean: true,
      dead: false,
    };
    if (kind === "shielded") {
      e.extraWords = [this.wordOf(5, 7)];
      e.color = "#9fb8ff";
    }
    if (kind === "capital") {
      e.extraWords = [this.wordOf(9, 13), this.wordOf(9, 13)];
    }
    if (kind === "gold") {
      e.y = rand(60, this.h * 0.35);
      e.x = Math.random() < 0.5 ? -30 : this.w + 30;
      e.vx = e.x < 0 ? 1 : -1;
    }
    // elites: more often as the waves go on
    const eliteChance = this.has("elites")
      ? 1
      : Math.min(0.35, 0.04 + this.wave * 0.025);
    if (
      !e.bullet &&
      kind !== "gold" &&
      kind !== "capital" &&
      Math.random() < eliteChance
    ) {
      this.makeElite(e, pick(Object.keys(ELITES) as EliteId[]));
    }
    const pickupChance = 0.08 * (1 + this.up("lucky"));
    if (!e.bullet && Math.random() < pickupChance) {
      e.pickup = this.rollPickup();
    }
    this.enemies.push(e);
    return e;
  }

  private makeElite(e: Enemy, id: EliteId): void {
    e.elite = id;
    if (id === "armored") e.extraWords.push(this.wordOf(5, 7));
    if (id === "giant") {
      e.size *= 1.8;
      e.word = this.wordOf(9, 13);
    }
  }

  private rollPickup(): PickupKind {
    const entries = Object.entries(PICKUPS) as [
      PickupKind,
      (typeof PICKUPS)[PickupKind],
    ][];
    const total = entries.reduce((s, [, p]) => s + p.weight, 0);
    let roll = Math.random() * total;
    for (const [k, p] of entries) {
      roll -= p.weight;
      if (roll <= 0) return k;
    }
    return "coins";
  }

  /** letters no word on screen starts with right now */
  private freeLetters(): string[] {
    const taken = new Set(
      this.enemies.filter((e) => !e.dead).map((e) => e.word[e.typed]),
    );
    const free = ALPHABET.filter((l) => !taken.has(l));
    return free.length > 0 ? free : ALPHABET;
  }

  private spawnBoss(def: BossDef): void {
    const loop = Math.floor((this.wave - 1) / (BOSSES.length * 5));
    const parts = def.parts + loop * 2;
    this.bossMax = parts;
    this.bossX = this.w / 2;
    this.bossY = 110;
    this.bossTimer = 2.5;
    this.hydraClock = 0;
    for (let i = 0; i < parts; i++) {
      const e = this.spawnEnemy("drone", this.w / 2, this.bossY);
      e.word = this.wordOf(def.len[0] + loop, def.len[1] + loop);
      e.bossPart = true;
      e.color = def.color;
      e.shape =
        def.id === "hydra" || def.id === "worm" ? "triangle" : "hexagon";
      e.size = def.id === "worm" ? 22 : 26;
      e.pickup = undefined;
      e.elite = undefined;
      e.extraWords = [];
      e.timer = i;
      e.group = def.id === "twins" ? i % 2 : i;
    }
    this.emit({ type: "bossLine", line: pick(def.lines) });
  }

  private ship(): { x: number; y: number } {
    return { x: this.w / 2, y: this.has("reverse") ? 46 : this.h - 46 };
  }

  private danger(e: Enemy): number {
    return this.has("reverse") ? this.h - e.y : e.y;
  }

  private visible(e: Enemy): boolean {
    if (this.blindLeft > 0 && !e.bullet) return false;
    if (this.has("fog") || this.has("blackout")) {
      return this.danger(e) > this.h * 0.4 || e.bossPart;
    }
    return true;
  }

  // ---- update

  private update(dt: number): void {
    this.time += dt;
    this.updateFx(dt);
    if (this.hitstop > 0) {
      // freeze frame on big kills
      this.hitstop -= dt;
      return;
    }
    const world =
      dt * (this.slowmoLeft > 0 ? 0.5 : 1) * (this.warpLeft > 0 ? 2 : 1);
    const streaking = this.feverLeft > 0 || this.warpLeft > 0;
    for (const s of this.stars) {
      s.y += world * s.z * (streaking ? 0.9 : 0.15);
      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }
    if (this.phase !== "wave") return;

    this.feverLeft = this.tickDown(this.feverLeft, dt, () => {
      this.emit({ type: "feverEnd" });
    });
    this.freezeLeft = this.tickDown(this.freezeLeft, dt);
    this.rapidLeft = this.tickDown(this.rapidLeft, dt);
    this.slowmoLeft = this.tickDown(this.slowmoLeft, dt);
    this.warpLeft = this.tickDown(this.warpLeft, dt);
    this.blindLeft = this.tickDown(this.blindLeft, dt);
    this.jamLeft = this.tickDown(this.jamLeft, dt);
    this.eventLeft = this.tickDown(this.eventLeft, dt);
    this.heat = Math.max(0, this.heat - dt * 18);
    if (this.streakTimer > 0) this.streakTimer -= dt;
    if (this.has("quake")) this.shake = Math.max(this.shake, 3.5);
    if (this.dangerCooldown > 0) this.dangerCooldown -= dt;

    if (this.toSpawn > 0) {
      this.spawnTimer -= world;
      if (this.spawnTimer <= 0) {
        this.toSpawn--;
        this.spawnEnemy(this.pickKind());
        const base = Math.max(0.3, 1.25 * 0.93 ** this.wave);
        const many = this.has("swarm") || this.has("tiny") ? 0.5 : 1;
        this.spawnTimer = base * many * rand(0.6, 1.3);
      }
    }
    if (this.has("meteors") && Math.random() < world * 0.9) {
      this.spawnEnemy("bomblet");
    }
    if (this.has("letterrain") && Math.random() < world * 0.8) {
      this.spawnBullet(
        rand(40, this.w - 40),
        this.has("reverse") ? this.h + 10 : -10,
        "#ff9a2e",
      );
    }

    this.updateEvents(world);
    this.updateBoss(world);
    this.updateHelpers(dt);
    this.updateEnemies(world);
    this.updateOverdrive(dt);

    this.enemies = this.enemies.filter((e) => !e.dead);
    const left = this.enemies.filter((e) => !e.bullet).length;
    if (this.toSpawn === 0 && left === 0) {
      this.enemies = [];
      this.clearWave();
    }
  }

  private tickDown(value: number, dt: number, onEnd?: () => void): number {
    if (value <= 0) return 0;
    const next = Math.max(0, value - dt);
    if (next === 0) onEnd?.();
    return next;
  }

  private updateEvents(dt: number): void {
    if (this.boss) return;
    this.eventTimer -= dt;
    if (this.eventTimer > 0) return;
    this.eventTimer = rand(7, 11) * Math.max(0.55, 1 - this.wave * 0.03);
    const ev = pick(EVENTS);
    this.eventName = ev.name;
    this.eventLeft = 5;
    this.emit({ type: "event", name: ev.name, text: ev.text, good: ev.good });
    this.runEvent(ev.id);
  }

  private runEvent(id: EventId): void {
    const top = this.has("reverse") ? this.h + 20 : -20;
    switch (id) {
      case "asteroids":
        for (let i = 0; i < 4; i++) {
          const e = this.spawnEnemy(
            "drone",
            -30 - i * 60,
            rand(40, this.h * 0.4),
          );
          e.shape = "hexagon";
          e.color = "#8a7a6a";
          e.vx = rand(60, 110);
          e.phase = 9;
          e.elite = undefined;
          e.extraWords = [];
        }
        break;
      case "reinforcements":
        for (let i = 0; i < 4; i++) {
          const e = this.spawnEnemy(
            this.pickKind(),
            rand(60, this.w - 60),
            top,
          );
          this.rings.push({
            x: e.x,
            y: Math.max(20, Math.min(this.h - 20, e.y)),
            r: 5,
            max: 60,
            color: e.color,
            life: 0.4,
          });
        }
        break;
      case "emp":
        this.flash = 0.5;
        this.flashColor = "#9fd8ff";
        for (const e of this.enemies) {
          const canScramble =
            !e.dead && !e.bullet && !e.bossPart && e.typed === 0;
          if (canScramble && e !== this.target) {
            e.word = this.wordOf(e.word.length, e.word.length);
          }
        }
        break;
      case "flare":
        this.flash = 1;
        this.flashColor = "#fff2c8";
        this.blindLeft = 1.5;
        break;
      case "blackhole":
        this.blackHole = {
          x: rand(this.w * 0.25, this.w * 0.75),
          y: this.h * 0.35,
          left: 5,
        };
        break;
      case "convoy":
        for (let i = 0; i < 4; i++) {
          const e = this.spawnEnemy("gold");
          e.x = -40 - i * 80;
          e.vx = 1;
          e.y = this.h * 0.2;
        }
        break;
      case "supplydrop":
        for (let i = 0; i < 3; i++) {
          const e = this.spawnEnemy("drone", rand(80, this.w - 80), top);
          e.shape = "square";
          e.color = "#f2b63a";
          e.pickup = this.rollPickup();
          e.elite = undefined;
          e.extraWords = [];
        }
        break;
      case "letterstorm":
        for (let i = 0; i < 8; i++) {
          const side = i % 4 === 0 ? -10 : this.w + 10;
          const fromSide = i % 2 === 0;
          this.spawnBullet(
            fromSide ? side : rand(0, this.w),
            fromSide ? rand(0, this.h * 0.4) : top,
            "#ff6a3d",
          );
        }
        break;
      case "elitesquad":
        for (let i = 0; i < 3; i++) {
          const kinds: EnemyKind[] = ["drone", "zigzag", "charger"];
          const e = this.spawnEnemy(
            pick(kinds),
            this.w * (0.25 + i * 0.25),
            top,
          );
          if (!e.elite) {
            this.makeElite(e, pick(Object.keys(ELITES) as EliteId[]));
          }
          this.emit({
            type: "elite",
            name: e.elite ? ELITES[e.elite].name : "ELITE",
          });
        }
        break;
      case "warp":
        this.warpLeft = 5;
        break;
    }
  }

  private speedMult(e: Enemy): number {
    const close = this.has("shortfuse")
      ? 1 + Math.max(0, this.danger(e) / this.h - 0.4) * 2
      : 1;
    return (
      (1 + (this.wave - 1) * 0.07) *
      (this.has("speed") ? 1.4 : 1) *
      (1 - this.up("slow") * 0.12) *
      (this.freezeLeft > 0 ? 0 : 1) *
      (e.elite === "swift" ? 1.6 : 1) *
      (this.berserk ? 1.5 : 1) *
      close
    );
  }

  private updateEnemies(dt: number): void {
    const ship = this.ship();
    const reverse = this.has("reverse");
    const dir = reverse ? -1 : 1;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.age += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.bossPart || e === this.beamWord) continue;
      this.moveEnemy(e, dt, ship, dir);
    }
    if (this.blackHole) {
      this.blackHole.left -= dt;
      if (this.blackHole.left <= 0) this.blackHole = null;
    }
    const close = this.enemies.some(
      (e) =>
        !e.dead && !e.bullet && !e.bossPart && this.danger(e) > this.h * 0.78,
    );
    if (close && this.dangerCooldown <= 0) {
      this.dangerCooldown = 2.5;
      this.emit({ type: "danger" });
    }
  }

  private moveEnemy(
    e: Enemy,
    dt: number,
    ship: { x: number; y: number },
    dir: number,
  ): void {
    const def = ENEMIES[e.kind];
    const sm = this.speedMult(e);
    const moving = sm > 0 ? 1 : 0;
    const speed = def.speed * sm;

    if (this.blackHole && !e.bullet) {
      const dx = this.blackHole.x - e.x;
      const dy = this.blackHole.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * 40 * dt * moving;
      e.y += (dy / d) * 20 * dt * moving + speed * 0.5 * dt * dir;
    }

    // regen elites grow letters back if you leave them alone
    const idle = this.time - e.lastHit > 2.2 && e !== this.target;
    if (e.elite === "regen" && e.typed > 0 && idle) {
      e.typed--;
      e.lastHit = this.time;
    }

    // some enemies shoot letter bullets
    const shooter =
      e.kind === "sniper" ||
      e.kind === "bomber" ||
      e.elite !== undefined ||
      e.kind === "drone";
    if (!e.bullet && shooter && this.wave >= 2 && moving) {
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        const base = e.kind === "drone" ? rand(6, 10) : rand(2.5, 4);
        e.shootTimer = base * Math.max(0.5, 1 - this.wave * 0.03);
        if (e.kind !== "drone" || Math.random() < 0.5) {
          this.spawnBullet(e.x, e.y + 16 * dir, e.color);
        }
      }
    }

    if (e.bullet) {
      e.x += e.vx * dt * moving;
      e.y += e.vy * dt * moving;
      if (Math.hypot(e.x - ship.x, e.y - ship.y) < 26) {
        e.dead = true;
        this.explode(e.x, e.y, 12, this.colors.error);
        this.damagePlayer();
      } else if (
        e.y > this.h + 40 ||
        e.y < -60 ||
        e.x < -60 ||
        e.x > this.w + 60
      ) {
        e.dead = true;
      }
      return;
    }

    if (e.phase === 9) {
      // asteroid: drifts sideways, falls slowly
      e.x += e.vx * dt * moving;
      e.y += 12 * dt * dir * moving;
      if (e.x > this.w + 60) e.dead = true;
      return;
    }

    switch (e.kind) {
      case "gold":
        e.x += e.vx * speed * dt * 2;
        if (e.x < -400 || e.x > this.w + 400) e.dead = true;
        return;
      case "zigzag":
        e.x += Math.sin(e.age * 3) * 90 * dt * moving;
        break;
      case "orbiter":
        e.x += Math.cos(e.age * 4) * 140 * dt * moving;
        break;
      case "charger":
        e.y += speed * Math.min(4, 1 + e.age * 0.35) * dt * dir;
        this.checkReach(e);
        return;
      case "teleporter":
        e.timer -= dt;
        if (e.timer <= 0 && moving) {
          e.timer = rand(2, 3.2);
          this.burst(e.x, e.y, 20, [e.color, "#ffffff"], 250);
          e.x = rand(60, this.w - 60);
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 4,
            max: 50,
            color: e.color,
            life: 0.3,
          });
        }
        break;
      case "hive":
        e.timer -= dt;
        if (e.timer <= 0 && moving) {
          e.timer = rand(2.5, 4);
          this.spawnEnemy("scout", e.x + rand(-30, 30), e.y + 20 * dir);
        }
        break;
      case "minelayer":
        e.timer -= dt;
        if (e.timer <= 0 && moving) {
          e.timer = rand(1.5, 2.5);
          const mine = this.spawnEnemy("bomblet", e.x, e.y);
          mine.bullet = true;
          mine.color = "#e06b8a";
          mine.vx = 0;
          mine.vy = 22 * dir;
        }
        break;
      case "leech":
        if (e.phase === 1) {
          e.x = ship.x + Math.sin(e.age * 8) * 26;
          e.y = ship.y - 34 * dir;
          e.timer -= dt;
          if (e.timer <= 0) {
            e.timer = 0.8;
            if (this.combo > 0) this.combo = Math.max(0, this.combo - 5);
            this.addFloater(
              ship.x,
              ship.y - 50 * dir,
              "-5 combo",
              "#a0e070",
              14,
            );
          }
          return;
        }
        if (Math.abs(e.y - ship.y) < 70) {
          e.phase = 1;
          e.timer = 0.8;
          this.emit({ type: "leech" });
          return;
        }
        break;
      case "kamikaze":
        if (e.phase === 0) {
          e.timer -= dt;
          if (e.timer <= 0) {
            e.phase = 1;
            e.timer = 0.7;
          }
          break;
        }
        if (e.phase === 1) {
          e.timer -= dt;
          if (e.timer <= 0) {
            e.phase = 2;
            const d = Math.hypot(ship.x - e.x, ship.y - e.y) || 1;
            e.vx = ((ship.x - e.x) / d) * 300;
            e.vy = ((ship.y - e.y) / d) * 300;
          }
          return;
        }
        e.x += e.vx * dt * moving;
        e.y += e.vy * dt * moving;
        this.checkReach(e);
        return;
      case "scrambler":
        e.timer -= dt;
        if (e.timer <= 0 && e !== this.target && e.typed === 0) {
          e.timer = 1.4;
          e.word = this.wordOf(def.len[0], def.len[1]);
        }
        break;
      case "healer":
        e.timer -= dt;
        if (e.timer <= 0) {
          e.timer = 2.6;
          this.healAround(e);
        }
        break;
      case "sniper": {
        const park = dir < 0 ? this.h * 0.8 : this.h * 0.2;
        const parked = dir > 0 ? e.y >= park : e.y <= park;
        if (parked) return;
        break;
      }
      default:
        break;
    }
    if (this.has("teleport") && e.kind !== "teleporter") {
      e.timer -= dt;
      if (e.timer <= 0 && moving) {
        e.timer = rand(2.5, 4);
        e.x = rand(60, this.w - 60);
      }
    }
    const pull = Math.min(Math.abs(ship.x - e.x), 10);
    e.x += Math.sign(ship.x - e.x) * pull * dt * moving;
    e.y += speed * dt * dir;
    e.x = Math.max(20, Math.min(this.w - 20, e.x));
    this.checkReach(e);
  }

  private healAround(e: Enemy): void {
    for (const o of this.enemies) {
      const near = Math.hypot(o.x - e.x, o.y - e.y) < 180;
      if (o === e || o.dead || o.bullet || o.typed === 0 || !near) continue;
      o.typed = Math.max(0, o.typed - 1);
      this.shots.push({
        x1: e.x,
        y1: e.y,
        x2: o.x,
        y2: o.y,
        life: 0.3,
        color: "#7fe0a8",
        width: 2,
      });
    }
  }

  private checkReach(e: Enemy): void {
    const reached = this.has("reverse") ? e.y <= 60 : e.y >= this.h - 60;
    if (!reached) return;
    e.dead = true;
    if (this.target === e) this.target = null;
    this.explode(e.x, e.y, e.size, this.colors.error);
    this.damagePlayer();
  }

  private damagePlayer(): void {
    this.hitThisWave = true;
    if (this.shields > 0) {
      this.shields--;
      this.emit({ type: "shieldHit" });
      this.flash = 0.4;
      this.flashColor = "#7f9fff";
      this.rings.push({
        x: this.ship().x,
        y: this.ship().y,
        r: 20,
        max: 120,
        color: "#7f9fff",
        life: 0.4,
      });
      return;
    }
    this.hearts--;
    this.shake = 26;
    this.zoom = 0.06;
    this.flash = 0.7;
    this.flashColor = this.colors.error;
    this.hitstop = 0.08;
    if (this.combo >= 10) this.emit({ type: "comboLost", combo: this.combo });
    this.combo = 0;
    if (this.up("timewarp") > 0) {
      this.slowmoLeft = Math.max(this.slowmoLeft, 3);
    }
    const saved =
      this.hearts <= 0 && this.up("secondchance") > 0 && !this.secondChanceUsed;
    if (saved) {
      this.secondChanceUsed = true;
      this.hearts = 1;
      this.emit({ type: "secondChance" });
      return;
    }
    this.emit({ type: "hurt", hearts: this.hearts });
    if (this.hearts <= 0) {
      this.phase = "over";
      this.buffer = "";
      const ship = this.ship();
      for (let i = 0; i < 6; i++) {
        this.explode(
          ship.x + rand(-40, 40),
          ship.y + rand(-30, 10),
          40,
          pick([this.colors.error, "#ff9a2e", "#fff2c8"]),
        );
      }
      this.emit({ type: "gameOver" });
    }
  }

  private positionBossParts(parts: Enemy[], by: number, dt: number): void {
    if (!this.boss) return;
    const t = this.time;
    const reverse = this.has("reverse");
    const rage = this.berserk ? 1.8 : 1;
    if (this.boss.id === "worm") {
      // a snake: segments follow a sine path down the screen
      const speedUp = 1 + (1 - parts.length / this.bossMax) * 1.5;
      this.bossTimer += dt * speedUp;
      parts.forEach((p, i) => {
        const s = this.bossTimer * 0.9 - i * 0.35;
        const depth = 60 + ((s * 26) % (this.h * 0.62));
        p.x = this.w / 2 + Math.sin(s * 1.3) * this.w * 0.38;
        p.y = reverse ? this.h - depth : depth;
      });
      const middle = this.w / 2;
      this.bossX = parts[0]?.x ?? middle;
      return;
    }
    if (this.boss.id !== "glitch") {
      this.bossX = this.w / 2 + Math.sin(t * 0.6 * rage) * (this.w * 0.25);
    }
    parts.forEach((p, i) => {
      if (this.boss?.id === "twins") {
        const side = p.group === 0 ? -1 : 1;
        const cx =
          this.w / 2 + side * this.w * 0.22 + Math.sin(t * rage) * 40 * side;
        const a = i * 1.7 + t * 1.4 * rage;
        p.x = cx + Math.cos(a) * 60;
        p.y = by + Math.sin(a) * 30 + 40;
        return;
      }
      const a = (i / Math.max(1, parts.length)) * Math.PI * 2 + t * 0.7 * rage;
      p.x = this.bossX + Math.cos(a) * 150;
      p.y = by + Math.sin(a) * 44 + 40;
    });
  }

  private updateBoss(dt: number): void {
    if (!this.boss) return;
    const parts = this.enemies.filter((e) => e.bossPart && !e.dead);
    const reverse = this.has("reverse");
    const by = reverse ? this.h - this.bossY : this.bossY;
    this.positionBossParts(parts, by, dt);

    if (parts.length === 0) {
      const name = this.boss.name;
      const points = 25000 * Math.ceil(this.wave / 5);
      this.addScore(points);
      this.coins += 80;
      for (let i = 0; i < 10; i++) {
        this.explode(
          this.bossX + rand(-120, 120),
          by + rand(-40, 60),
          50,
          pick([this.boss.color, "#fff2c8", "#ff9a2e"]),
        );
      }
      this.rings.push({
        x: this.bossX,
        y: by,
        r: 20,
        max: Math.max(this.w, this.h),
        color: "#ffffff",
        life: 0.8,
      });
      this.flash = 1;
      this.flashColor = "#ffffff";
      this.shake = 44;
      this.hitstop = 0.25;
      this.zoom = 0.1;
      this.boss = null;
      this.emit({ type: "bossDown", name, points });
      return;
    }

    if (this.boss.id !== "worm") {
      this.bossTimer -= dt * (this.berserk ? 1.8 : 1);
    }
    this.bossAbility(parts, by, dt, by + 50 * (reverse ? -1 : 1));
  }

  private bossAbility(
    parts: Enemy[],
    by: number,
    dt: number,
    top: number,
  ): void {
    const boss = this.boss;
    if (!boss) return;
    switch (boss.id) {
      case "mothership":
        if (this.bossTimer <= 0) {
          this.bossTimer = Math.max(1, 2.6 - this.wave * 0.05);
          const kinds: EnemyKind[] = ["drone", "scout", "zigzag", "orbiter"];
          this.spawnEnemy(pick(kinds), this.bossX + rand(-80, 80), top);
          if (Math.random() < 0.25) {
            this.emit({ type: "bossLine", line: pick(boss.lines) });
          }
        }
        break;
      case "carrier":
        if (this.bossTimer <= 0) {
          this.bossTimer = Math.max(1.6, 3.2 - this.wave * 0.05);
          for (const dx of [-70, 70]) {
            const k = this.spawnEnemy("kamikaze", this.bossX + dx, top);
            k.timer = rand(0.4, 1);
          }
          if (Math.random() < 0.3) {
            this.emit({ type: "bossLine", line: pick(boss.lines) });
          }
        }
        break;
      case "typewriter":
        if (this.bossTimer <= 0) {
          this.bossTimer = Math.max(0.5, 1.1 - this.wave * 0.01);
          this.spawnBullet(this.bossX + rand(-60, 60), top, "#e0e0e0");
          if (Math.random() < 0.1) {
            this.emit({ type: "bossLine", line: pick(boss.lines) });
          }
        }
        break;
      case "twins":
        if (this.bossTimer <= 0) {
          this.bossTimer = this.berserk ? 1.2 : 2.6;
          const p = pick(parts);
          this.spawnBullet(p.x, p.y, boss.color);
        }
        break;
      case "worm":
        if (Math.random() < dt * 0.6) {
          const p = pick(parts);
          this.spawnBullet(p.x, p.y, boss.color);
        }
        if (
          parts.some((p) => this.danger(p) > this.h * 0.6) &&
          this.dangerCooldown <= 0
        ) {
          this.dangerCooldown = 3;
          this.damagePlayer();
          this.emit({ type: "bossLine", line: "CRUNCH" });
        }
        break;
      case "hydra":
        this.hydra(parts, by, dt, top);
        break;
      case "core":
        this.core(by, dt);
        break;
      case "glitch":
        if (this.bossTimer <= 0) {
          this.bossTimer = 2.2;
          this.bossX = rand(160, this.w - 160);
          for (const p of parts) {
            if (p !== this.target && p.typed === 0) {
              p.word = this.wordOf(boss.len[0], boss.len[1]);
            }
          }
          this.spawnBullet(this.bossX, by, boss.color);
          this.burst(this.bossX, by, 40, [boss.color, "#ffffff"], 340);
        }
        break;
    }
  }

  private hydra(parts: Enemy[], by: number, dt: number, top: number): void {
    const boss = this.boss;
    if (!boss) return;
    if (this.hydraClock > 0) {
      this.hydraClock -= dt;
      if (this.hydraClock <= 0 && parts.length < this.bossMax) {
        const e = this.spawnEnemy("drone", this.bossX, by);
        e.word = this.wordOf(boss.len[0], boss.len[1]);
        e.bossPart = true;
        e.color = boss.color;
        e.shape = "triangle";
        e.size = 26;
        e.pickup = undefined;
        e.elite = undefined;
        e.extraWords = [];
        this.emit({ type: "regrow" });
      }
    }
    if (this.bossTimer <= 0) {
      this.bossTimer = 2.4;
      this.spawnEnemy("scout", this.bossX, top);
      this.spawnBullet(this.bossX, top, boss.color);
    }
  }

  private core(by: number, dt: number): void {
    const boss = this.boss;
    if (!boss) return;
    const reverse = this.has("reverse");
    if (!this.beamWord && this.bossTimer <= 0) {
      this.bossTimer = 5.5;
      this.beamCharge = 2.6;
      const ship = this.ship();
      const e = this.spawnEnemy(
        "drone",
        ship.x + rand(-120, 120),
        reverse ? ship.y + 80 : ship.y - 80,
      );
      const free = BLOCK_WORDS.filter(
        (w) => !this.enemies.some((o) => !o.dead && o.word[o.typed] === w[0]),
      );
      e.word = free.length > 0 ? pick(free) : "block";
      e.color = "#5fd4ff";
      e.shape = "cross";
      e.pickup = undefined;
      e.elite = undefined;
      e.extraWords = [];
      e.size = 14;
      this.beamWord = e;
      this.emit({ type: "beamCharge" });
      return;
    }
    if (!this.beamWord) return;
    this.beamCharge -= dt;
    if (this.beamCharge > 0) return;
    this.beamWord.dead = true;
    if (this.target === this.beamWord) this.target = null;
    this.beamWord = null;
    this.shots.push({
      x1: this.bossX,
      y1: by,
      x2: this.ship().x,
      y2: this.ship().y,
      life: 0.6,
      color: "#ff5a4f",
      width: 26,
    });
    this.damagePlayer();
    this.emit({ type: "bossLine", line: pick(boss.lines) });
  }

  private updateHelpers(dt: number): void {
    const alive = this.enemies.filter((e) => !e.dead && e !== this.beamWord);
    const ship = this.ship();
    const byDanger = (a: Enemy, b: Enemy): number =>
      this.danger(b) - this.danger(a);
    if (this.up("turret") > 0) {
      this.turretTimer -= dt;
      if (this.turretTimer <= 0) {
        this.turretTimer = 4 / this.up("turret");
        const e = alive.filter((o) => !o.bullet).sort(byDanger)[0];
        if (e) this.hitEnemy(e, 1, false);
      }
    }
    if (this.up("shredder") > 0) {
      this.shredderTimer -= dt;
      if (this.shredderTimer <= 0) {
        this.shredderTimer = 3 / this.up("shredder");
        const b = alive.filter((o) => o.bullet).sort(byDanger)[0];
        if (b) {
          this.shots.push({
            x1: ship.x - 40,
            y1: ship.y,
            x2: b.x,
            y2: b.y,
            life: 0.15,
            color: "#ff9a2e",
            width: 2,
          });
          this.killEnemy(b, false);
        }
      }
    }
    if (this.up("wingman") > 0) {
      this.wingmanTimer -= dt;
      if (this.wingmanTimer <= 0) {
        this.wingmanTimer = 7 / this.up("wingman");
        // the wingman only finishes off nearly dead small fry
        const small = alive.filter(
          (e) =>
            !e.bossPart &&
            !e.bullet &&
            e.word.length - e.typed <= 2 &&
            e.extraWords.length === 0,
        );
        const e = small.sort(byDanger)[0];
        if (e) {
          this.shots.push({
            x1: ship.x + 48,
            y1: ship.y,
            x2: e.x,
            y2: e.y,
            life: 0.2,
            color: "#c6f25f",
            width: 3,
          });
          this.killEnemy(e, false);
        }
      }
    }
  }

  private updateOverdrive(dt: number): void {
    if (this.overdriveLeft <= 0) return;
    this.overdriveLeft -= dt;
    const p = 1 - this.overdriveLeft / 2.6;
    this.overdriveX =
      (Math.sin(p * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) * this.w;
    this.shake = Math.max(this.shake, 9);
    for (const e of this.enemies) {
      if (e.dead || Math.abs(e.x - this.overdriveX) > 40) continue;
      if (!e.bossPart) {
        this.killEnemy(e, false);
      } else if (Math.random() < dt * 5 && e.word.length - e.typed > 1) {
        e.typed++;
      }
    }
    if (Math.random() < 0.7) {
      this.burst(
        this.overdriveX,
        rand(0, this.h),
        5,
        ["#ffffff", this.colors.main, "#5fd4ff"],
        240,
      );
    }
  }

  private clearWave(): void {
    const perfect = !this.hitThisWave;
    const bonus = 1500 * this.wave * (perfect ? 2 : 1);
    this.addScore(bonus);
    this.coins += 12 + this.wave * 3;
    this.boss = null;
    this.mutators = [];
    this.blackHole = null;
    this.eventLeft = 0;
    this.emit({ type: "waveClear", wave: this.wave, perfect, bonus });
    this.openShop();
  }

  // ---- fx

  private burst(
    x: number,
    y: number,
    n: number,
    colors: string[],
    speed: number,
  ): void {
    for (let i = 0; i < n && this.particles.length < 1100; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random());
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: rand(0.3, 0.8),
        max: 0.8,
        size: rand(1.5, 3.8),
        color: pick(colors),
        square: Math.random() < 0.4,
        text: undefined,
      });
    }
  }

  private explode(x: number, y: number, size: number, color: string): void {
    this.burst(
      x,
      y,
      40 + size * 3,
      [color, "#ffffff", "#ff9a2e", "#fff2c8"],
      300 + size * 10,
    );
    this.rings.push({
      x,
      y,
      r: size * 0.5,
      max: size * 4 + 40,
      color,
      life: 0.45,
    });
    this.rings.push({
      x,
      y,
      r: size * 0.3,
      max: size * 2.5 + 20,
      color: "#ffffff",
      life: 0.3,
    });
    this.shake = Math.max(this.shake, Math.min(20, size * 0.6));
  }

  private addFloater(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
  ): void {
    this.floaters.push({ x, y, text, color, life: 1, size });
    if (this.floaters.length > 16) this.floaters.shift();
  }

  private updateFx(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy = p.vy * 0.96 + (p.text !== undefined ? 500 : 120) * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const s of this.shots) s.life -= dt;
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const f of this.floaters) {
      f.y -= 45 * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    this.shake *= Math.pow(0.004, dt);
    this.flash *= Math.pow(0.02, dt);
    this.zoom *= Math.pow(0.002, dt);
  }

  // ---- render

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (this.zoom > 0.002) {
      ctx.translate(w / 2, h / 2);
      ctx.scale(1 + this.zoom, 1 + this.zoom);
      ctx.translate(-w / 2, -h / 2);
    }
    if (this.shake > 0.3) {
      ctx.translate(
        rand(-this.shake, this.shake),
        rand(-this.shake, this.shake),
      );
    }

    const streak = this.feverLeft > 0 || this.warpLeft > 0;
    for (const s of this.stars) {
      ctx.globalAlpha = 0.25 + s.z * 0.55;
      ctx.fillStyle = streak ? pick(this.palette()) : this.colors.text;
      ctx.fillRect(s.x * w, s.y * h, 1.5 * s.z, streak ? 14 * s.z : 1.6);
    }
    ctx.globalAlpha = 1;

    if (this.blackHole) this.drawBlackHole(ctx, this.blackHole);

    const ship = this.ship();
    const reverse = this.has("reverse");
    const baseY = reverse ? 60 : h - 60;
    ctx.strokeStyle = this.hearts <= 1 ? this.colors.error : this.colors.sub;
    ctx.globalAlpha =
      this.hearts <= 1 ? 0.5 + Math.sin(this.time * 8) * 0.3 : 0.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(w, baseY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    if (this.boss) this.drawBossBody(ctx);

    if (this.overdriveLeft > 0) {
      const g = ctx.createLinearGradient(
        this.overdriveX - 50,
        0,
        this.overdriveX + 50,
        0,
      );
      g.addColorStop(0, "transparent");
      g.addColorStop(0.5, "#ffffff");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(this.overdriveX - 50, 0, 100, h);
      ctx.globalAlpha = 1;
    }

    for (const r of this.rings) {
      const p = 1 - r.life / 0.5;
      ctx.globalAlpha = Math.max(0, r.life * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        r.x,
        r.y,
        Math.max(0, r.r + (r.max - r.r) * Math.max(0, Math.min(1, p))),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.lineCap = "round";
    for (const s of this.shots) {
      ctx.globalAlpha = Math.min(1, s.life * 8);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const e of this.enemies) {
      if (!e.dead) this.drawEnemy(ctx, e);
    }

    if (this.beamWord && this.boss) {
      const by = reverse ? h - this.bossY : this.bossY;
      const p = 1 - this.beamCharge / 2.6;
      ctx.strokeStyle = "#ff5a4f";
      ctx.globalAlpha = 0.3 + p * 0.6;
      ctx.lineWidth = 2 + p * 18;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(this.bossX, by);
      ctx.lineTo(ship.x, ship.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.text !== undefined) {
        ctx.font = `bold ${p.size}px ${this.font}`;
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.square) {
        ctx.fillRect(p.x, p.y, p.size * 1.6, p.size * 1.6);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    if (this.phase !== "over") this.drawShip(ctx, ship.x, ship.y, reverse);

    ctx.textAlign = "center";
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = `bold ${f.size}px ${this.font}`;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this.drawOverlays(ctx, ship);
  }

  private drawBlackHole(
    ctx: CanvasRenderingContext2D,
    hole: { x: number; y: number },
  ): void {
    const g = ctx.createRadialGradient(hole.x, hole.y, 4, hole.x, hole.y, 120);
    g.addColorStop(0, "#000000");
    g.addColorStop(0.35, "rgba(80,0,120,0.6)");
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b98cff";
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(
        hole.x,
        hole.y,
        30 + ((this.time * 60 + i * 30) % 90),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawOverlays(
    ctx: CanvasRenderingContext2D,
    ship: { x: number; y: number },
  ): void {
    const { w, h } = this;
    if (this.flash > 0.01) {
      ctx.globalAlpha = this.flash * 0.6;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    if (this.freezeLeft > 0) {
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = "#5fd4ff";
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    if (this.jamLeft > 0) {
      ctx.globalAlpha = 0.18 + Math.sin(this.time * 30) * 0.06;
      ctx.fillStyle = this.colors.error;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    if (this.has("blackout") || this.blindLeft > 0) {
      const reach = h * (this.blindLeft > 0 ? 0.3 : 0.75);
      const g = ctx.createRadialGradient(
        ship.x,
        ship.y,
        60,
        ship.x,
        ship.y,
        reach,
      );
      g.addColorStop(0, "transparent");
      g.addColorStop(1, "rgba(0,0,0,0.94)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawShip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    reverse: boolean,
  ): void {
    const d = reverse ? -1 : 1;
    const fever = this.feverLeft > 0;
    let c = this.colors.main;
    if (fever) c = pick(this.palette());
    else if (this.jamLeft > 0) c = this.colors.error;
    if (this.heat > 20) {
      ctx.globalAlpha = this.heat / 140;
      ctx.fillStyle = "#ff6a3d";
      ctx.beginPath();
      ctx.arc(x, y - 16 * d, 10 + this.heat / 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = pick(["#ff9a2e", "#fff2c8", "#ff6a3d"]);
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 13 * d);
    ctx.lineTo(x + 8, y + 13 * d);
    ctx.lineTo(x, y + (24 + Math.random() * (fever ? 30 : 12)) * d);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x, y - 24 * d);
    ctx.lineTo(x + 22, y + 14 * d);
    ctx.lineTo(x, y + 6 * d);
    ctx.lineTo(x - 22, y + 14 * d);
    ctx.closePath();
    ctx.fill();
    if (this.shields > 0) {
      ctx.strokeStyle = "#7f9fff";
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 6) * 0.2;
      ctx.lineWidth = 2 + this.shields;
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.up("wingman") > 0) {
      ctx.fillStyle = "#c6f25f";
      const wx = x + 48 + Math.sin(this.time * 2) * 6;
      ctx.beginPath();
      ctx.moveTo(wx, y - 9 * d);
      ctx.lineTo(wx + 8, y + 7 * d);
      ctx.lineTo(wx - 8, y + 7 * d);
      ctx.closePath();
      ctx.fill();
    }
    if (this.up("turret") > 0 || this.up("shredder") > 0) {
      ctx.fillStyle = "#ff9a2e";
      ctx.fillRect(x - 46, y - 4, 10, 10);
    }
  }

  private drawBossBody(ctx: CanvasRenderingContext2D): void {
    const boss = this.boss;
    if (!boss || boss.id === "worm") return;
    const by = this.has("reverse") ? this.h - this.bossY : this.bossY;
    ctx.save();
    if (boss.id === "twins") {
      for (const side of [-1, 1]) {
        const group = side === -1 ? 0 : 1;
        const alive = this.enemies.some(
          (e) => !e.dead && e.bossPart && e.group === group,
        );
        if (!alive) continue;
        ctx.fillStyle = boss.color;
        ctx.globalAlpha = this.berserk
          ? 0.6 + Math.sin(this.time * 20) * 0.3
          : 0.85;
        ctx.beginPath();
        ctx.arc(this.w / 2 + side * this.w * 0.22, by + 40, 40, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.translate(this.bossX, by);
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = boss.color;
    ctx.globalAlpha = 0.9;
    const t = this.time;
    switch (boss.id) {
      case "mothership":
      case "carrier":
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          90,
          boss.id === "carrier" ? 18 : 26,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.fillStyle = this.colors.bg;
        for (let i = -3; i <= 3; i++) ctx.fillRect(i * 22 - 4, -4, 8, 8);
        break;
      case "hydra":
        ctx.beginPath();
        ctx.arc(0, 0, 40 + Math.sin(t * 3) * 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "typewriter":
        ctx.fillRect(-70, -26, 140, 52);
        ctx.fillStyle = this.colors.bg;
        for (let i = 0; i < 10; i++) {
          const bob = (Math.floor(t * 12 + i) % 2) * 4;
          ctx.fillRect(-62 + i * 13, -14 + bob, 9, 9);
        }
        break;
      case "core": {
        const charge = this.beamWord ? 1 - this.beamCharge / 2.6 : 0;
        ctx.rotate(t * (1 + charge * 6));
        ctx.fillRect(-34, -34, 68, 68);
        ctx.fillStyle = "#fff2c8";
        ctx.globalAlpha = 0.3 + charge * 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + charge * 16, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "glitch":
        for (let i = 0; i < 8; i++) {
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = pick([boss.color, "#5fd4ff", "#ff5a4f"]);
          ctx.fillRect(rand(-60, 30), rand(-30, 20), rand(20, 70), rand(6, 18));
        }
        break;
      default:
        break;
    }
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const s = e.size;
    const close = !e.bossPart && !e.bullet && this.danger(e) > this.h * 0.72;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === "kamikaze" && e.phase === 1) {
      const ship = this.ship();
      ctx.strokeStyle = "#ff5a4f";
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ship.x - e.x, ship.y - e.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    if (e.elite) {
      ctx.strokeStyle = ELITES[e.elite].color;
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 8) * 0.3;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, s + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const cloaked = this.has("invisible") && !e.bossPart && !e.bullet;
    if (!cloaked && !e.bullet) {
      ctx.rotate(e.shape === "star" ? e.age * 3 : 0);
      let fill = e.color;
      if (e.hitFlash > 0) fill = "#ffffff";
      else if (close && Math.sin(this.time * 20) > 0) fill = this.colors.error;
      ctx.fillStyle = fill;
      this.shapePath(ctx, e.shape, s);
      ctx.fill();
    }
    if (e.extraWords.length > 0) {
      ctx.strokeStyle = "#9fb8ff";
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2 + e.extraWords.length;
      ctx.beginPath();
      ctx.arc(0, 0, s + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (e.pickup) {
      const p = PICKUPS[e.pickup];
      ctx.fillStyle = p.color;
      ctx.font = `bold 13px ${this.font}`;
      ctx.textAlign = "center";
      ctx.beginPath();
      ctx.arc(e.x + s + 8, e.y - s, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.colors.bg;
      ctx.fillText(p.icon, e.x + s + 8, e.y - s + 4);
    }

    if (!this.visible(e)) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = this.colors.sub;
      ctx.font = `16px ${this.font}`;
      ctx.textAlign = "center";
      ctx.fillText("? ? ?", e.x, e.y + s + 20);
      ctx.globalAlpha = 1;
      return;
    }
    this.drawWord(ctx, e, close);
  }

  private drawWord(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    close: boolean,
  ): void {
    const targeted = e === this.target;
    const s = e.size;
    const phantom = e.kind === "phantom" || this.has("phantom");
    const fade = phantom ? 0.2 + Math.abs(Math.sin(e.age * 1.8)) * 0.8 : 1;
    let size = this.has("giants") ? 26 : 21;
    if (e.bullet) size = 22;
    ctx.font = `${e.bullet ? "bold " : ""}${size}px ${this.font}`;
    ctx.textAlign = "left";
    const typed = e.word.slice(0, e.typed);
    const rest = e.word.slice(e.typed);
    const full = ctx.measureText(e.word).width;
    const x0 = e.x - full / 2;
    if (e.bullet) {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(e.x, e.y, size * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.colors.bg;
      ctx.fillText(rest, x0, e.y + size * 0.35);
      return;
    }
    const y0 = e.y + s + size + 2;
    let pill = this.colors.bg;
    if (targeted) pill = this.colors.text;
    else if (close) pill = this.colors.error;
    ctx.globalAlpha = targeted ? 0.95 : 0.65 * fade;
    ctx.fillStyle = pill;
    ctx.beginPath();
    ctx.roundRect(x0 - 6, y0 - size, full + 12, size + 9, 6);
    ctx.fill();
    ctx.fillStyle = targeted ? this.colors.bg : this.colors.sub;
    ctx.globalAlpha = (targeted ? 1 : fade) * 0.45;
    ctx.fillText(typed, x0, y0);
    ctx.globalAlpha = targeted ? 1 : fade;
    let ink = this.colors.text;
    if (targeted) ink = this.colors.bg;
    else if (e === this.beamWord) ink = "#5fd4ff";
    ctx.fillStyle = ink;
    ctx.fillText(rest, x0 + ctx.measureText(typed).width, y0);
    ctx.globalAlpha = 1;
    if (e.elite) {
      ctx.font = `bold 11px ${this.font}`;
      ctx.textAlign = "center";
      ctx.fillStyle = ELITES[e.elite].color;
      ctx.fillText(ELITES[e.elite].name, e.x, e.y - s - 14);
    }
    if (targeted) {
      ctx.strokeStyle = this.colors.main;
      ctx.lineWidth = 2.5;
      const r = s + 12 + Math.sin(this.time * 10) * 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + this.time * 2;
        ctx.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
        ctx.lineTo(e.x + Math.cos(a) * (r + 10), e.y + Math.sin(a) * (r + 10));
      }
      ctx.stroke();
    }
  }

  private shapePath(
    ctx: CanvasRenderingContext2D,
    shape: Shape,
    s: number,
  ): void {
    ctx.beginPath();
    switch (shape) {
      case "circle":
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        return;
      case "triangle":
        ctx.moveTo(0, s);
        ctx.lineTo(s, -s * 0.8);
        ctx.lineTo(-s, -s * 0.8);
        ctx.closePath();
        return;
      case "square":
        ctx.rect(-s, -s, s * 2, s * 2);
        return;
      case "diamond":
        ctx.moveTo(0, -s);
        ctx.lineTo(s, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s, 0);
        ctx.closePath();
        return;
      case "hexagon":
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          if (i === 0) {
            ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
          } else {
            ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
          }
        }
        ctx.closePath();
        return;
      case "star":
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const r = i % 2 === 0 ? s : s * 0.45;
          if (i === 0) {
            ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          } else {
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
        }
        ctx.closePath();
        return;
      case "ufo":
        ctx.ellipse(0, 0, s * 1.4, s * 0.5, 0, 0, Math.PI * 2);
        ctx.moveTo(s * 0.5, -s * 0.2);
        ctx.arc(0, -s * 0.2, s * 0.5, 0, Math.PI, true);
        return;
      case "cross":
        ctx.rect(-s * 0.35, -s, s * 0.7, s * 2);
        ctx.rect(-s, -s * 0.35, s * 2, s * 0.7);
        return;
    }
  }
}
