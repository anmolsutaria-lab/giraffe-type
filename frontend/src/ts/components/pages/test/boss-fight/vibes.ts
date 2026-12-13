/**
 * Vibes: the boss fight's look rotates so the chaos never settles into one
 * pattern. Each vibe picks a palette, a background, how typed letters
 * animate and which particles hits throw.
 */

export type BackgroundMode =
  | "rays"
  | "rain"
  | "embers"
  | "bubbles"
  | "rings"
  | "grid"
  | "stars"
  | "confetti"
  | "code"
  | "waves";
export type LetterStyle =
  | "cycle"
  | "flicker"
  | "wave"
  | "pulse"
  | "shadow"
  | "bounce"
  | "tilt";
export type ParticleShape =
  | "spark"
  | "square"
  | "coin"
  | "ring"
  | "star"
  | "triangle";
export type ShakeStyle =
  | "jolt"
  | "tilt"
  | "zoom"
  | "skew"
  | "bounce"
  | "spin"
  | "squash"
  | "drift";

export type Vibe = {
  id: string;
  name: string;
  /** four colors that sit well together */
  colors: [string, string, string, string];
  background: BackgroundMode;
  letters: LetterStyle;
  particles: ParticleShape[];
  shakes: ShakeStyle[];
};

export const VIBES: Vibe[] = [
  {
    id: "neon",
    name: "neon tokyo",
    colors: ["#e36ba0", "#62c3d9", "#a98ee0", "#f0d1e4"],
    background: "rays",
    letters: "cycle",
    particles: ["spark", "ring", "star"],
    shakes: ["jolt", "skew", "drift"],
  },
  {
    id: "inferno",
    name: "inferno",
    colors: ["#e0633f", "#e8a23d", "#f0d36a", "#c9443b"],
    background: "embers",
    letters: "flicker",
    particles: ["spark", "square"],
    shakes: ["jolt", "bounce"],
  },
  {
    id: "deep",
    name: "deep sea",
    colors: ["#4fa3c7", "#7fd1c7", "#2f6f9f", "#cdeef0"],
    background: "bubbles",
    letters: "wave",
    particles: ["ring", "square"],
    shakes: ["tilt", "bounce", "squash"],
  },
  {
    id: "toxic",
    name: "toxic",
    colors: ["#9bd34a", "#d6e85a", "#4fb36b", "#e8f5b0"],
    background: "rain",
    letters: "pulse",
    particles: ["square", "spark"],
    shakes: ["jolt", "zoom"],
  },
  {
    id: "royal",
    name: "royal",
    colors: ["#e3b84a", "#9b7fd1", "#f3e3b0", "#c08bd6"],
    background: "rings",
    letters: "shadow",
    particles: ["coin", "star"],
    shakes: ["zoom", "tilt", "spin"],
  },
  {
    id: "sunset",
    name: "sunset strip",
    colors: ["#e8875a", "#d9608a", "#f0c06a", "#8d6cc9"],
    background: "waves",
    letters: "bounce",
    particles: ["square", "ring"],
    shakes: ["skew", "bounce"],
  },
  {
    id: "storm",
    name: "thunderstorm",
    colors: ["#b8c7e6", "#7f9fd6", "#e6e9f2", "#e0c44f"],
    background: "rain",
    letters: "flicker",
    particles: ["spark", "ring"],
    shakes: ["jolt", "tilt"],
  },
  {
    id: "arcade",
    name: "arcade",
    colors: ["#e3507a", "#4fc1e0", "#f0d34f", "#9bd34a"],
    background: "grid",
    letters: "pulse",
    particles: ["square", "triangle"],
    shakes: ["jolt", "squash"],
  },
  {
    id: "galaxy",
    name: "galaxy brain",
    colors: ["#b48ee0", "#6f8fe0", "#e0b8f0", "#f0e3a0"],
    background: "stars",
    letters: "tilt",
    particles: ["star", "ring"],
    shakes: ["spin", "zoom"],
  },
  {
    id: "candy",
    name: "candy crush",
    colors: ["#f08cb4", "#8cd4f0", "#f0d08c", "#b4f08c"],
    background: "confetti",
    letters: "bounce",
    particles: ["triangle", "square", "coin"],
    shakes: ["bounce", "squash"],
  },
  {
    id: "matrix",
    name: "the matrix",
    colors: ["#6fd36f", "#a8f0a8", "#3f9f5f", "#d8ffd8"],
    background: "code",
    letters: "flicker",
    particles: ["square", "spark"],
    shakes: ["drift", "jolt"],
  },
  {
    id: "aurora",
    name: "aurora",
    colors: ["#6fe0c0", "#8f9fe8", "#e08fd0", "#d0f0e8"],
    background: "waves",
    letters: "shadow",
    particles: ["ring", "star"],
    shakes: ["tilt", "drift"],
  },
];

export function nextVibe(current: Vibe | undefined): Vibe {
  const options = VIBES.filter((v) => v.id !== current?.id);
  return options[Math.floor(Math.random() * options.length)] as Vibe;
}
