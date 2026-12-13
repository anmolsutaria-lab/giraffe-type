import { BackgroundMode } from "./vibes";

/**
 * Behind the whole page: one of several backgrounds in the current vibe's
 * colors, plus full-screen color pulses on the beat and on big hits. Every
 * mode is built differently (filled wedges, blobs, perspective floors,
 * silhouettes, light cones...) so switching vibes really changes the screen.
 * Drawn at half resolution and only animated while there is something to
 * show. It sits under the text and stays low alpha, so it never hurts
 * readability.
 */

type Item = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: number;
  phase: number;
};

type Building = { x: number; w: number; h: number; lit: number[] };

const GLYPHS = "01アイウエオカキクケコ{}<>/=+*#";
const TAU = Math.PI * 2;
const EQ_BARS = 36;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export class BackgroundFx {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private items: Item[] = [];
  private buildings: Building[][] = [];
  private bars: number[] = [];
  private mode: BackgroundMode = "sunburst";
  private colors: string[] = ["#7fb069"];
  private live = false;
  private speed = 1;
  private t = 0;
  private kick = 0;
  private flash = 0;
  private nextBolt = 0;
  private pulseColor = "#7fb069";
  private pulseAlpha = 0;
  private running = false;
  private last = 0;
  private disabled: boolean;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.disabled = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    this.resize();
  }

  resize(): void {
    this.canvas.width = Math.ceil(window.innerWidth / 2);
    this.canvas.height = Math.ceil(window.innerHeight / 2);
    this.buildings = [];
  }

  set(
    mode: BackgroundMode,
    colors: string[],
    live: boolean,
    speed: number,
  ): void {
    if (mode !== this.mode) {
      // new vibe: start the new background fresh
      this.mode = mode;
      this.items = [];
      this.buildings = [];
      this.bars = [];
    }
    this.colors = colors;
    this.speed = speed;
    this.live = live && !this.disabled;
    if (this.live) this.ensureRunning();
  }

  pulse(color: string, alpha: number): void {
    if (this.disabled) return;
    this.pulseColor = color;
    this.pulseAlpha = Math.max(this.pulseAlpha, alpha);
    this.ensureRunning();
  }

  /** on the music's beat: every mode reacts its own way */
  beat(downbeat: boolean): void {
    if (!this.live) return;
    this.kick = Math.max(this.kick, downbeat ? 1 : 0.55);
    if (this.mode === "lightning" && downbeat && Math.random() < 0.5) {
      this.nextBolt = 0;
    }
  }

  stop(): void {
    this.live = false;
  }

  private ensureRunning(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private color(i: number): string {
    return this.colors[Math.abs(i) % this.colors.length] ?? "#ffffff";
  }

  private frame = (time: number): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    if (!this.live && this.pulseAlpha <= 0.005) {
      this.items = [];
      this.running = false;
      return;
    }

    if (this.live) {
      const sdt = dt * this.speed;
      this.t += sdt;
      ctx.save();
      this.draw(ctx, sdt, w, h);
      ctx.restore();
      this.kick *= Math.pow(0.02, dt);
    }

    if (this.pulseAlpha > 0.005) {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = this.pulseAlpha;
      ctx.fillStyle = this.pulseColor;
      ctx.fillRect(0, 0, w, h);
      this.pulseAlpha *= Math.pow(0.02, dt);
    } else {
      this.pulseAlpha = 0;
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(this.frame);
  };

  private draw(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    switch (this.mode) {
      case "sunburst":
        this.sunburst(ctx, w, h);
        return;
      case "lava":
        this.lava(ctx, dt, w, h);
        return;
      case "tunnel":
        this.tunnel(ctx, dt, w, h);
        return;
      case "kaleido":
        this.kaleido(ctx, w, h);
        return;
      case "lightning":
        this.lightning(ctx, dt, w, h);
        return;
      case "checker":
        this.checker(ctx, w, h);
        return;
      case "skyline":
        this.skyline(ctx, w, h);
        return;
      case "vortex":
        this.vortex(ctx, dt, w, h);
        return;
      case "stripes":
        this.stripes(ctx, w, h);
        return;
      case "hex":
        this.hex(ctx, w, h);
        return;
      case "synth":
        this.synth(ctx, w, h);
        return;
      case "warp":
        this.warp(ctx, dt, w, h);
        return;
      case "code":
        this.code(ctx, dt, w, h);
        return;
      case "curtains":
        this.curtains(ctx, w, h);
        return;
      case "spotlights":
        this.spotlights(ctx, w, h);
        return;
      case "equalizer":
        this.equalizer(ctx, dt, w, h);
        return;
    }
  }

  /** rotating filled wedges out of a glowing center */
  private sunburst(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h * 0.42;
    const r = Math.hypot(w, h);
    const n = 18;
    const rot = this.t * 0.25 + this.kick * 0.08;
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU;
      ctx.globalAlpha = 0.09 + this.kick * 0.05;
      ctx.fillStyle = this.color(i % 2 === 0 ? 0 : 1);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a, a + (TAU / n) * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 0.6);
    g.addColorStop(0, this.color(2));
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.22 + this.kick * 0.15;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  /** big soft blobs drifting and merging, like a lava lamp */
  private lava(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    while (this.items.length < 7) {
      this.items.push({
        x: rand(0, w),
        y: rand(0, h),
        vx: rand(-30, 30),
        vy: rand(-40, 40),
        size: rand(h * 0.25, h * 0.55),
        life: 1,
        color: this.items.length,
        phase: rand(0, TAU),
      });
    }
    ctx.globalCompositeOperation = "lighter";
    for (const it of this.items) {
      it.phase += dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt + Math.sin(it.phase) * 12 * dt;
      if (it.x < -it.size * 0.3 || it.x > w + it.size * 0.3) it.vx *= -1;
      if (it.y < -it.size * 0.3 || it.y > h + it.size * 0.3) it.vy *= -1;
      const r =
        it.size * (1 + Math.sin(it.phase * 1.3) * 0.12 + this.kick * 0.1);
      const g = ctx.createRadialGradient(it.x, it.y, 0, it.x, it.y, r);
      g.addColorStop(0, this.color(it.color));
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(it.x, it.y, r, 0, TAU);
      ctx.fill();
    }
  }

  /** rotating squares rushing toward you */
  private tunnel(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    const n = 14;
    while (this.items.length < n) {
      this.items.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0,
        life: this.items.length / n,
        color: this.items.length,
        phase: 0,
      });
    }
    const cx = w / 2;
    const cy = h * 0.42;
    const max = Math.max(w, h) * 1.6;
    ctx.lineJoin = "round";
    for (const it of this.items) {
      it.life += dt * (0.22 + this.kick * 0.25);
      if (it.life > 1) {
        it.life -= 1;
        it.color += n;
      }
      const z = it.life * it.life;
      const s = z * max;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(it.life * 2.2 + this.t * 0.15);
      ctx.globalAlpha = Math.min(0.45, it.life * 0.6);
      ctx.strokeStyle = this.color(it.color);
      ctx.lineWidth = 1 + z * 22;
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
  }

  /** mirrored shapes in 12 slices, slowly turning */
  private kaleido(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h * 0.42;
    const reach = Math.hypot(w, h) * 0.6;
    const slices = 12;
    ctx.translate(cx, cy);
    ctx.rotate(this.t * 0.18);
    for (let k = 0; k < slices; k++) {
      ctx.save();
      ctx.rotate((k / slices) * TAU);
      if (k % 2 === 1) ctx.scale(1, -1);
      for (let j = 0; j < 5; j++) {
        const d = ((this.t * 0.12 + j / 5) % 1) * reach;
        const size = 10 + d * 0.22;
        ctx.globalAlpha = 0.16 * (1 - d / reach) + 0.04;
        ctx.fillStyle = this.color(j);
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + size, size * 0.35);
        ctx.lineTo(d + size * 0.4, size * 0.9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /** dark sky, jagged bolts and sheet flashes */
  private lightning(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    this.nextBolt -= dt;
    if (this.nextBolt <= 0) {
      this.nextBolt = rand(0.5, 1.6);
      this.flash = 0.22;
      this.items.push({
        x: rand(w * 0.05, w * 0.95),
        y: 0,
        vx: 0,
        vy: 0,
        size: Math.floor(rand(0, 1e9)),
        life: 0.35,
        color: Math.floor(rand(0, 4)),
        phase: 0,
      });
    }
    // sheet flash
    if (this.flash > 0.005) {
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = this.color(2);
      ctx.fillRect(0, 0, w, h);
      this.flash *= Math.pow(0.001, dt);
    }
    // rain streaks
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = this.color(0);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const x = ((i * 97.3 + this.t * 260) % (w + 40)) - 20;
      const y = (i * 53.7 + this.t * 700) % h;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 18);
    }
    ctx.stroke();
    this.items = this.items.filter((b) => (b.life -= dt) > 0);
    for (const b of this.items) {
      // same seed every frame: the bolt keeps its shape while it fades
      let seed = b.size;
      const rnd = (): number => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      ctx.globalAlpha = Math.min(1, b.life * 3);
      ctx.strokeStyle = this.color(b.color);
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "miter";
      let x = b.x;
      let y = 0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      while (y < h) {
        x += (rnd() - 0.5) * 40;
        y += 10 + rnd() * 25;
        ctx.lineTo(x, y);
        if (rnd() < 0.12) {
          // a branch
          ctx.lineTo(x + (rnd() - 0.5) * 80, y + 30 + rnd() * 40);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
  }

  /** a checkerboard floor scrolling toward you */
  private checker(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const horizon = h * 0.48;
    const rows = 16;
    const cols = 14;
    const scroll = (this.t * 1.2) % 2;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "transparent");
    sky.addColorStop(1, this.color(2));
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);
    const yAt = (r: number): number => {
      const p = Math.max(0, r / rows);
      return horizon + (h - horizon) * p * p;
    };
    const xAt = (c: number, y: number): number => {
      const p = (y - horizon) / (h - horizon);
      return w / 2 + (c - cols / 2) * (w / cols) * (0.08 + p * 2.2);
    };
    for (let r = -2; r < rows; r++) {
      const y0 = yAt(r + scroll);
      const y1 = yAt(r + 1 + scroll);
      if (y1 <= horizon) continue;
      for (let c = -6; c < cols + 6; c++) {
        if ((r + c) % 2 !== 0) continue;
        ctx.globalAlpha = 0.07 + ((y0 - horizon) / (h - horizon)) * 0.2;
        ctx.fillStyle = this.color(c % 2 === 0 ? 0 : 1);
        ctx.beginPath();
        ctx.moveTo(xAt(c, y0), y0);
        ctx.lineTo(xAt(c + 1, y0), y0);
        ctx.lineTo(xAt(c + 1, y1), y1);
        ctx.lineTo(xAt(c, y1), y1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /** a city skyline in three parallax layers, windows flickering */
  private skyline(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.buildings.length === 0) {
      for (let layer = 0; layer < 3; layer++) {
        const row: Building[] = [];
        let x = 0;
        while (x < w * 2) {
          const bw = rand(18, 46) * (1 + layer * 0.4);
          row.push({
            x,
            w: bw,
            h: rand(0.12, 0.42) * h * (1 + layer * 0.35),
            lit: Array.from({ length: 24 }, () => Math.random()),
          });
          x += bw + rand(2, 8);
        }
        this.buildings.push(row);
      }
    }
    // moon
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = this.color(3);
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.22, h * 0.09, 0, TAU);
    ctx.fill();
    this.buildings.forEach((row, layer) => {
      const total = (row.at(-1)?.x ?? 0) + (row.at(-1)?.w ?? 0) + 8;
      const offset = (this.t * (14 + layer * 22)) % total;
      for (const b of row) {
        let x = b.x - offset;
        if (x + b.w < 0) x += total;
        if (x > w) continue;
        const top = h - b.h;
        ctx.globalAlpha = 0.1 + layer * 0.07;
        ctx.fillStyle = this.color(layer);
        ctx.fillRect(x, top, b.w, b.h);
        // windows
        ctx.fillStyle = this.color(layer + 1);
        let k = 0;
        for (let wy = top + 6; wy < h - 6; wy += 9) {
          for (let wx = x + 4; wx < x + b.w - 5; wx += 8) {
            const lit = b.lit[k++ % b.lit.length] ?? 0;
            if (lit > 0.55 + Math.sin(this.t * 2 + lit * 40) * 0.25) {
              ctx.globalAlpha = 0.35 + layer * 0.12;
              ctx.fillRect(wx, wy, 3, 4);
            }
          }
        }
      }
    });
  }

  /** a whirlpool: thick spiral arms with debris getting sucked in */
  private vortex(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    const cx = w / 2;
    const cy = h * 0.42;
    const max = Math.hypot(w, h) * 0.6;
    const arms = 5;
    ctx.lineCap = "round";
    for (let a = 0; a < arms; a++) {
      ctx.strokeStyle = this.color(a);
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let r = 8; r < max; r += 10) {
        const ang = (a / arms) * TAU + this.t * 0.9 + r / 70;
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r * 0.75;
        if (r === 8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    while (this.items.length < 120) {
      this.items.push({
        x: rand(0, TAU),
        y: rand(30, max),
        vx: 0,
        vy: 0,
        size: rand(1, 3),
        life: 1,
        color: Math.floor(rand(0, 4)),
        phase: 0,
      });
    }
    for (const it of this.items) {
      it.y -= dt * (40 + 4000 / (it.y + 20));
      it.x += dt * (0.6 + 160 / (it.y + 20));
      if (it.y < 6) {
        it.y = max;
        it.x = rand(0, TAU);
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = this.color(it.color);
      ctx.fillRect(
        cx + Math.cos(it.x) * it.y,
        cy + Math.sin(it.x) * it.y * 0.75,
        it.size + it.y / 120,
        it.size + it.y / 120,
      );
    }
  }

  /** fat diagonal barber stripes, two speeds crossing */
  private stripes(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const diag = Math.hypot(w, h);
    for (const [angle, band, speed, alpha] of [
      [-0.5, 46, 70, 0.11],
      [0.9, 26, -40, 0.07],
    ] as const) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angle);
      const offset = (this.t * speed) % (band * 2);
      let i = 0;
      for (let x = -diag - band * 2 + offset; x < diag; x += band) {
        ctx.globalAlpha = i % 2 === 0 ? alpha + this.kick * 0.04 : 0;
        ctx.fillStyle = this.color(Math.floor(i / 2));
        ctx.fillRect(x, -diag, band, diag * 2);
        i++;
      }
      ctx.restore();
    }
  }

  /** a hex grid with ripples rolling out of the center */
  private hex(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const size = 16;
    const hw = Math.sqrt(3) * size;
    const vh = size * 1.5;
    const cx = w / 2;
    const cy = h * 0.42;
    for (let row = 0; row * vh < h + size; row++) {
      for (let col = 0; col * hw < w + hw; col++) {
        const x = col * hw + (row % 2 ? hw / 2 : 0);
        const y = row * vh;
        const d = Math.hypot(x - cx, y - cy);
        const wave = Math.sin(d / 26 - this.t * 3.2);
        if (wave < 0.2) continue;
        ctx.globalAlpha = (wave - 0.2) * 0.3 + this.kick * 0.06;
        ctx.fillStyle = this.color(Math.floor(d / 70));
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + Math.PI / 6;
          const px = x + Math.cos(a) * (size - 2);
          const py = y + Math.sin(a) * (size - 2);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /** retro sun with stripes, mountains and a neon grid floor */
  private synth(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const horizon = h * 0.55;
    const sunR = h * 0.24;
    const sx = w / 2;
    const sy = horizon - sunR * 0.35;
    const g = ctx.createLinearGradient(0, sy - sunR, 0, sy + sunR);
    g.addColorStop(0, this.color(2));
    g.addColorStop(1, this.color(1));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, horizon);
    ctx.clip();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, sunR * (1 + this.kick * 0.04), 0, TAU);
    ctx.fill();
    // stripes cut through the lower half of the sun
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      const y = sy + i * sunR * 0.17 + ((this.t * 8) % (sunR * 0.17));
      ctx.fillRect(sx - sunR, y, sunR * 2, 2 + i * 1.4);
    }
    ctx.restore();
    // mountains
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = this.color(3);
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= w; x += w / 12) {
      const peak = Math.abs(Math.sin(x * 0.013 + 1.7)) * 0.6 + 0.2;
      ctx.lineTo(x, horizon - peak * h * 0.16);
    }
    ctx.lineTo(w, horizon);
    ctx.closePath();
    ctx.fill();
    // grid floor
    ctx.strokeStyle = this.color(0);
    ctx.lineWidth = 1.2;
    const scroll = (this.t * 0.6) % 1;
    for (let i = 0; i < 14; i++) {
      const p = (i + scroll) / 14;
      const y = horizon + (h - horizon) * p * p;
      ctx.globalAlpha = 0.1 + p * 0.35;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25;
    for (let i = -12; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 8, horizon);
      ctx.lineTo(w / 2 + i * (w / 10), h);
      ctx.stroke();
    }
  }

  /** hyperspace: stars streaking past */
  private warp(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    const cx = w / 2;
    const cy = h * 0.42;
    const max = Math.hypot(w, h) * 0.6;
    while (this.items.length < 160) {
      const a = rand(0, TAU);
      this.items.push({
        x: Math.cos(a),
        y: Math.sin(a),
        vx: rand(0.5, 1.5),
        vy: 0,
        size: rand(0.6, 1.6),
        life: rand(4, max),
        color: Math.floor(rand(0, 4)),
        phase: 0,
      });
    }
    ctx.lineCap = "round";
    for (const it of this.items) {
      const before = it.life;
      it.life += it.vx * 260 * dt * (1 + it.life / 90) * (1 + this.kick);
      if (it.life > max) {
        it.life = rand(4, 30);
        continue;
      }
      const p = it.life / max;
      ctx.globalAlpha = Math.min(0.85, p * 1.6);
      ctx.strokeStyle = this.color(it.color);
      ctx.lineWidth = it.size * (0.5 + p * 3);
      ctx.beginPath();
      ctx.moveTo(cx + it.x * before, cy + it.y * before);
      ctx.lineTo(cx + it.x * it.life, cy + it.y * it.life);
      ctx.stroke();
    }
  }

  /** falling glyph columns */
  private code(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    while (this.items.length < 70) {
      this.items.push({
        x: Math.floor(rand(0, w / 9)) * 9,
        y: rand(-h, h),
        vx: 0,
        vy: rand(60, 180),
        size: Math.floor(rand(0, GLYPHS.length)),
        life: 1,
        color: Math.floor(rand(0, 4)),
        phase: 0,
      });
    }
    ctx.font = "9px monospace";
    for (const it of this.items) {
      it.y += it.vy * dt;
      if (it.y > h + 90) {
        it.y = -10;
        it.x = Math.floor(rand(0, w / 9)) * 9;
      }
      it.phase += dt;
      if (it.phase > 0.12) {
        it.phase = 0;
        it.size = Math.floor(rand(0, GLYPHS.length));
      }
      ctx.fillStyle = this.color(it.color);
      // a fading tail above the head glyph
      for (let k = 0; k < 8; k++) {
        ctx.globalAlpha = k === 0 ? 0.7 : 0.35 - k * 0.04;
        ctx.fillText(
          GLYPHS[(it.size + k * 7) % GLYPHS.length] ?? "0",
          it.x,
          it.y - k * 10,
        );
      }
    }
  }

  /** aurora: tall glowing curtains swaying */
  private curtains(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.globalCompositeOperation = "lighter";
    for (let c = 0; c < 4; c++) {
      const base = h * (0.18 + c * 0.1);
      const g = ctx.createLinearGradient(0, base - h * 0.15, 0, base + h * 0.4);
      g.addColorStop(0, "transparent");
      g.addColorStop(0.3, this.color(c));
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.2 + this.kick * 0.06;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) {
        const y =
          base +
          Math.sin(x / 70 + this.t * (0.7 + c * 0.2) + c) * h * 0.06 +
          Math.sin(x / 23 - this.t * 1.3) * h * 0.02;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** concert: light cones sweeping from the floor */
  private spotlights(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ): void {
    ctx.globalCompositeOperation = "lighter";
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = (w / (n + 1)) * (i + 1);
      const swing = Math.sin(this.t * (0.9 + i * 0.17) + i * 1.9) * 0.7;
      const angle = -Math.PI / 2 + swing;
      const len = h * 1.3;
      const spread = 0.13;
      const tx1 = x + Math.cos(angle - spread) * len;
      const ty1 = h + Math.sin(angle - spread) * len;
      const tx2 = x + Math.cos(angle + spread) * len;
      const ty2 = h + Math.sin(angle + spread) * len;
      const g = ctx.createLinearGradient(
        x,
        h,
        (tx1 + tx2) / 2,
        (ty1 + ty2) / 2,
      );
      g.addColorStop(0, this.color(i));
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.3 + this.kick * 0.12;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(tx1, ty1);
      ctx.lineTo(tx2, ty2);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** a giant audio visualizer bouncing to the beat */
  private equalizer(
    ctx: CanvasRenderingContext2D,
    dt: number,
    w: number,
    h: number,
  ): void {
    if (this.bars.length !== EQ_BARS) {
      this.bars = Array.from({ length: EQ_BARS }, () => rand(0.1, 0.4));
    }
    const bw = w / EQ_BARS;
    for (let i = 0; i < EQ_BARS; i++) {
      const target =
        0.12 +
        Math.abs(Math.sin(this.t * 3 + i * 0.7)) * 0.25 +
        Math.abs(Math.sin(this.t * 7.3 + i * 1.9)) * 0.12 +
        this.kick * (0.35 - Math.abs(i - EQ_BARS / 2) / EQ_BARS / 2);
      const cur = this.bars[i] ?? 0;
      const next = cur + (target - cur) * Math.min(1, dt * 14);
      this.bars[i] = next;
      const bh = next * h;
      const color = this.color(Math.floor((i / EQ_BARS) * 4));
      ctx.fillStyle = color;
      // stacked segments, bottom up
      const seg = 7;
      for (let y = 0; y < bh; y += seg) {
        ctx.globalAlpha = 0.08 + (y / h) * 0.35;
        ctx.fillRect(i * bw + 2, h - y - seg + 1, bw - 4, seg - 2);
      }
      // mirrored, faint, from the top
      ctx.globalAlpha = 0.06;
      ctx.fillRect(i * bw + 2, 0, bw - 4, bh * 0.5);
    }
  }
}
