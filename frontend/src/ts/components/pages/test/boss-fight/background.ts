/**
 * Speed lines behind the whole page (z-index -1): radial streaks that get
 * denser and faster with intensity, red in boss phase 2. Drawn at half
 * resolution and only animated while there is something to show.
 */

type Line = { angle: number; dist: number; speed: number; len: number };

const COUNTS = [0, 28, 64, 120];

export class BackgroundFx {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private lines: Line[] = [];
  private intensity = 0;
  private color = "#7fb069";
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
    // half resolution: it's soft background motion, it doesn't need more
    this.canvas.width = Math.ceil(window.innerWidth / 2);
    this.canvas.height = Math.ceil(window.innerHeight / 2);
  }

  set(intensity: number, color: string): void {
    this.intensity = this.disabled ? 0 : intensity;
    this.color = color;
    if (this.intensity > 0 && !this.running) {
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame(this.frame);
    }
  }

  stop(): void {
    this.intensity = 0;
  }

  private spawn(): Line {
    return {
      angle: Math.random() * Math.PI * 2,
      dist: 20 + Math.random() * 120,
      speed: 0.6 + Math.random() * 0.8,
      len: 10 + Math.random() * 30,
    };
  }

  private frame = (time: number): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const target = COUNTS[this.intensity] ?? 0;
    while (this.lines.length < target) this.lines.push(this.spawn());
    if (this.lines.length > target) this.lines.length = target;

    if (target === 0) {
      this.running = false;
      return;
    }

    const cx = w / 2;
    const cy = h * 0.42;
    const maxDist = Math.hypot(w, h) * 0.6;
    const speedScale = 140 + this.intensity * 160;
    ctx.strokeStyle = this.color;
    ctx.lineCap = "round";

    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i] as Line;
      l.dist += l.speed * speedScale * dt * (1 + l.dist / 200);
      if (l.dist > maxDist) {
        this.lines[i] = this.spawn();
        continue;
      }
      const len = l.len * (1 + l.dist / 120) * (0.6 + this.intensity * 0.3);
      const cos = Math.cos(l.angle);
      const sin = Math.sin(l.angle);
      ctx.globalAlpha = Math.min(0.35, (l.dist / maxDist) * 0.6);
      ctx.lineWidth = 1 + (l.dist / maxDist) * 2;
      ctx.beginPath();
      ctx.moveTo(cx + cos * l.dist, cy + sin * l.dist);
      ctx.lineTo(cx + cos * (l.dist + len), cy + sin * (l.dist + len));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(this.frame);
  };
}
