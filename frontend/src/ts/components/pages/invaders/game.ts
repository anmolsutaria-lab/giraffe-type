import {
  BOSSES,
  BossDef,
  COMBO_TIERS,
  ENEMIES,
  EnemyKind,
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
 * word kills it. Waves, bosses every 5th wave, a shop between waves where
 * you type an upgrade's word to buy it, pickups, bombs, overdrive.
 *
 * Self contained: owns its canvas, its loop and its keyboard input. The page
 * listens to events for the DOM effects (callouts, banners, sound).
 */

export type GameEvent =
  | { type: "hit"; combo: number }
  | { type: "miss" }
  | {
      type: "kill";
      kind: EnemyKind | "boss";
      x: number;
      y: number;
      points: number;
      streak: number;
    }
  | { type: "streak"; name: string }
  | { type: "combo"; combo: number; name: string }
  | { type: "comboLost"; combo: number }
  | { type: "fever" }
  | { type: "feverEnd" }
  | { type: "hurt"; hearts: number }
  | { type: "shieldHit" }
  | { type: "pickup"; kind: PickupKind }
  | { type: "bomb" }
  | { type: "overdriveReady" }
  | { type: "overdrive" }
  | {
      type: "wave";
      wave: number;
      boss: BossDef | null;
      mutator: { name: string; text: string } | null;
    }
  | { type: "waveClear"; wave: number; perfect: boolean; bonus: number }
  | { type: "shop" }
  | { type: "bought"; upgrade: UpgradeDef }
  | { type: "cantAfford" }
  | { type: "bossLine"; line: string }
  | { type: "bossPart" }
  | { type: "bossDown"; name: string; points: number }
  | { type: "beamCharge" }
  | { type: "beamBlocked" }
  | { type: "regrow" }
  | { type: "newBest"; score: number }
  | { type: "gameOver" };

type Enemy = {
  id: number;
  kind: EnemyKind;
  word: string;
  typed: number;
  /** shielded: words left after this one */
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
  /** kamikaze: 0 drifting, 1 aiming, 2 diving */
  phase: number;
  timer: number;
  bossPart: boolean;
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
};

type Shot = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
};

type Floater = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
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
  maxCombo: number;
  fever: number;
  overdrive: number;
  kills: number;
  freeze: number;
  rapid: number;
  slowmo: number;
  mutator: string | null;
  boss: { name: string; parts: number; max: number } | null;
  enemies: number;
  shop: ShopOffer[];
  buffer: string;
  upgrades: Partial<Record<UpgradeId, number>>;
  accuracy: number;
  paused: boolean;
};

