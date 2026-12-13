/**
 * Tiny canvas particle system for the boss fight: sparks, confetti, coins.
 * Renders only while particles are alive.
 */

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: "spark" | "square" | "coin" | "ring" | "star" | "triangle";
  spin: number;
  angle: number;
  gravity: number;
};

export type BurstOptions = {
  count: number;
  colors: string[];
  speed?: number;
  size?: number;
  life?: number;
  gravity?: number;
  shape?: Particle["shape"];
  /** direction in radians, omitted = all directions */
  angle?: number;
  spread?: number;
};

const MAX_PARTICLES = 1000;
const DEFAULT_SPREAD = Math.PI / 2;

export class ParticleLayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private particles: Particle[] = [];
  private running = false;
  private last = 0;
  private disabled: boolean;
  /** 1 is normal, negative makes everything float up (low gravity) */
  gravityScale = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.disabled = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  burst(x: number, y: number, o: BurstOptions): void {
    if (this.disabled || !this.ctx) return;
    const speed = o.speed ?? 400;
    const spread = o.spread ?? DEFAULT_SPREAD;
    const baseLife = o.life ?? 0.8;
    const baseSize = o.size ?? 4;
    for (let i = 0; i < o.count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const angle =
        o.angle !== undefined
          ? o.angle + (Math.random() - 0.5) * spread
          : Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      const life = baseLife * (0.6 + Math.random() * 0.4);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life,
        maxLife: life,
        size: baseSize * (0.6 + Math.random() * 0.6),
        color: o.colors[Math.floor(Math.random() * o.colors.length)] ?? "#fff",
        shape: o.shape ?? "spark",
        spin: (Math.random() - 0.5) * 14,
        angle: Math.random() * Math.PI,
        gravity: o.gravity ?? 900,
      });
    }
    if (!this.running) {
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame(this.frame);
    }
  }

  clear(): void {
    this.particles = [];
  }

  private frame = (time: number): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * this.gravityScale * dt;
      p.vx *= 1 - 1.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      const alpha = Math.min(1, (p.life / p.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === "spark") {
        ctx.lineWidth = p.size * 0.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.shape === "star" || p.shape === "triangle") {
        const points = p.shape === "star" ? 5 : 3;
        const outer = p.size * 1.3;
        const inner = p.shape === "star" ? outer * 0.45 : outer;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        const steps = p.shape === "star" ? points * 2 : points;
        for (let i = 0; i < steps; i++) {
          const r = p.shape === "star" && i % 2 === 1 ? inner : outer;
          const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === "ring") {
        // expanding shockwave ring
        const grow = 1 + (1 - p.life / p.maxLife) * 7;
        ctx.lineWidth = Math.max(1, p.size * 0.4);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * grow, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === "coin") {
        ctx.beginPath();
        ctx.ellipse(
          p.x,
          p.y,
          p.size * Math.abs(Math.cos(p.angle)) + 0.5,
          p.size,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }
      alive.push(p);
    }
    ctx.globalAlpha = 1;
    this.particles = alive;

    if (alive.length > 0) {
      requestAnimationFrame(this.frame);
    } else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      this.running = false;
    }
  };
}
