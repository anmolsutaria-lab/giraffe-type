import { BackgroundMode } from "./vibes";

/**
 * Behind the whole page (z-index -1): one of several moving backgrounds
 * (rays, rain, embers, bubbles, rings) in the current vibe's colors, plus
 * full-screen color pulses on the beat and on big hits. Drawn at half
 * resolution and only animated while there is something to show. It sits
 * under the text, so it never hurts readability.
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

const COUNTS: Record<BackgroundMode, number> = {
  rays: 170,
  rain: 140,
  embers: 120,
  bubbles: 60,
  rings: 7,
  grid: 12,
  stars: 150,
  confetti: 90,
  code: 70,
  waves: 6,
};

const GLYPHS = "01アイウエオカキクケコ{}<>/=+*#";

export class BackgroundFx {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private items: Item[] = [];
  private mode: BackgroundMode = "rays";
  private colors: string[] = ["#7fb069"];
  private live = false;
  private speed = 1;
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

  /** an extra ring out of the center, for the beat in ring mode */
  ring(): void {
    if (this.mode !== "rings" || !this.live) return;
    this.items.push(this.spawn(true));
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

  private spawn(fresh = false): Item {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const color = Math.floor(Math.random() * this.colors.length);
    const phase = Math.random() * Math.PI * 2;
    switch (this.mode) {
      case "rain":
        return {
          x: Math.random() * (w + h * 0.4),
          y: fresh ? -20 : Math.random() * h,
          vx: -90,
          vy: 420 + Math.random() * 260,
          size: 8 + Math.random() * 18,
          life: 1,
          color,
          phase,
        };
      case "embers":
        return {
          x: Math.random() * w,
          y: fresh ? h + 10 : Math.random() * h,
          vx: 0,
          vy: -(40 + Math.random() * 90),
          size: 1 + Math.random() * 2.5,
          life: 1,
          color,
          phase,
        };
      case "bubbles":
        return {
          x: Math.random() * w,
          y: fresh ? h + 20 : Math.random() * h,
          vx: 0,
          vy: -(25 + Math.random() * 55),
          size: 3 + Math.random() * 12,
          life: 1,
          color,
          phase,
        };
      case "rings":
        return {
          x: w / 2,
          y: h * 0.42,
          vx: 0,
          vy: 0,
          size: fresh ? 5 : Math.random() * Math.hypot(w, h) * 0.6,
          life: 1,
          color,
          phase,
        };
      case "grid":
        // horizontal lines rolling toward you, depth 0 (horizon) to 1
        return {
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          size: 0,
          life: fresh ? 0 : Math.random(),
          color,
          phase,
        };
      case "stars": {
        const angle = Math.random() * Math.PI * 2;
        return {
          x: Math.cos(angle),
          y: Math.sin(angle),
          vx: 0.4 + Math.random() * 1.2,
          vy: 0,
          size: 0.6 + Math.random(),
          life: 4 + Math.random() * (fresh ? 20 : Math.hypot(w, h) * 0.5),
          color,
          phase,
        };
      }
      case "confetti":
        return {
          x: Math.random() * w,
          y: fresh ? -10 : Math.random() * h,
          vx: (Math.random() - 0.5) * 30,
          vy: 50 + Math.random() * 70,
          size: 3 + Math.random() * 4,
          life: 1,
          color,
          phase,
        };
      case "code":
        return {
          x: Math.floor(Math.random() * (w / 9)) * 9,
          y: fresh ? -10 : Math.random() * h,
          vx: 0,
          vy: 60 + Math.random() * 120,
          size: Math.floor(Math.random() * GLYPHS.length),
          life: 1,
          color,
          phase,
        };
      case "waves":
        return {
          x: 0,
          y: h * (0.15 + Math.random() * 0.75),
          vx: 0.6 + Math.random() * 1.4,
          vy: 0,
          size: 8 + Math.random() * 22,
          life: 1,
          color,
          phase,
        };
      case "rays":
      default: {
        const angle = Math.random() * Math.PI * 2;
        return {
          x: Math.cos(angle),
          y: Math.sin(angle),
          vx: 0.6 + Math.random() * 0.8,
          vy: 0,
          size: 10 + Math.random() * 30,
          // dist lives in life for rays
          life: 20 + Math.random() * 120,
          color,
          phase,
        };
      }
    }
  }

  private frame = (time: number): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.pulseAlpha > 0.005) {
      ctx.globalAlpha = this.pulseAlpha;
      ctx.fillStyle = this.pulseColor;
      ctx.fillRect(0, 0, w, h);
      this.pulseAlpha *= Math.pow(0.02, dt);
    } else {
      this.pulseAlpha = 0;
    }

    const target = this.live ? COUNTS[this.mode] : 0;
    while (this.items.length < target) this.items.push(this.spawn());
    if (this.items.length > target + 6) this.items.length = target;

    if (target === 0 && this.pulseAlpha === 0) {
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      this.items = [];
      this.running = false;
      return;
    }

    ctx.lineCap = "round";
    const sp = this.speed;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i] as Item;
      const color = this.colors[it.color % this.colors.length] ?? "#ffffff";
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      if (!this.drawItem(ctx, it, dt * sp, w, h)) {
        this.items[i] = this.spawn(true);
      }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(this.frame);
  };

  /** returns false when the item left the screen */
  private drawItem(
    ctx: CanvasRenderingContext2D,
    it: Item,
    dt: number,
    w: number,
    h: number,
  ): boolean {
    switch (this.mode) {
      case "rain": {
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        if (it.y > h + 30) return false;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(it.x, it.y);
        ctx.lineTo(it.x - it.vx * 0.04, it.y - it.size);
        ctx.stroke();
        return true;
      }
      case "embers": {
        it.phase += dt * 3;
        it.x += Math.sin(it.phase) * 20 * dt;
        it.y += it.vy * dt;
        if (it.y < -10) return false;
        ctx.globalAlpha = 0.35 + Math.sin(it.phase * 2) * 0.25;
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.size, 0, Math.PI * 2);
        ctx.fill();
        return true;
      }
      case "bubbles": {
        it.phase += dt * 2;
        it.x += Math.sin(it.phase) * 12 * dt;
        it.y += it.vy * dt;
        if (it.y < -30) return false;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.size, 0, Math.PI * 2);
        ctx.stroke();
        return true;
      }
      case "rings": {
        it.size += 140 * dt * (1 + it.size / 300);
        const max = Math.hypot(w, h) * 0.65;
        if (it.size > max) return false;
        ctx.globalAlpha = 0.35 * (1 - it.size / max);
        ctx.lineWidth = 2 + (it.size / max) * 4;
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.size, 0, Math.PI * 2);
        ctx.stroke();
        return true;
      }
      case "grid": {
        const horizon = h * 0.45;
        it.life += dt * 0.35;
        if (it.life > 1) return false;
        // ease so lines speed up as they get close
        const y = horizon + (h - horizon) * it.life * it.life;
        ctx.globalAlpha = 0.15 + it.life * 0.35;
        ctx.lineWidth = 1 + it.life * 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        // the first line also draws the converging verticals
        if (it === this.items[0]) {
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = 1;
          for (let i = -8; i <= 8; i++) {
            ctx.beginPath();
            ctx.moveTo(w / 2 + i * 6, horizon);
            ctx.lineTo(w / 2 + i * (w / 9), h);
            ctx.stroke();
          }
        }
        return true;
      }
      case "stars": {
        const cx = w / 2;
        const cy = h * 0.42;
        const maxDist = Math.hypot(w, h) * 0.6;
        it.life += it.vx * 220 * dt * (1 + it.life / 120);
        if (it.life > maxDist) return false;
        const r = it.size * (0.5 + (it.life / maxDist) * 2.5);
        ctx.globalAlpha = Math.min(0.8, (it.life / maxDist) * 1.4);
        ctx.beginPath();
        ctx.arc(cx + it.x * it.life, cy + it.y * it.life, r, 0, Math.PI * 2);
        ctx.fill();
        return true;
      }
      case "confetti": {
        it.phase += dt * 4;
        it.x += (it.vx + Math.sin(it.phase) * 25) * dt;
        it.y += it.vy * dt;
        if (it.y > h + 10) return false;
        ctx.globalAlpha = 0.45;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.phase);
        ctx.fillRect(-it.size / 2, -it.size / 4, it.size, it.size / 2);
        ctx.restore();
        return true;
      }
      case "code": {
        it.y += it.vy * dt;
        if (it.y > h + 10) return false;
        it.phase += dt;
        if (it.phase > 0.15) {
          it.phase = 0;
          it.size = Math.floor(Math.random() * GLYPHS.length);
        }
        ctx.globalAlpha = 0.4;
        ctx.font = "9px monospace";
        ctx.fillText(GLYPHS[it.size] ?? "0", it.x, it.y);
        return true;
      }
      case "waves": {
        it.phase += dt * it.vx;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y =
            it.y +
            Math.sin(x / 40 + it.phase) * it.size +
            Math.sin(x / 17 - it.phase * 1.7) * it.size * 0.3;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        return true;
      }
      case "rays":
      default: {
        const cx = w / 2;
        const cy = h * 0.42;
        const maxDist = Math.hypot(w, h) * 0.6;
        it.life += it.vx * 700 * dt * (1 + it.life / 200);
        if (it.life > maxDist) return false;
        const len = it.size * (1 + it.life / 120) * 1.6;
        ctx.globalAlpha = Math.min(0.5, (it.life / maxDist) * 0.95);
        ctx.lineWidth = 1 + (it.life / maxDist) * 5;
        ctx.beginPath();
        ctx.moveTo(cx + it.x * it.life, cy + it.y * it.life);
        ctx.lineTo(cx + it.x * (it.life + len), cy + it.y * (it.life + len));
        ctx.stroke();
        return true;
      }
    }
  }
}
