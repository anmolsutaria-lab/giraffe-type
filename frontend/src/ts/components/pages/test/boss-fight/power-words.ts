import { getInputForWord } from "../../../../test/engine/events/data";
import { PowerKind } from "../../../../test/engine/funbox/boss-fight";
import { getActiveWordIndex } from "../../../../test/engine/state";
import * as TestWords from "../../../../test/engine/test-words";

/**
 * Golden power words: some upcoming words get marked (data-gt-power on the
 * word element, styled by static/funbox/boss_fight.css). Typing one with no
 * typos triggers its power.
 */

const WEIGHTS: [PowerKind, number][] = [
  ["bomb", 30],
  ["frenzy", 22],
  ["heal", 12],
  ["freeze", 16],
  ["gold", 10],
  ["chest", 9],
];

function pickKind(lowHp: boolean): PowerKind {
  const weights = WEIGHTS.map(
    ([kind, w]) => [kind, kind === "heal" && lowHp ? w * 1.5 : w] as const,
  );
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [kind, w] of weights) {
    roll -= w;
    if (roll <= 0) return kind;
  }
  return "bomb";
}

export type EarnedPower = { kind: PowerKind; rect: DOMRect | undefined };
export type PowerUpdate = {
  earned: EarnedPower[];
  /** every word finished since the last update: was it typed clean */
  completed: boolean[];
};

export class PowerWords {
  private marked = new Map<number, PowerKind>();
  private dirty = new Set<number>();
  private lastIndex = 0;
  private nextSpawnAt = 0;
  private root: () => HTMLElement | null;

  constructor(root: () => HTMLElement | null) {
    this.root = root;
  }

  reset(): void {
    this.unmarkAll();
    this.marked.clear();
    this.dirty.clear();
    this.lastIndex = 0;
    this.nextSpawnAt = 0;
  }

  /** a typo while on the current word disqualifies it */
  onTypo(): void {
    this.dirty.add(getActiveWordIndex());
  }

  /**
   * Call often (every tick). Returns the powers earned by words completed
   * since the last call, and keeps upcoming words marked.
   */
  update(lowHp: boolean): PowerUpdate {
    const active = getActiveWordIndex();
    const earned: EarnedPower[] = [];
    const completed: boolean[] = [];

    if (active < this.lastIndex) {
      // went back a word: nothing completed
      this.lastIndex = active;
    }
    for (let i = this.lastIndex; i < active; i++) {
      const word = TestWords.words.get(i);
      // the recorded input includes the space (or other char) that committed it
      const input = getInputForWord(i);
      const clean =
        !this.dirty.has(i) &&
        word !== undefined &&
        (input === word.textWithCommit || input === word.text);
      completed.push(clean);
      this.dirty.delete(i);
      const kind = this.marked.get(i);
      if (kind === undefined) continue;
      if (clean) {
        earned.push({ kind, rect: this.element(i)?.getBoundingClientRect() });
      }
      this.marked.delete(i);
      this.element(i)?.removeAttribute("data-gt-power");
    }
    this.lastIndex = active;

    // up to three power words on screen ahead of the player
    if (active >= this.nextSpawnAt && this.upcoming(active) < 3) {
      // never stack two power words next to each other
      const after = Math.max(-1, ...this.marked.keys()) + 3;
      const index = this.findSpawnIndex(
        Math.max(after, active + 2 + Math.floor(Math.random() * 4)),
      );
      if (index !== undefined) {
        this.marked.set(index, pickKind(lowHp));
        this.nextSpawnAt = active + 1 + Math.floor(Math.random() * 3);
      }
    }

    this.decorate(active);
    return { earned, completed };
  }

  private upcoming(active: number): number {
    let count = 0;
    for (const i of this.marked.keys()) if (i >= active) count++;
    return count;
  }

  private findSpawnIndex(from: number): number | undefined {
    for (let i = from; i < from + 6; i++) {
      const word = TestWords.words.get(i);
      if (word === undefined) return undefined;
      if (word.text.length >= 3 && word.text.length <= 9) return i;
    }
    return undefined;
  }

  private element(index: number): HTMLElement | null {
    return (
      this.root()?.querySelector<HTMLElement>(
        `[data-ui-element="word"][data-wordindex="${index}"]`,
      ) ?? null
    );
  }

  private decorate(active: number): void {
    for (const [index, kind] of this.marked) {
      if (index < active) continue;
      const el = this.element(index);
      if (el && el.dataset["gtPower"] !== kind) el.dataset["gtPower"] = kind;
    }
  }

  private unmarkAll(): void {
    this.root()
      ?.querySelectorAll("[data-gt-power]")
      .forEach((el) => el.removeAttribute("data-gt-power"));
  }
}
