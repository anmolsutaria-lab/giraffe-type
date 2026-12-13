/**
 * Vibes: the boss fight's look rotates so the chaos never settles into one
 * pattern. Each vibe picks a palette, a background, how typed letters
 * animate and which particles hits throw.
 */

export type BackgroundMode =
  | "sunburst"
  | "lava"
  | "tunnel"
  | "kaleido"
  | "lightning"
  | "checker"
  | "skyline"
  | "vortex"
  | "stripes"
  | "hex"
  | "synth"
  | "warp"
  | "code"
  | "curtains"
  | "spotlights"
  | "equalizer";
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
  /** dark page background, so the whole screen changes color */
  tint: string;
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
    tint: "#1d1224",
    background: "skyline",
    letters: "cycle",
    particles: ["spark", "ring", "star"],
    shakes: ["jolt", "skew", "drift"],
  },
  {
    id: "inferno",
    name: "inferno",
    colors: ["#e0633f", "#e8a23d", "#f0d36a", "#c9443b"],
    tint: "#241310",
    background: "lava",
    letters: "flicker",
    particles: ["spark", "square"],
    shakes: ["jolt", "bounce"],
  },
  {
    id: "deep",
    name: "deep sea",
    colors: ["#4fa3c7", "#7fd1c7", "#2f6f9f", "#cdeef0"],
    tint: "#0f1c26",
    background: "vortex",
    letters: "wave",
    particles: ["ring", "square"],
    shakes: ["tilt", "bounce", "squash"],
  },
  {
    id: "toxic",
    name: "toxic",
    colors: ["#9bd34a", "#d6e85a", "#4fb36b", "#e8f5b0"],
    tint: "#152311",
    background: "hex",
    letters: "pulse",
    particles: ["square", "spark"],
    shakes: ["jolt", "zoom"],
  },
  {
    id: "royal",
    name: "royal",
    colors: ["#e3b84a", "#9b7fd1", "#f3e3b0", "#c08bd6"],
    tint: "#1f1726",
    background: "sunburst",
    letters: "shadow",
    particles: ["coin", "star"],
    shakes: ["zoom", "tilt", "spin"],
  },
  {
    id: "sunset",
    name: "sunset strip",
    colors: ["#e8875a", "#d9608a", "#f0c06a", "#8d6cc9"],
    tint: "#26151a",
    background: "synth",
    letters: "bounce",
    particles: ["square", "ring"],
    shakes: ["skew", "bounce"],
  },
  {
    id: "storm",
    name: "thunderstorm",
    colors: ["#b8c7e6", "#7f9fd6", "#e6e9f2", "#e0c44f"],
    tint: "#121726",
    background: "lightning",
    letters: "flicker",
    particles: ["spark", "ring"],
    shakes: ["jolt", "tilt"],
  },
  {
    id: "arcade",
    name: "arcade",
    colors: ["#e3507a", "#4fc1e0", "#f0d34f", "#9bd34a"],
    tint: "#1a1428",
    background: "checker",
    letters: "pulse",
    particles: ["square", "triangle"],
    shakes: ["jolt", "squash"],
  },
  {
    id: "galaxy",
    name: "galaxy brain",
    colors: ["#b48ee0", "#6f8fe0", "#e0b8f0", "#f0e3a0"],
    tint: "#140f26",
    background: "warp",
    letters: "tilt",
    particles: ["star", "ring"],
    shakes: ["spin", "zoom"],
  },
  {
    id: "candy",
    name: "candy crush",
    colors: ["#f08cb4", "#8cd4f0", "#f0d08c", "#b4f08c"],
    tint: "#261425",
    background: "stripes",
    letters: "bounce",
    particles: ["triangle", "square", "coin"],
    shakes: ["bounce", "squash"],
  },
  {
    id: "matrix",
    name: "the matrix",
    colors: ["#6fd36f", "#a8f0a8", "#3f9f5f", "#d8ffd8"],
    tint: "#0c1c0f",
    background: "code",
    letters: "flicker",
    particles: ["square", "spark"],
    shakes: ["drift", "jolt"],
  },
  {
    id: "aurora",
    name: "aurora",
    colors: ["#6fe0c0", "#8f9fe8", "#e08fd0", "#d0f0e8"],
    tint: "#0f1e1f",
    background: "curtains",
    letters: "shadow",
    particles: ["ring", "star"],
    shakes: ["tilt", "drift"],
  },
  {
    id: "rave",
    name: "rave",
    colors: ["#e04fd0", "#a8e04f", "#4fd8e0", "#f0e04f"],
    tint: "#1a0f22",
    background: "spotlights",
    letters: "cycle",
    particles: ["star", "triangle", "spark"],
    shakes: ["jolt", "zoom", "spin"],
  },
  {
    id: "bass",
    name: "bass drop",
    colors: ["#e8873d", "#4f8fe0", "#f2f2f2", "#e04f5f"],
    tint: "#10141f",
    background: "equalizer",
    letters: "pulse",
    particles: ["square", "ring"],
    shakes: ["squash", "zoom", "bounce"],
  },
  {
    id: "hyper",
    name: "hyperspace",
    colors: ["#4fd0f0", "#5f7fe8", "#b07ff0", "#e8f4ff"],
    tint: "#0e1324",
    background: "tunnel",
    letters: "tilt",
    particles: ["spark", "star"],
    shakes: ["zoom", "spin"],
  },
  {
    id: "kaleido",
    name: "kaleidoscope",
    colors: ["#e85a5a", "#f0c84f", "#4fc8b0", "#9f6fe0"],
    tint: "#1d1420",
    background: "kaleido",
    letters: "wave",
    particles: ["triangle", "star", "square"],
    shakes: ["spin", "tilt"],
  },
  {
    id: "lamp",
    name: "lava lamp",
    colors: ["#f08a3d", "#e04f9f", "#f0d04f", "#b05fe0"],
    tint: "#221810",
    background: "lava",
    letters: "wave",
    particles: ["ring", "coin"],
    shakes: ["drift", "squash"],
  },
  {
    id: "miami",
    name: "miami vice",
    colors: ["#4fe0c8", "#f07fb8", "#f0b07f", "#7fa8f0"],
    tint: "#11202a",
    background: "synth",
    letters: "shadow",
    particles: ["triangle", "ring"],
    shakes: ["skew", "drift"],
  },
  {
    id: "blood",
    name: "blood moon",
    colors: ["#d0404a", "#e8903d", "#f0dcc8", "#8a2f3f"],
    tint: "#230e11",
    background: "sunburst",
    letters: "flicker",
    particles: ["spark", "triangle"],
    shakes: ["jolt", "skew"],
  },
  {
    id: "ice",
    name: "ice age",
    colors: ["#9fd8f0", "#e8f6ff", "#b8a8f0", "#5fa0d0"],
    tint: "#111c26",
    background: "hex",
    letters: "tilt",
    particles: ["star", "ring"],
    shakes: ["tilt", "zoom"],
  },
  {
    id: "jungle",
    name: "jungle",
    colors: ["#5fc05f", "#e0a03d", "#3f9f8f", "#d0e05f"],
    tint: "#10200e",
    background: "kaleido",
    letters: "bounce",
    particles: ["triangle", "square"],
    shakes: ["bounce", "drift"],
  },
  {
    id: "vapor",
    name: "vaporwave",
    colors: ["#f08fc8", "#7fe0f0", "#b08ff0", "#f0c8a8"],
    tint: "#1c1226",
    background: "checker",
    letters: "shadow",
    particles: ["square", "star"],
    shakes: ["drift", "skew"],
  },
  {
    id: "gold",
    name: "gold rush",
    colors: ["#f0c44f", "#e8903d", "#fff2c8", "#c8963d"],
    tint: "#211b0e",
    background: "tunnel",
    letters: "pulse",
    particles: ["coin", "star"],
    shakes: ["zoom", "bounce"],
  },
  {
    id: "broadcast",
    name: "broadcast",
    colors: ["#e04f4f", "#e8e8e8", "#4f8fe0", "#f0d04f"],
    tint: "#161618",
    background: "stripes",
    letters: "cycle",
    particles: ["square", "spark"],
    shakes: ["jolt", "skew", "drift"],
  },
];

/** a different vibe with a different background than the current one */
export function nextVibe(current: Vibe | undefined): Vibe {
  const options = VIBES.filter(
    (v) => v.id !== current?.id && v.background !== current?.background,
  );
  return options[Math.floor(Math.random() * options.length)] as Vibe;
}
