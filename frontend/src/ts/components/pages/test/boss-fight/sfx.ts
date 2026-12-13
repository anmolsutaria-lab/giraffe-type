import { createSignal } from "solid-js";

/**
 * Boss fight sound effects, synthesized with WebAudio (no audio files).
 * The hit blip climbs a pentatonic scale with the combo.
 */

const MUTE_KEY = "giraffetype-sfx-muted";

function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

const [muted, setMutedSignal] = createSignal(loadMuted());
export { muted };

export function setMuted(value: boolean): void {
  setMutedSignal(value);
  try {
    window.localStorage.setItem(MUTE_KEY, String(value));
  } catch {
    // not persisted, fine
  }
}

let ctx: AudioContext | undefined;
let master: GainNode | undefined;
let muffler: BiquadFilterNode | undefined;
let noiseBuffer: AudioBuffer | undefined;

function audio(): { ctx: AudioContext; out: GainNode } | undefined {
  if (muted()) return undefined;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      // everything runs through a lowpass so explosions can muffle the world
      muffler = ctx.createBiquadFilter();
      muffler.type = "lowpass";
      muffler.frequency.value = 20000;
      master.connect(muffler).connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return master ? { ctx, out: master } : undefined;
  } catch {
    return undefined;
  }
}

function tone(
  freq: number,
  {
    dur = 0.08,
    type = "triangle",
    vol = 0.2,
    delay = 0,
    slideTo,
  }: {
    dur?: number;
    type?: OscillatorType;
    vol?: number;
    delay?: number;
    slideTo?: number;
  } = {},
): void {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  const gain = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise({
  dur = 0.2,
  vol = 0.3,
  freq = 800,
  delay = 0,
  filterType = "lowpass",
}: {
  dur?: number;
  vol?: number;
  freq?: number;
  delay?: number;
  filterType?: BiquadFilterType;
} = {}): void {
  const a = audio();
  if (!a) return;
  if (!noiseBuffer) {
    noiseBuffer = a.ctx.createBuffer(1, a.ctx.sampleRate, a.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = a.ctx.currentTime + delay;
  const src = a.ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = a.ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, t);
  const gain = a.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(a.out);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** shell shock: everything goes underwater, then slowly comes back */
export function muffle(seconds: number): void {
  const a = audio();
  if (!a || !muffler) return;
  const t = a.ctx.currentTime;
  muffler.frequency.cancelScheduledValues(t);
  muffler.frequency.setValueAtTime(320, t);
  muffler.frequency.exponentialRampToValueAtTime(20000, t + seconds);
}

const PENTATONIC = [0, 2, 4, 7, 9];

function ladder(step: number, base = 330): number {
  // climbs 3 octaves, then keeps cycling the top one
  const capped = step < 15 ? step : 10 + (step % 5);
  const octave = Math.floor(capped / 5);
  const semis = octave * 12 + (PENTATONIC[capped % 5] as number);
  return base * 2 ** (semis / 12);
}

export const sfx = {
  hit(combo: number): void {
    tone(ladder(combo), { dur: 0.06, vol: 0.08 });
  },
  crit(): void {
    tone(1046, { dur: 0.12, type: "square", vol: 0.08 });
    tone(1568, { dur: 0.16, type: "triangle", vol: 0.12, delay: 0.03 });
    noise({ dur: 0.08, vol: 0.15, freq: 4000 });
  },
  typo(): void {
    tone(140, { dur: 0.14, type: "sawtooth", vol: 0.1, slideTo: 70 });
  },
  charge(barrage: boolean): void {
    const f = barrage ? 880 : 660;
    tone(f, { dur: 0.07, type: "square", vol: 0.07 });
    tone(f, { dur: 0.07, type: "square", vol: 0.07, delay: 0.12 });
  },
  block(perfect: boolean): void {
    tone(330, { dur: 0.18, type: "square", vol: 0.1 });
    tone(495, { dur: 0.22, type: "triangle", vol: 0.12 });
    noise({ dur: 0.1, vol: 0.2, freq: 6000 });
    if (perfect) {
      [1319, 1568, 2093].forEach((f, i) => {
        tone(f, { dur: 0.12, vol: 0.1, delay: 0.06 + i * 0.05 });
      });
    }
  },
  attacked(): void {
    noise({ dur: 0.35, vol: 0.5, freq: 500 });
    tone(90, { dur: 0.35, type: "sine", vol: 0.5, slideTo: 40 });
  },
  kill(): void {
    noise({ dur: 0.5, vol: 0.4, freq: 900 });
    tone(70, { dur: 0.5, type: "sine", vol: 0.5, slideTo: 35 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      tone(f, { dur: 0.16, vol: 0.14, delay: 0.15 + i * 0.07 });
    });
  },
  combo(level: number): void {
    const base = 523 * 2 ** (Math.min(level, 6) / 12);
    tone(base, { dur: 0.12, vol: 0.12 });
    tone(base * 1.5, { dur: 0.2, vol: 0.14, delay: 0.08 });
  },
  fever(): void {
    tone(200, { dur: 0.5, type: "sawtooth", vol: 0.08, slideTo: 1400 });
    [784, 988, 1175, 1568].forEach((f, i) => {
      tone(f, { dur: 0.12, vol: 0.12, delay: 0.3 + i * 0.06 });
    });
  },
  power(kind: string): void {
    switch (kind) {
      case "bomb":
        noise({ dur: 0.6, vol: 0.6, freq: 700 });
        tone(60, { dur: 0.6, type: "sine", vol: 0.6, slideTo: 30 });
        break;
      case "heal":
        [523, 659, 784].forEach((f, i) => {
          tone(f, { dur: 0.2, type: "sine", vol: 0.14, delay: i * 0.07 });
        });
        break;
      case "freeze":
        tone(2400, { dur: 0.5, type: "sine", vol: 0.1, slideTo: 600 });
        tone(3200, { dur: 0.3, type: "sine", vol: 0.06, delay: 0.1 });
        break;
      case "frenzy":
        [440, 554, 659, 880, 1109, 1319].forEach((f, i) => {
          tone(f, { dur: 0.07, type: "square", vol: 0.06, delay: i * 0.035 });
        });
        break;
      case "gold":
        tone(988, { dur: 0.08, type: "square", vol: 0.08 });
        tone(1319, { dur: 0.3, type: "square", vol: 0.08, delay: 0.08 });
        break;
    }
  },
  relic(): void {
    [392, 523, 659, 784].forEach((f, i) => {
      tone(f, { dur: 0.3, vol: 0.09, delay: i * 0.03 });
    });
  },
  newBest(): void {
    [523, 523, 523, 698, 880, 1047].forEach((f, i) => {
      tone(f, { dur: 0.14, type: "square", vol: 0.07, delay: i * 0.09 });
    });
  },
  revive(): void {
    tone(220, { dur: 0.6, type: "sine", vol: 0.2, slideTo: 880 });
  },
  dead(): void {
    [392, 370, 349, 330].forEach((f, i) => {
      tone(f, { dur: 0.35, type: "sawtooth", vol: 0.08, delay: i * 0.25 });
    });
  },
  rage(): void {
    tone(110, { dur: 0.6, type: "sawtooth", vol: 0.12, slideTo: 55 });
    noise({ dur: 0.4, vol: 0.25, freq: 300 });
  },
  ultimate(): void {
    tone(120, { dur: 0.9, type: "sawtooth", vol: 0.18, slideTo: 2400 });
    tone(60, { dur: 1.1, type: "sine", vol: 0.6, slideTo: 25, delay: 0.6 });
    noise({ dur: 1.0, vol: 0.6, freq: 1200, delay: 0.6 });
    [523, 784, 1047, 1568, 2093].forEach((f, i) => {
      tone(f, { dur: 0.25, type: "square", vol: 0.06, delay: 0.7 + i * 0.06 });
    });
  },
  ready(): void {
    [659, 880, 1319].forEach((f, i) => {
      tone(f, { dur: 0.12, type: "square", vol: 0.07, delay: i * 0.08 });
    });
  },
  tick(): void {
    tone(1800, { dur: 0.02, type: "square", vol: 0.04 });
  },
  phase(): void {
    noise({ dur: 0.8, vol: 0.4, freq: 400 });
    tone(80, { dur: 0.9, type: "sawtooth", vol: 0.16, slideTo: 40 });
    tone(55, { dur: 0.9, type: "sawtooth", vol: 0.12, slideTo: 27 });
  },
  streak(n: number): void {
    const base = 440 * 2 ** (Math.min(n, 6) / 6);
    [1, 1.25, 1.5, 2].forEach((m, i) => {
      tone(base * m, { dur: 0.15, type: "square", vol: 0.07, delay: i * 0.07 });
    });
  },
  meteor(): void {
    noise({ dur: 0.12, vol: 0.12, freq: 600 });
  },
  shieldBreak(): void {
    noise({ dur: 0.3, vol: 0.3, freq: 8000 });
    tone(1760, { dur: 0.25, type: "triangle", vol: 0.1, slideTo: 440 });
  },
  chest(): void {
    noise({ dur: 0.15, vol: 0.2, freq: 2500, filterType: "bandpass" });
    [784, 988, 1175, 1568, 1976].forEach((f, i) => {
      tone(f, { dur: 0.1, type: "triangle", vol: 0.1, delay: 0.05 + i * 0.04 });
    });
  },
  bounty(): void {
    tone(587, { dur: 0.1, type: "square", vol: 0.07 });
    tone(880, { dur: 0.18, type: "square", vol: 0.07, delay: 0.1 });
  },
  bountyWin(): void {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => {
      tone(f, { dur: 0.12, type: "square", vol: 0.07, delay: i * 0.07 });
    });
  },
  bountyFail(): void {
    tone(330, { dur: 0.3, type: "triangle", vol: 0.1, slideTo: 165 });
  },
  wave(): void {
    [0, 0.18, 0.36].forEach((d) => {
      tone(180, { dur: 0.14, type: "sawtooth", vol: 0.09, delay: d });
    });
  },
  squish(): void {
    tone(620, { dur: 0.09, type: "sine", vol: 0.16, slideTo: 140 });
    noise({ dur: 0.06, vol: 0.12, freq: 1800 });
  },
  bite(): void {
    tone(160, { dur: 0.08, type: "square", vol: 0.06, slideTo: 110 });
  },
  boom(): void {
    noise({ dur: 1.1, vol: 0.9, freq: 900 });
    noise({ dur: 0.35, vol: 0.5, freq: 4000, filterType: "bandpass" });
    tone(110, { dur: 0.7, type: "sine", vol: 0.6, slideTo: 28 });
    tone(55, { dur: 0.9, type: "square", vol: 0.12, slideTo: 25 });
  },
  nuke(): void {
    noise({ dur: 2.6, vol: 1, freq: 600 });
    tone(80, { dur: 2.2, type: "sine", vol: 0.7, slideTo: 20 });
    tone(40, { dur: 2.4, type: "sawtooth", vol: 0.15, slideTo: 18 });
    noise({
      dur: 1.4,
      vol: 0.4,
      freq: 3000,
      delay: 0.3,
      filterType: "bandpass",
    });
  },
  ring(): void {
    tone(3700, { dur: 2.2, type: "sine", vol: 0.025 });
  },
  snip(): void {
    noise({ dur: 0.05, vol: 0.3, freq: 6000, filterType: "highpass" });
    tone(1600, { dur: 0.05, type: "square", vol: 0.06, delay: 0.04 });
    tone(2400, { dur: 0.12, type: "triangle", vol: 0.08, delay: 0.07 });
  },
  defuseChain(chain: number): void {
    const f = ladder(Math.min(chain, 14) + 4, 440);
    tone(f, { dur: 0.1, type: "square", vol: 0.06 });
    tone(f * 1.5, { dur: 0.14, type: "triangle", vol: 0.08, delay: 0.06 });
  },
  fuseTick(urgent: boolean): void {
    tone(urgent ? 1900 : 1300, { dur: 0.03, type: "square", vol: 0.05 });
  },
  armed(): void {
    tone(1200, { dur: 0.04, type: "square", vol: 0.04 });
    tone(900, { dur: 0.04, type: "square", vol: 0.04, delay: 0.05 });
  },
  siren(): void {
    tone(600, { dur: 0.45, type: "sawtooth", vol: 0.07, slideTo: 1200 });
    tone(1200, {
      dur: 0.45,
      type: "sawtooth",
      vol: 0.07,
      slideTo: 600,
      delay: 0.45,
    });
  },
  pickup(): void {
    [988, 1319, 1568, 2093].forEach((f, i) => {
      tone(f, { dur: 0.08, type: "square", vol: 0.06, delay: i * 0.05 });
    });
  },
  shieldBlock(): void {
    tone(880, { dur: 0.3, type: "triangle", vol: 0.15, slideTo: 1760 });
    noise({ dur: 0.25, vol: 0.2, freq: 5000, filterType: "highpass" });
  },
  heartbeat(): void {
    tone(70, { dur: 0.1, type: "sine", vol: 0.35 });
    tone(62, { dur: 0.12, type: "sine", vol: 0.28, delay: 0.16 });
  },
  zone(): void {
    [392, 523, 659, 784, 1047].forEach((f, i) => {
      tone(f, { dur: 0.16, type: "sawtooth", vol: 0.05, delay: i * 0.08 });
    });
  },
  alarm(): void {
    [0, 0.22].forEach((d) => {
      tone(880, { dur: 0.18, type: "sawtooth", vol: 0.07, delay: d });
      tone(660, { dur: 0.18, type: "sawtooth", vol: 0.07, delay: d + 0.11 });
    });
  },
};

// ---- procedural soundtrack: layers in with intensity (0-3)

const BPM = [112, 124, 136, 150];
// a minor-ish loop: A F C G, one root per bar
const ROOTS = [55, 43.65, 65.41, 49];
const ARP = [0, 3, 7, 10, 12, 10, 7, 3];

export type Beat = { intensity: number; downbeat: boolean };
const beatListeners = new Set<(beat: Beat) => void>();
const beatTimeouts = new Set<ReturnType<typeof setTimeout>>();

/** fires on every kick, timed to when it is actually heard */
export function onBeat(fn: (beat: Beat) => void): () => void {
  beatListeners.add(fn);
  return () => beatListeners.delete(fn);
}

function emitBeat(delaySeconds: number, beat: Beat): void {
  const t = setTimeout(() => {
    beatTimeouts.delete(t);
    for (const fn of beatListeners) fn(beat);
  }, delaySeconds * 1000);
  beatTimeouts.add(t);
}

let musicTimer: ReturnType<typeof setInterval> | undefined;
let nextNoteTime = 0;
let step = 0;
let intensity = 0;

export function setMusicIntensity(level: number): void {
  intensity = Math.max(0, Math.min(3, level));
}

function playStep(at: number, clockNow: number): void {
  // tone() and noise() are no-ops when muted, the beat events still fire
  const delay = Math.max(0, at - clockNow);
  const beat = step % 4 === 0;
  const bar = Math.floor(step / 16) % ROOTS.length;
  const root = ROOTS[bar] as number;

  // kick: a heartbeat at 0, four on the floor from 1 up
  if (beat && (intensity > 0 || step % 8 === 0)) {
    emitBeat(delay, { intensity, downbeat: step % 16 === 0 });
    tone(150, {
      dur: 0.14,
      type: "sine",
      vol: intensity >= 3 ? 0.45 : 0.3,
      delay,
      slideTo: 42,
    });
  }
  if (intensity >= 1) {
    // hats
    if (step % 2 === 1) {
      noise({
        dur: 0.03,
        vol: 0.05,
        freq: 7000,
        delay,
        filterType: "highpass",
      });
    }
    if (step % 4 === 2) {
      noise({
        dur: 0.06,
        vol: 0.08,
        freq: 6000,
        delay,
        filterType: "highpass",
      });
    }
  }
  if (intensity >= 2) {
    // snare on 2 and 4
    if (step % 16 === 4 || step % 16 === 12) {
      noise({
        dur: 0.14,
        vol: 0.18,
        freq: 2500,
        delay,
        filterType: "bandpass",
      });
      tone(190, { dur: 0.08, type: "triangle", vol: 0.1, delay });
    }
    // bass on the offbeat eighths
    if (step % 4 === 2 || step % 4 === 0) {
      tone(root * 2, { dur: 0.16, type: "sawtooth", vol: 0.05, delay });
      tone(root, { dur: 0.18, type: "triangle", vol: 0.14, delay });
    }
  }
  if (intensity >= 3) {
    const semis = ARP[step % ARP.length] as number;
    tone(root * 8 * 2 ** (semis / 12), {
      dur: 0.09,
      type: "square",
      vol: 0.035,
      delay,
    });
  }
}

let clockIsAudio = false;

function scheduleMusic(): void {
  const a = audio();
  // muted: keep time with the page clock so visuals still pulse to the beat
  const clockNow = a ? a.ctx.currentTime : performance.now() / 1000;
  if (clockIsAudio !== (a !== undefined)) {
    clockIsAudio = a !== undefined;
    nextNoteTime = 0;
  }
  const sixteenth = 60 / (BPM[intensity] as number) / 4;
  if (nextNoteTime < clockNow) nextNoteTime = clockNow + 0.05;
  while (nextNoteTime < clockNow + 0.12) {
    playStep(nextNoteTime, clockNow);
    nextNoteTime += sixteenth;
    step = (step + 1) % 64;
  }
}

export function startMusic(): void {
  if (musicTimer !== undefined) return;
  step = 0;
  nextNoteTime = 0;
  musicTimer = setInterval(scheduleMusic, 25);
}

export function stopMusic(): void {
  clearInterval(musicTimer);
  musicTimer = undefined;
  beatTimeouts.forEach((t) => clearTimeout(t));
  beatTimeouts.clear();
}