const BEST_KEY = "giraffetype-invaders-best";
const FEVER_AT = 30;
const FEVER_MS = 7000;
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
];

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
  if (score >= 400000) return "S+";
  if (score >= 200000) return "S";
  if (score >= 90000) return "A";
  if (score >= 40000) return "B";
  if (score >= 12000) return "C";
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

  // state
  phase: Phase = "ready";
  paused = false;
  private enemies: Enemy[] = [];
  private particles: Particle[] = [];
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
  private freezeLeft = 0;
  private rapidLeft = 0;
  private slowmoLeft = 0;
  private kills = 0;
  private keys = 0;
  private misses = 0;
  private hitThisWave = false;
  private typosForgiven = 0;
  private streakCount = 0;
  private streakTimer = 0;
  private shake = 0;
  private flash = 0;
  private flashColor = "#ffffff";
  private time = 0;
  private turretTimer = 0;
  private wingmanTimer = 0;
  private mutator: WaveMutatorId | null = null;
  private mutatorName: string | null = null;
  private boss: BossDef | null = null;
  private bossMax = 0;
  private bossX = 0;
  private bossY = 90;
  private bossTimer = 0;
  private beamCharge = 0;
  private beamWord: Enemy | null = null;
  private hydraClock = 0;
  private upgrades: Partial<Record<UpgradeId, number>> = {};
  private shop: ShopOffer[] = [];
  private buffer = "";
  private stars: { x: number; y: number; z: number }[] = [];

  constructor(canvas: HTMLCanvasElement, emit: (e: GameEvent) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.emit = emit;
    this.font = getComputedStyle(document.body).fontFamily || "monospace";
    for (let i = 0; i < 90; i++) {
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

  // ---- snapshot for the DOM HUD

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
      maxCombo: this.maxCombo,
      fever: this.feverLeft,
      overdrive: this.overdrive,
      kills: this.kills,
      freeze: this.freezeLeft,
      rapid: this.rapidLeft,
      slowmo: this.slowmoLeft,
      mutator: this.mutatorName,
      boss: this.boss
        ? { name: this.boss.name, parts: bossParts, max: this.bossMax }
        : null,
      enemies: this.enemies.filter((e) => !e.dead).length + this.toSpawn,
      shop: this.shop,
      buffer: this.buffer,
      upgrades: this.upgrades,
      accuracy:
        this.keys === 0
          ? 100
          : Math.round(((this.keys - this.misses) / this.keys) * 100),
      paused: this.paused,
    };
  }

  private up(id: UpgradeId): number {
    return this.upgrades[id] ?? 0;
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
        (word) => {
          if (word === "start" || word === "again") this.newGame();
        },
      );
    }
    if (this.phase === "shop") {
      const options = [...this.shop.map((o) => o.word), "next"];
      return this.menuType(k, options, (word) => {
        if (word === "next") {
          this.startWave();
          return;
        }
        const offer = this.shop.find((o) => o.word === word);
        if (offer) this.buy(offer);
      });
    }
    // playing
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
    let t = this.target && !this.target.dead ? this.target : null;
    if (!t) {
      // lock on: the closest enemy whose next letter matches
      const options = this.enemies.filter(
        (e) => !e.dead && e.word[e.typed] === ch && this.visible(e),
      );
      options.sort((a, b) => this.danger(b) - this.danger(a));
      t = options[0] ?? null;
      this.target = t;
    }
    if (!t || t.word[t.typed] !== ch) {
      this.miss();
      return;
    }
    const hits =
      (this.rapidLeft > 0 ? 2 : 1) +
      (Math.random() < this.up("crit") * 0.15 ? 1 : 0);
    this.hitEnemy(t, hits, true);
  }

  private miss(): void {
    this.misses++;
    if (this.typosForgiven < this.up("steady") * 2) {
      this.typosForgiven++;
    } else if (this.combo > 0) {
      if (this.combo >= 10) this.emit({ type: "comboLost", combo: this.combo });
      this.combo = 0;
    }
    this.shake = Math.max(this.shake, 4);
    this.emit({ type: "miss" });
  }

  /** remove letters from an enemy; `own` = typed by the player */
  private hitEnemy(e: Enemy, letters: number, own: boolean): void {
    const ship = this.ship();
    for (let i = 0; i < letters && e.typed < e.word.length; i++) {
      e.typed++;
      this.shots.push({
        x1: ship.x,
        y1: ship.y - 14,
        x2: e.x,
        y2: e.y,
        life: 0.12,
        color: this.feverLeft > 0 ? pick(this.palette()) : this.colors.main,
      });
    }
    e.hitFlash = 0.08;
    e.y -= 3; // knockback
    this.burst(e.x, e.y, 6, [e.color, "#ffffff"], 160);
    if (own) {
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      const tier = COMBO_TIERS.find((c) => c.at === this.combo);
      if (tier) {
        this.emit({ type: "combo", combo: this.combo, name: tier.name });
      }
      if (this.combo % FEVER_AT === 0) {
        this.feverLeft = FEVER_MS / 1000 + this.up("fevercore") * 3;
        this.emit({ type: "fever" });
      }
      this.addScore(10 * this.comboMult());
      this.addOverdrive(0.7);
      this.emit({ type: "hit", combo: this.combo });
    }
    if (e.typed >= e.word.length) this.wordDone(e);
  }

  private wordDone(e: Enemy): void {
    const next = e.extraWords.shift();
    if (next !== undefined) {
      // shield broke, the ship is still there
      e.word = next;
      e.typed = 0;
      e.color = ENEMIES[e.kind].color;
      this.burst(e.x, e.y, 30, ["#7f9fff", "#ffffff"], 300);
      if (this.target === e) this.target = null;
      return;
    }
    this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    if (this.target === e) this.target = null;
    this.kills++;
    this.streakCount = this.streakTimer > 0 ? this.streakCount + 1 : 1;
    this.streakTimer = 1.6;
    const streak = KILL_STREAKS.find(([n]) => n === this.streakCount);
    if (streak) {
      this.emit({ type: "streak", name: streak[1] });
    }

    if (e === this.beamWord) {
      this.beamWord = null;
      this.beamCharge = 0;
      this.emit({ type: "beamBlocked" });
      this.burst(e.x, e.y, 60, ["#5fd4ff", "#ffffff"], 500);
      return;
    }

    const def = ENEMIES[e.kind];
    const points =
      (e.bossPart ? 1500 : def.score) *
      this.comboMult() *
      (this.feverLeft > 0 ? 2 : 1);
    this.addScore(points);
    const coinMult =
      (1 + this.up("magnet") * 0.5) * (this.mutator === "doublecoins" ? 2 : 1);
    this.coins += Math.round((e.bossPart ? 15 : def.coins) * coinMult);
    this.addOverdrive(e.bossPart ? 12 : 4);
    this.explode(e.x, e.y, e.size, e.color);
    this.addFloater(e.x, e.y - 20, `+${Math.round(points)}`, e.color);
    this.emit({
      type: "kill",
      kind: e.bossPart ? "boss" : e.kind,
      x: e.x,
      y: e.y,
      points,
      streak: this.streakCount,
    });

    if (
      this.up("vampire") > 0 &&
      this.kills % 40 === 0 &&
      this.hearts < this.maxHearts
    ) {
      this.hearts++;
      this.addFloater(this.ship().x, this.ship().y - 40, "+1 heart", "#ff7eb6");
    }
    if (e.pickup) this.collect(e.pickup, e.x, e.y);
    if (e.kind === "splitter") {
      for (const dx of [-24, 24]) this.spawnEnemy("scout", e.x + dx, e.y);
    }
    // spread shot and chain lightning
    const near = this.enemies
      .filter((o) => !o.dead && o !== e && !o.bossPart)
      .sort(
        (a, b) =>
          Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y),
      );
    for (let i = 0; i < Math.min(2, this.up("spread")); i++) {
      const o = near[i];
      if (o) this.hitEnemy(o, 1, false);
    }
    if (this.up("chain") > 0 && near[0] && !near[0].dead) {
      const o = near[0];
      this.shots.push({
        x1: e.x,
        y1: e.y,
        x2: o.x,
        y2: o.y,
        life: 0.2,
        color: "#9fd8ff",
      });
      this.hitEnemy(o, this.up("chain") * 2, false);
    }
    if (e.bossPart) {
      this.emit({ type: "bossPart" });
      if (this.boss?.id === "hydra") this.hydraClock = 5;
      this.shake = Math.max(this.shake, 14);
    }
  }

  private collect(kind: PickupKind, x: number, y: number): void {
    this.emit({ type: "pickup", kind });
    this.addFloater(x, y - 36, PICKUPS[kind].name, PICKUPS[kind].color);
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
    this.shake = 30;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.bossPart) this.hitEnemy(e, 3, false);
      else this.killEnemy(e);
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
    return [this.colors.main, "#ff7eb6", "#5fd4ff", "#f2c84b", "#c6f25f"];
  }

  // ---- flow

  newGame(): void {
    this.enemies = [];
    this.particles = [];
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
    this.freezeLeft = 0;
    this.rapidLeft = 0;
    this.slowmoLeft = 0;
    this.kills = 0;
    this.keys = 0;
    this.misses = 0;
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
    const isBoss = this.wave % 5 === 0;
    this.boss = isBoss
      ? (BOSSES[(this.wave / 5 - 1) % BOSSES.length] as BossDef)
      : null;
    // a wave mutator from wave 2 on, never on boss waves
    const m = !isBoss && this.wave >= 2 ? pick(WAVE_MUTATORS) : null;
    this.mutator = m?.id ?? null;
    this.mutatorName = m?.name ?? null;
    this.toSpawn = isBoss
      ? 0
      : Math.round(
          (7 + this.wave * 2.2) *
            (this.mutator === "swarm" || this.mutator === "tiny" ? 1.8 : 1),
        );
    this.spawnTimer = 1.2;
    if (this.up("shieldgen") > 0) this.shields = Math.max(this.shields, 1);
    if (this.boss) this.spawnBoss(this.boss);
    this.emit({
      type: "wave",
      wave: this.wave,
      boss: this.boss,
      mutator: m ? { name: m.name, text: m.text } : null,
    });
  }

  private openShop(): void {
    this.phase = "shop";
    this.buffer = "";
    const options = UPGRADES.filter((u) => this.up(u.id) < u.max);
    const chosen: UpgradeDef[] = [];
    while (chosen.length < 4 && options.length > 0) {
      const i = Math.floor(Math.random() * options.length);
      chosen.push(options.splice(i, 1)[0] as UpgradeDef);
    }
    const used = new Set<string>(["next"]);
    this.shop = chosen.map((upgrade) => {
      let word = this.wordOf(4, 7);
      for (
        let i = 0;
        i < 20 && [...used].some((u) => u.startsWith(word.slice(0, 1)));
        i++
      ) {
        word = this.wordOf(4, 7);
      }
      used.add(word);
      const scale = 1 + this.up(upgrade.id) * 0.5 + this.wave * 0.04;
      return { upgrade, word, cost: Math.round(upgrade.cost * scale) };
    });
    this.emit({ type: "shop" });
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

  private wordOf(min: number, max: number): string {
    const lenMin =
      this.mutator === "long"
        ? Math.max(min, 7)
        : this.mutator === "tiny"
          ? Math.min(min, 3)
          : min;
    const lenMax =
      this.mutator === "long"
        ? Math.max(max, 11)
        : this.mutator === "tiny"
          ? Math.min(max, 4)
          : max;
    const pool = this.words.filter(
      (w) => w.length >= lenMin && w.length <= lenMax,
    );
    const list = pool.length > 10 ? pool : this.words;
    // prefer a first letter nobody else on screen starts with
    const taken = new Set(
      this.enemies.filter((e) => !e.dead).map((e) => e.word[e.typed]),
    );
    for (let i = 0; i < 25; i++) {
      const w = pick(list);
      if (!taken.has(w[0] ?? "")) return w;
    }
    return pick(list);
  }

  private pickKind(): EnemyKind {
    const forced: Partial<Record<WaveMutatorId, EnemyKind[]>> = {
      heavy: ["tank", "tank", "shielded"],
      kamikaze: ["kamikaze"],
      swarm: ["scout", "scout", "zigzag"],
      tiny: ["scout", "drone"],
      goldrush: ["gold", "drone", "scout"],
    };
    const f = this.mutator ? forced[this.mutator] : undefined;
    if (f && Math.random() < 0.75) return pick(f);
    const options = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => {
      const d = ENEMIES[k];
      return d.weight > 0 && (d.from <= this.wave || this.mutator === "chaos");
    });
    const total = options.reduce((s, k) => s + ENEMIES[k].weight, 0);
    let roll = Math.random() * total;
    for (const k of options) {
      roll -= ENEMIES[k].weight;
      if (roll <= 0) return k;
    }
    return "drone";
  }

  private spawnEnemy(kind: EnemyKind, x?: number, y?: number): Enemy {
    const def = ENEMIES[kind];
    const giant = (this.mutator === "giants" ? 1.7 : 1) * 1.35;
    const word =
      kind === "bomblet"
        ? pick("abcdefghijklmnopqrstuvwxyz".split(""))
        : this.wordOf(def.len[0], def.len[1]);
    const e: Enemy = {
      id: this.nextId++,
      kind,
      word,
      typed: 0,
      extraWords: kind === "shielded" ? [this.wordOf(4, 6)] : [],
      x: x ?? rand(60, this.w - 60),
      y: y ?? -20,
      vx: 0,
      vy: 0,
      size: def.size * giant,
      color: kind === "shielded" ? "#9fb8ff" : def.color,
      shape: def.shape,
      age: 0,
      hitFlash: 0,
      pickup: undefined,
      phase: 0,
      timer: rand(1, 2.5),
      bossPart: false,
      dead: false,
    };
    if (kind === "gold") {
      e.y = rand(60, this.h * 0.35);
      e.x = Math.random() < 0.5 ? -30 : this.w + 30;
      e.vx = e.x < 0 ? 1 : -1;
    }
    const pickupChance = 0.09 * (1 + this.up("lucky"));
    if (kind !== "bomblet" && Math.random() < pickupChance) {
      const entries = Object.entries(PICKUPS) as [
        PickupKind,
        (typeof PICKUPS)[PickupKind],
      ][];
      const total = entries.reduce((s, [, p]) => s + p.weight, 0);
      let roll = Math.random() * total;
      for (const [k, p] of entries) {
        roll -= p.weight;
        if (roll <= 0) {
          e.pickup = k;
          break;
        }
      }
    }
    this.enemies.push(e);
    return e;
  }

  private spawnBoss(def: BossDef): void {
    const loop = Math.floor((this.wave - 1) / (BOSSES.length * 5));
    const parts = def.parts + loop;
    this.bossMax = parts;
    this.bossX = this.w / 2;
    this.bossY = 110;
    this.bossTimer = 3;
    this.hydraClock = 0;
    for (let i = 0; i < parts; i++) {
      const e = this.spawnEnemy("drone", this.w / 2, this.bossY);
      e.word = this.wordOf(def.len[0] + loop, def.len[1] + loop);
      e.bossPart = true;
      e.color = def.color;
      e.shape = def.id === "hydra" ? "triangle" : "hexagon";
      e.size = 26;
      e.pickup = undefined;
      e.timer = i;
    }
    this.emit({ type: "bossLine", line: pick(def.lines) });
  }

  private ship(): { x: number; y: number } {
    const reverse = this.mutator === "reverse";
    return { x: this.w / 2, y: reverse ? 46 : this.h - 46 };
  }

  /** how urgent an enemy is: lower on screen = more dangerous */
  private danger(e: Enemy): number {
    return this.mutator === "reverse" ? this.h - e.y : e.y;
  }

  private visible(e: Enemy): boolean {
    if (this.mutator === "fog" || this.mutator === "blackout") {
      return this.danger(e) > this.h * 0.4 || e.bossPart;
    }
    return true;
  }

  // ---- update

  private update(dt: number): void {
    this.time += dt;
    const world = dt * (this.slowmoLeft > 0 ? 0.5 : 1);
    for (const s of this.stars) {
      s.y += world * s.z * (this.feverLeft > 0 ? 0.6 : 0.15);
      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }
    this.updateFx(dt);
    if (this.phase !== "wave") return;

    for (const timer of [
      "feverLeft",
      "freezeLeft",
      "rapidLeft",
      "slowmoLeft",
    ] as const) {
      if (this[timer] > 0) {
        this[timer] = Math.max(0, this[timer] - dt);
        if (timer === "feverLeft" && this[timer] === 0) {
          this.emit({ type: "feverEnd" });
        }
      }
    }
    if (this.streakTimer > 0) this.streakTimer -= dt;
    if (this.mutator === "quake") this.shake = Math.max(this.shake, 3);

    // spawning
    if (this.toSpawn > 0) {
      this.spawnTimer -= world;
      if (this.spawnTimer <= 0) {
        this.toSpawn--;
        const kind = this.pickKind();
        this.spawnEnemy(kind);
        const base = Math.max(0.35, 1.7 * 0.94 ** this.wave);
        this.spawnTimer =
          base *
          (this.mutator === "swarm" || this.mutator === "tiny" ? 0.5 : 1) *
          rand(0.6, 1.3);
      }
    }
    if (this.mutator === "meteors" && Math.random() < world * 0.9) {
      this.spawnEnemy("bomblet");
    }

    this.updateBoss(world);
    this.updateHelpers(dt);
    this.updateEnemies(world);
    this.updateOverdrive(dt);

    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.toSpawn === 0 && this.enemies.length === 0) this.clearWave();
  }

  private speedMult(): number {
    return (
      (1 + (this.wave - 1) * 0.06) *
      (this.mutator === "speed" ? 1.4 : 1) *
      (1 - this.up("slow") * 0.12) *
      (this.freezeLeft > 0 ? 0 : 1)
    );
  }

  private updateEnemies(dt: number): void {
    const ship = this.ship();
    const reverse = this.mutator === "reverse";
    const dir = reverse ? -1 : 1;
    const sm = this.speedMult();
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.age += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      const def = ENEMIES[e.kind];
      if (e.bossPart) continue;
      if (e === this.beamWord) continue;
      const speed = def.speed * sm;
      if (reverse && e.age < dt * 2 && e.kind !== "gold") e.y = this.h + 20;
      switch (e.kind) {
        case "gold":
          e.x += e.vx * speed * dt * 2;
          if (e.x < -60 || e.x > this.w + 60) e.dead = true;
          continue;
        case "zigzag":
          e.x += Math.sin(e.age * 3) * 70 * dt * (sm > 0 ? 1 : 0);
          break;
        case "kamikaze":
          if (e.phase === 0) {
            e.timer -= dt;
            if (e.timer <= 0) {
              e.phase = 1;
              e.timer = 0.8;
            }
          } else if (e.phase === 1) {
            e.timer -= dt;
            if (e.timer <= 0) {
              e.phase = 2;
              const d = Math.hypot(ship.x - e.x, ship.y - e.y) || 1;
              e.vx = ((ship.x - e.x) / d) * 260;
              e.vy = ((ship.y - e.y) / d) * 260;
            }
            continue;
          } else {
            e.x += e.vx * dt * (sm > 0 ? 1 : 0);
            e.y += e.vy * dt * (sm > 0 ? 1 : 0);
            this.checkReach(e);
            continue;
          }
          break;
        case "bomber":
          e.timer -= dt;
          if (e.timer <= 0 && sm > 0) {
            e.timer = rand(2, 3.5);
            this.spawnEnemy("bomblet", e.x, e.y + 20 * dir);
          }
          break;
        case "sniper": {
          const park = reverse ? this.h * 0.8 : this.h * 0.2;
          if ((!reverse && e.y >= park) || (reverse && e.y <= park)) {
            e.timer -= dt;
            if (e.timer <= 0 && sm > 0) {
              e.timer = 3.2;
              this.shots.push({
                x1: e.x,
                y1: e.y,
                x2: ship.x,
                y2: ship.y,
                life: 0.25,
                color: "#ff5a4f",
              });
              this.damagePlayer();
            }
            continue;
          }
          break;
        }
        case "scrambler":
          e.timer -= dt;
          if (e.timer <= 0 && e !== this.target && e.typed === 0) {
            e.timer = 1.6;
            e.word = this.wordOf(def.len[0], def.len[1]);
          }
          break;
        case "healer":
          e.timer -= dt;
          if (e.timer <= 0) {
            e.timer = 3;
            for (const o of this.enemies) {
              if (
                o !== e &&
                !o.dead &&
                o.typed > 0 &&
                Math.hypot(o.x - e.x, o.y - e.y) < 160
              ) {
                o.typed = Math.max(0, o.typed - 1);
                this.shots.push({
                  x1: e.x,
                  y1: e.y,
                  x2: o.x,
                  y2: o.y,
                  life: 0.3,
                  color: "#7fe0a8",
                });
              }
            }
          }
          break;
        default:
          break;
      }
      // drift toward the ship's column a little, fall down
      e.x +=
        Math.sign(ship.x - e.x) *
        Math.min(Math.abs(ship.x - e.x), 8) *
        dt *
        (sm > 0 ? 1 : 0);
      e.y += speed * dt * dir;
      this.checkReach(e);
    }
  }

  private checkReach(e: Enemy): void {
    const reached = this.mutator === "reverse" ? e.y <= 60 : e.y >= this.h - 60;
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
      return;
    }
    this.hearts--;
    this.shake = 22;
    this.flash = 0.6;
    this.flashColor = this.colors.error;
    if (this.combo >= 10) this.emit({ type: "comboLost", combo: this.combo });
    this.combo = 0;
    this.emit({ type: "hurt", hearts: this.hearts });
    if (this.hearts <= 0) {
      this.phase = "over";
      this.buffer = "";
      const ship = this.ship();
      for (let i = 0; i < 4; i++) {
        this.explode(
          ship.x + rand(-30, 30),
          ship.y + rand(-20, 10),
          40,
          pick([this.colors.error, "#ff9a2e", "#fff2c8"]),
        );
      }
      this.emit({ type: "gameOver" });
    }
  }

  private updateBoss(dt: number): void {
    if (!this.boss) return;
    const parts = this.enemies.filter((e) => e.bossPart && !e.dead);
    const t = this.time;
    // the boss body bobs and drifts; parts orbit it
    const sway =
      this.boss.id === "glitch" ? 0 : Math.sin(t * 0.6) * (this.w * 0.25);
    if (this.boss.id !== "glitch") this.bossX = this.w / 2 + sway;
    const reverse = this.mutator === "reverse";
    const by = reverse ? this.h - this.bossY : this.bossY;
    parts.forEach((p, i) => {
      const a = (i / Math.max(1, parts.length)) * Math.PI * 2 + t * 0.7;
      p.x = this.bossX + Math.cos(a) * 150;
      p.y = by + Math.sin(a) * 44 + 40;
    });

    if (parts.length === 0) {
      const name = this.boss.name;
      const points = 20000 * Math.ceil(this.wave / 5);
      this.addScore(points);
      this.coins += 60;
      for (let i = 0; i < 8; i++) {
        this.explode(
          this.bossX + rand(-90, 90),
          by + rand(-30, 40),
          50,
          pick([this.boss.color, "#fff2c8", "#ff9a2e"]),
        );
      }
      this.flash = 1;
      this.flashColor = "#ffffff";
      this.shake = 40;
      this.boss = null;
      this.emit({ type: "bossDown", name, points });
      return;
    }

    this.bossTimer -= dt;
    switch (this.boss.id) {
      case "mothership":
        if (this.bossTimer <= 0) {
          this.bossTimer = Math.max(1.2, 3 - this.wave * 0.05);
          const e = this.spawnEnemy(
            pick(["drone", "scout", "zigzag"] as EnemyKind[]),
            this.bossX + rand(-60, 60),
            by + 30,
          );
          e.y = by + 40 * (reverse ? -1 : 1);
          if (Math.random() < 0.25) {
            this.emit({ type: "bossLine", line: pick(this.boss.lines) });
          }
        }
        break;
      case "hydra":
        if (this.hydraClock > 0) {
          this.hydraClock -= dt;
          if (
            this.hydraClock <= 0 &&
            parts.length > 0 &&
            parts.length < this.bossMax
          ) {
            // a head regrows
            const e = this.spawnEnemy("drone", this.bossX, by);
            e.word = this.wordOf(this.boss.len[0], this.boss.len[1]);
            e.bossPart = true;
            e.color = this.boss.color;
            e.shape = "triangle";
            e.size = 20;
            e.pickup = undefined;
            this.emit({ type: "regrow" });
          }
        }
        if (this.bossTimer <= 0) {
          this.bossTimer = 4;
          this.spawnEnemy("scout", this.bossX, by + 40);
        }
        break;
      case "core":
        if (!this.beamWord && this.bossTimer <= 0) {
          this.bossTimer = 7;
          this.beamCharge = 3;
          const ship = this.ship();
          const e = this.spawnEnemy(
            "drone",
            ship.x,
            reverse ? ship.y + 70 : ship.y - 70,
          );
          e.word = pick(
            BLOCK_WORDS.filter(
              (w) =>
                !this.enemies.some((o) => !o.dead && o.word[o.typed] === w[0]),
            ).concat(["block"]),
          );
          e.color = "#5fd4ff";
          e.shape = "cross";
          e.pickup = undefined;
          e.size = 14;
          this.beamWord = e;
          this.emit({ type: "beamCharge" });
        } else if (this.beamWord) {
          this.beamCharge -= dt;
          if (this.beamCharge <= 0) {
            this.beamWord.dead = true;
            if (this.target === this.beamWord) this.target = null;
            this.beamWord = null;
            this.shots.push({
              x1: this.bossX,
              y1: by,
              x2: this.ship().x,
              y2: this.ship().y,
              life: 0.5,
              color: "#ff5a4f",
            });
            this.damagePlayer();
            this.emit({ type: "bossLine", line: pick(this.boss.lines) });
          }
        }
        break;
      case "glitch":
        if (this.bossTimer <= 0) {
          this.bossTimer = 2.6;
          this.bossX = rand(140, this.w - 140);
          for (const p of parts) {
            if (p !== this.target && p.typed === 0) {
              p.word = this.wordOf(this.boss.len[0], this.boss.len[1]);
            }
          }
          this.burst(this.bossX, by, 30, [this.boss.color, "#ffffff"], 300);
        }
        break;
    }
  }

  private updateHelpers(dt: number): void {
    const alive = this.enemies.filter((e) => !e.dead && e !== this.beamWord);
    if (this.up("turret") > 0) {
      this.turretTimer -= dt;
      if (this.turretTimer <= 0) {
        this.turretTimer = 4 / this.up("turret");
        const e = alive.sort((a, b) => this.danger(b) - this.danger(a))[0];
        if (e) this.hitEnemy(e, 1, false);
      }
    }
    if (this.up("wingman") > 0) {
      this.wingmanTimer -= dt;
      if (this.wingmanTimer <= 0) {
        this.wingmanTimer = 7 / this.up("wingman");
        const small = alive.filter(
          (e) => !e.bossPart && e.word.length - e.typed <= 4,
        );
        const e = small.sort((a, b) => this.danger(b) - this.danger(a))[0];
        if (e) {
          const ship = this.ship();
          this.shots.push({
            x1: ship.x + 40,
            y1: ship.y,
            x2: e.x,
            y2: e.y,
            life: 0.2,
            color: "#c6f25f",
          });
          this.killEnemy(e);
        }
      }
    }
  }

  private updateOverdrive(dt: number): void {
    if (this.overdriveLeft <= 0) return;
    this.overdriveLeft -= dt;
    // the beam sweeps across the screen and back
    const p = 1 - this.overdriveLeft / 2.6;
    this.overdriveX =
      (Math.sin(p * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) * this.w;
    this.shake = Math.max(this.shake, 8);
    for (const e of this.enemies) {
      if (e.dead || Math.abs(e.x - this.overdriveX) > 36) continue;
      if (e.bossPart) {
        if (Math.random() < dt * 6) this.hitEnemy(e, 1, false);
      } else {
        this.killEnemy(e);
      }
    }
    if (Math.random() < 0.6) {
      this.burst(
        this.overdriveX,
        rand(0, this.h),
        4,
        ["#ffffff", this.colors.main, "#5fd4ff"],
        200,
      );
    }
  }

  private clearWave(): void {
    const perfect = !this.hitThisWave;
    const bonus = 1000 * this.wave * (perfect ? 2 : 1);
    this.addScore(bonus);
    this.coins += 10 + this.wave * 2;
    this.boss = null;
    this.mutator = null;
    this.mutatorName = null;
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
    for (let i = 0; i < n && this.particles.length < 900; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random());
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: rand(0.3, 0.8),
        max: 0.8,
        size: rand(1.5, 3.5),
        color: pick(colors),
        square: Math.random() < 0.4,
      });
    }
  }

  private explode(x: number, y: number, size: number, color: string): void {
    this.burst(
      x,
      y,
      30 + size * 2,
      [color, "#ffffff", "#ff9a2e", "#fff2c8"],
      260 + size * 8,
    );
    this.shake = Math.max(this.shake, Math.min(18, size * 0.5));
  }

  private addFloater(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ x, y, text, color, life: 1 });
    if (this.floaters.length > 14) this.floaters.shift();
  }

  private updateFx(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy = p.vy * 0.96 + 120 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const s of this.shots) s.life -= dt;
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const f of this.floaters) {
      f.y -= 40 * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    this.shake *= Math.pow(0.004, dt);
    this.flash *= Math.pow(0.02, dt);
  }

  // ---- render

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate(
        rand(-this.shake, this.shake),
        rand(-this.shake, this.shake),
      );
    }

    // stars
    for (const s of this.stars) {
      ctx.globalAlpha = 0.25 + s.z * 0.5;
      ctx.fillStyle = this.colors.text;
      const len = this.feverLeft > 0 ? 6 * s.z : 1.5;
      ctx.fillRect(s.x * w, s.y * h, 1.4 * s.z, len);
    }
    ctx.globalAlpha = 1;

    // base line
    const ship = this.ship();
    const reverse = this.mutator === "reverse";
    ctx.strokeStyle = this.hearts <= 1 ? this.colors.error : this.colors.sub;
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(0, reverse ? 60 : h - 60);
    ctx.lineTo(w, reverse ? 60 : h - 60);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // boss body
    if (this.boss) this.drawBossBody(ctx);

    // overdrive beam
    if (this.overdriveLeft > 0) {
      const g = ctx.createLinearGradient(
        this.overdriveX - 40,
        0,
        this.overdriveX + 40,
        0,
      );
      g.addColorStop(0, "transparent");
      g.addColorStop(0.5, "#ffffff");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(this.overdriveX - 40, 0, 80, h);
      ctx.globalAlpha = 1;
    }

    // shots
    ctx.lineCap = "round";
    for (const s of this.shots) {
      ctx.globalAlpha = Math.min(1, s.life * 8);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // enemies
    for (const e of this.enemies) if (!e.dead) this.drawEnemy(ctx, e);

    // beam charge
    if (this.beamWord && this.boss) {
      const by = reverse ? h - this.bossY : this.bossY;
      ctx.strokeStyle = "#ff5a4f";
      ctx.globalAlpha = 0.3 + (1 - this.beamCharge / 3) * 0.6;
      ctx.lineWidth = 2 + (1 - this.beamCharge / 3) * 14;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(this.bossX, by);
      ctx.lineTo(ship.x, ship.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.square) {
        ctx.fillRect(p.x, p.y, p.size * 1.6, p.size * 1.6);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // ship
    if (this.phase !== "over") this.drawShip(ctx, ship.x, ship.y, reverse);

    // floaters
    ctx.textAlign = "center";
    ctx.font = `bold 16px ${this.font}`;
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // flash
    if (this.flash > 0.01) {
      ctx.globalAlpha = this.flash * 0.6;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    // freeze tint
    if (this.freezeLeft > 0) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#5fd4ff";
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    if (this.mutator === "blackout") {
      const g = ctx.createRadialGradient(
        ship.x,
        ship.y,
        60,
        ship.x,
        ship.y,
        h * 0.75,
      );
      g.addColorStop(0, "transparent");
      g.addColorStop(1, "rgba(0,0,0,0.92)");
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
    const c = fever ? pick(this.palette()) : this.colors.main;
    // thruster
    ctx.fillStyle = pick(["#ff9a2e", "#fff2c8", "#ff6a3d"]);
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 12 * d);
    ctx.lineTo(x + 7, y + 12 * d);
    ctx.lineTo(x, y + (22 + Math.random() * (fever ? 22 : 10)) * d);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x, y - 20 * d);
    ctx.lineTo(x + 18, y + 12 * d);
    ctx.lineTo(x, y + 5 * d);
    ctx.lineTo(x - 18, y + 12 * d);
    ctx.closePath();
    ctx.fill();
    if (this.shields > 0) {
      ctx.strokeStyle = "#7f9fff";
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 6) * 0.2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // wingman
    if (this.up("wingman") > 0) {
      ctx.fillStyle = "#c6f25f";
      const wx = x + 44 + Math.sin(this.time * 2) * 6;
      ctx.beginPath();
      ctx.moveTo(wx, y - 8 * d);
      ctx.lineTo(wx + 7, y + 6 * d);
      ctx.lineTo(wx - 7, y + 6 * d);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawBossBody(ctx: CanvasRenderingContext2D): void {
    if (!this.boss) return;
    const by = this.mutator === "reverse" ? this.h - this.bossY : this.bossY;
    const x = this.bossX;
    ctx.save();
    ctx.translate(x, by);
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = this.boss.color;
    ctx.globalAlpha = 0.9;
    const t = this.time;
    switch (this.boss.id) {
      case "mothership":
        ctx.beginPath();
        ctx.ellipse(0, 0, 90, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.colors.bg;
        for (let i = -3; i <= 3; i++) ctx.fillRect(i * 22 - 4, -4, 8, 8);
        break;
      case "hydra":
        ctx.beginPath();
        ctx.arc(0, 0, 40 + Math.sin(t * 3) * 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "core": {
        const charge = this.beamWord ? 1 - this.beamCharge / 3 : 0;
        ctx.rotate(t * (1 + charge * 6));
        ctx.fillRect(-34, -34, 68, 68);
        ctx.fillStyle = "#fff2c8";
        ctx.globalAlpha = 0.3 + charge * 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + charge * 14, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "glitch":
        for (let i = 0; i < 6; i++) {
          ctx.globalAlpha = 0.4;
          ctx.fillStyle = pick([this.boss.color, "#5fd4ff", "#ff5a4f"]);
          ctx.fillRect(rand(-50, 30), rand(-30, 20), rand(20, 60), rand(6, 18));
        }
        break;
    }
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const targeted = e === this.target;
    const s = e.size;
    ctx.save();
    ctx.translate(e.x, e.y);
    // kamikaze aiming line
    if (e.kind === "kamikaze" && e.phase === 1) {
      const ship = this.ship();
      ctx.strokeStyle = "#ff5a4f";
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ship.x - e.x, ship.y - e.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    ctx.rotate(e.kind === "zigzag" || e.shape === "star" ? e.age * 3 : 0);
    ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : e.color;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    this.shapePath(ctx, e.shape, s);
    ctx.fill();
    if (e.extraWords.length > 0) {
      ctx.strokeStyle = "#9fb8ff";
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, s + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (e.pickup) {
      const p = PICKUPS[e.pickup];
      ctx.fillStyle = p.color;
      ctx.font = `bold 12px ${this.font}`;
      ctx.textAlign = "center";
      ctx.beginPath();
      ctx.arc(e.x + s + 6, e.y - s, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.colors.bg;
      ctx.fillText(p.icon, e.x + s + 6, e.y - s + 4);
    }

    // the word
    if (!this.visible(e)) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = this.colors.sub;
      ctx.font = `14px ${this.font}`;
      ctx.textAlign = "center";
      ctx.fillText("? ? ?", e.x, e.y + s + 18);
      ctx.globalAlpha = 1;
      return;
    }
    const fade =
      e.kind === "phantom" || this.mutator === "phantom"
        ? 0.25 + Math.abs(Math.sin(e.age * 1.8)) * 0.75
        : 1;
    const size = this.mutator === "giants" ? 26 : 21;
    ctx.font = `${size}px ${this.font}`;
    ctx.textAlign = "left";
    const typed = e.word.slice(0, e.typed);
    const rest = e.word.slice(e.typed);
    const full = ctx.measureText(e.word).width;
    const x0 = e.x - full / 2;
    const y0 = e.y + s + size + 2;
    // pill behind the word
    ctx.globalAlpha = targeted ? 0.95 : 0.6 * fade;
    ctx.fillStyle = targeted ? this.colors.text : this.colors.bg;
    const padX = 6;
    ctx.beginPath();
    ctx.roundRect(x0 - padX, y0 - size, full + padX * 2, size + 8, 6);
    ctx.fill();
    ctx.globalAlpha = targeted ? 1 : fade;
    ctx.fillStyle = targeted ? this.colors.bg : this.colors.sub;
    ctx.globalAlpha = (targeted ? 1 : fade) * 0.45;
    ctx.fillText(typed, x0, y0);
    ctx.globalAlpha = targeted ? 1 : fade;
    ctx.fillStyle = targeted
      ? this.colors.bg
      : e === this.beamWord
        ? "#5fd4ff"
        : this.colors.text;
    ctx.fillText(rest, x0 + ctx.measureText(typed).width, y0);
    ctx.globalAlpha = 1;
    if (targeted) {
      ctx.strokeStyle = this.colors.main;
      ctx.lineWidth = 2;
      const r = s + 10 + Math.sin(this.time * 10) * 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + this.time * 2;
        ctx.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
        ctx.lineTo(e.x + Math.cos(a) * (r + 8), e.y + Math.sin(a) * (r + 8));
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
          if (i === 0) ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
          else ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        }
        ctx.closePath();
        return;
      case "star":
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const r = i % 2 === 0 ? s : s * 0.45;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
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
