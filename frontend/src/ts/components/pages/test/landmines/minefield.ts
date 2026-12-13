import { getInputForWord } from "../../../../test/engine/events/data";
import {
  isMine,
  landmines,
  Mark,
  MINES,
  PICKUPS,
  resolveMystery,
  rollMark,
  rollPickup,
} from "../../../../test/engine/funbox/landmines";
import { getActiveWordIndex } from "../../../../test/engine/state";
import * as TestWords from "../../../../test/engine/test-words";

/**
 * Marks upcoming words as mines and pickups (data-gt-mine on the word
 * element, styled by static/funbox/landmines.css), hides them the way the
 * current zone says, and reports finished words.
 */

const LOOKAHEAD = 9;

export type FinishedWord = {
  index: number;
  mark: Mark | undefined;
  clean: boolean;
  rect: DOMRect | undefined;
};

export type RadarCell = {
  index: number;
  mark: Mark | undefined;
  /** fog of war: you can't see this far */
  fog: boolean;
  blown: boolean;
  number: number | undefined;
  active: boolean;
};

export class Minefield {
  private marks = new Map<number, Mark>();
  /** swamp mines: no mark on screen at all */
  private buried = new Set<number>();
  private rolled = new Set<number>();
  private blown = new Set<number>();
  private dirty = new Set<number>();
  private lastIndex = 0;
  private root: () => HTMLElement | null;
  private revealedMystery = new Set<number>();

  constructor(root: () => HTMLElement | null) {
    this.root = root;
  }

  reset(): void {
    this.unmarkAll();
    this.marks.clear();
    this.buried.clear();
    this.rolled.clear();
    this.blown.clear();
    this.dirty.clear();
    this.revealedMystery.clear();
    this.lastIndex = 0;
  }

  markAt(index: number): Mark | undefined {
    return this.marks.get(index);
  }

  wordText(index: number): string {
    return TestWords.words.get(index)?.text ?? "";
  }

  rect(index: number): DOMRect | undefined {
    return this.element(index)?.getBoundingClientRect();
  }

  onTypo(): void {
    this.dirty.add(getActiveWordIndex());
  }

  /** a word blew up: keep it marked as a crater */
  setBlown(index: number): void {
    this.blown.add(index);
    this.buried.delete(index);
  }

  /** the defuse kit took care of it */
  disarm(index: number): void {
    this.marks.delete(index);
    this.buried.delete(index);
    this.decorate(getActiveWordIndex());
  }

  /** a cluster mine went off: the rest of its pack goes with it */
  clusterNeighbors(index: number): number[] {
    const out: number[] = [];
    for (const dir of [-1, 1]) {
      let i = index + dir;
      while (this.marks.get(i) === "cluster" && !this.blown.has(i)) {
        out.push(i);
        i += dir;
      }
    }
    return out;
  }

  /**
   * Every tick: finished words since the last call, new marks ahead, and
   * the mark you just reached (mysteries get revealed here).
   */
  update(): {
    finished: FinishedWord[];
    reached:
      | { index: number; mark: Mark | undefined; mystery: boolean }
      | undefined;
  } {
    const active = getActiveWordIndex();
    const finished: FinishedWord[] = [];
    let reached:
      | { index: number; mark: Mark | undefined; mystery: boolean }
      | undefined;

    if (active < this.lastIndex) this.lastIndex = active;
    for (let i = this.lastIndex; i < active; i++) {
      const word = TestWords.words.get(i);
      const input = getInputForWord(i);
      const clean =
        !this.dirty.has(i) &&
        word !== undefined &&
        (input === word.textWithCommit || input === word.text);
      this.dirty.delete(i);
      finished.push({
        index: i,
        mark: this.marks.get(i),
        clean,
        rect: this.element(i)?.getBoundingClientRect(),
      });
    }
    if (active !== this.lastIndex || !this.rolled.has(active)) {
      // the word you are on now
      if (
        this.marks.get(active) === "mystery" &&
        !this.revealedMystery.has(active)
      ) {
        this.revealedMystery.add(active);
        const real = resolveMystery();
        if (real === undefined) this.marks.delete(active);
        else this.marks.set(active, real);
        reached = { index: active, mark: real, mystery: true };
      } else if (active !== this.lastIndex) {
        reached = {
          index: active,
          mark: this.marks.get(active),
          mystery: false,
        };
      }
    }
    this.lastIndex = active;
    this.rolled.add(active);

    // roll the words coming into view (never the next one: no surprises)
    for (let i = active + 2; i <= active + LOOKAHEAD; i++) {
      if (this.rolled.has(i)) continue;
      if (TestWords.words.get(i) === undefined) break;
      this.rolled.add(i);
      const mark = rollMark();
      if (mark === undefined) continue;
      this.marks.set(i, mark);
      if (
        landmines.zone().rule === "swamp" &&
        isMine(mark) &&
        Math.random() < 0.5
      ) {
        this.buried.add(i);
      }
    }

    this.decorate(active);
    return { finished, reached };
  }

  // ---- hazards

  /** arm the next `count` words (skips the one you are on) */
  armNext(count: number, mark: Mark): number[] {
    const active = getActiveWordIndex();
    const out: number[] = [];
    for (let i = active + 1; out.length < count && i < active + 12; i++) {
      if (TestWords.words.get(i) === undefined) break;
      if (this.blown.has(i)) continue;
      this.rolled.add(i);
      this.marks.set(i, mark);
      this.buried.delete(i);
      out.push(i);
    }
    this.decorate(active);
    return out;
  }

  /** arm a random safe word a little ahead */
  armRandom(mark: Mark): number | undefined {
    const active = getActiveWordIndex();
    const options: number[] = [];
    for (let i = active + 2; i <= active + 7; i++) {
      if (TestWords.words.get(i) === undefined) break;
      if (!this.marks.has(i)) options.push(i);
    }
    const index = options[Math.floor(Math.random() * options.length)];
    if (index === undefined) return undefined;
    this.rolled.add(index);
    this.marks.set(index, mark);
    this.decorate(active);
    return index;
  }

  /** arm the word you are on (stalling, hot potato) */
  armActive(mark: Mark): number | undefined {
    const active = getActiveWordIndex();
    if (this.marks.has(active) || this.blown.has(active)) return undefined;
    if (TestWords.words.get(active) === undefined) return undefined;
    this.marks.set(active, mark);
    this.decorate(active);
    return active;
  }

  /** every live mine from the word you are on to the edge of the radar */
  minesAhead(): { index: number; mark: Mark }[] {
    const active = getActiveWordIndex();
    const out: { index: number; mark: Mark }[] = [];
    for (const [index, mark] of this.marks) {
      if (index < active || this.blown.has(index) || !isMine(mark)) continue;
      out.push({ index, mark });
    }
    return out.sort((a, b) => a.index - b.index);
  }

  /** the next live mine after a word (domino) */
  nextMine(after: number): { index: number; mark: Mark } | undefined {
    return this.minesAhead().find((it) => it.index > after);
  }

  /** all mines ahead jump to new words */
  shuffle(): void {
    const active = getActiveWordIndex();
    const moving: Mark[] = [];
    for (const [i, mark] of [...this.marks]) {
      if (i > active + 1 && isMine(mark)) {
        moving.push(mark);
        this.marks.delete(i);
        this.buried.delete(i);
        this.element(i)?.removeAttribute("data-gt-mine");
      }
    }
    const free: number[] = [];
    for (let i = active + 2; i <= active + LOOKAHEAD; i++) {
      if (TestWords.words.get(i) !== undefined && !this.marks.has(i)) {
        free.push(i);
      }
    }
    for (const mark of moving) {
      const pick = Math.floor(Math.random() * free.length);
      const [index] = free.splice(pick, 1);
      if (index === undefined) break;
      this.marks.set(index, mark);
    }
    this.decorate(active);
  }

  /** supply drop: the next words turn into loot */
  supply(count: number): void {
    const active = getActiveWordIndex();
    let placed = 0;
    for (let i = active + 1; placed < count && i < active + 8; i++) {
      if (TestWords.words.get(i) === undefined) break;
      this.rolled.add(i);
      this.marks.set(i, rollPickup());
      this.buried.delete(i);
      placed++;
    }
    this.decorate(active);
  }

  /** shrapnel: mines on the words right after a blast */
  shrapnel(after: number, count: number): number[] {
    const active = getActiveWordIndex();
    const out: number[] = [];
    for (let i = Math.max(after, active) + 1; out.length < count; i++) {
      if (TestWords.words.get(i) === undefined) break;
      if (i > active + 6) break;
      if (this.marks.has(i)) continue;
      this.rolled.add(i);
      this.marks.set(i, "mine");
      out.push(i);
    }
    this.decorate(active);
    return out;
  }

  /** the next few words, for the HUD radar */
  radar(count: number): RadarCell[] {
    const active = getActiveWordIndex();
    const cells: RadarCell[] = [];
    for (let i = active; i < active + count; i++) {
      if (TestWords.words.get(i) === undefined) break;
      const mark = this.marks.get(i);
      const hidden = this.isHidden(i, mark, active);
      cells.push({
        index: i,
        mark: hidden ? undefined : mark,
        fog: this.fogged(i, active),
        blown: this.blown.has(i),
        number: this.numberFor(i, active),
        active: i === active,
      });
    }
    return cells;
  }

  /** for the fuse bar: put the burn on the word itself */
  setFuseProgress(index: number, pct: number | undefined): void {
    const el = this.element(index);
    if (!el) return;
    if (pct === undefined) {
      el.removeAttribute("data-gt-fuse-live");
      el.style.removeProperty("--gt-fuse");
      return;
    }
    el.setAttribute("data-gt-fuse-live", "");
    el.style.setProperty("--gt-fuse", `${Math.max(0, pct * 100)}%`);
  }

  /** a quick flash on a word, e.g. the airstrike reticle */
  flag(index: number, attr: string, ms: number): void {
    const el = this.element(index);
    if (!el) return;
    el.setAttribute(attr, "");
    setTimeout(() => el.removeAttribute(attr), ms);
  }

  private detector(): boolean {
    return landmines.detectorUntil() > performance.now();
  }

  private isHidden(i: number, mark: Mark | undefined, active: number): boolean {
    if (mark === undefined || this.blown.has(i)) return false;
    if (this.detector()) return false;
    if (this.buried.has(i)) return true;
    const rule = landmines.zone().rule;
    if (rule === "hidden" && isMine(mark)) return true;
    if (rule === "fog" && i > active + 1) return true;
    return false;
  }

  /** fog of war is on right now (the detector clears it) */
  fogActive(): boolean {
    return landmines.zone().rule === "fog" && !this.detector();
  }

  private fogged(i: number, active: number): boolean {
    return (
      landmines.zone().rule === "fog" && i > active + 1 && !this.detector()
    );
  }

  private numberFor(i: number, active: number): number | undefined {
    if (landmines.zone().rule !== "hidden") return undefined;
    if (i < active) return undefined;
    // hidden mines get a number too, so a missing one gives nothing away
    const mark = this.marks.get(i);
    if (mark !== undefined && !this.isHidden(i, mark, active)) return undefined;
    let count = 0;
    for (const j of [i + 1, i + 2]) {
      if (isMine(this.marks.get(j)) && !this.blown.has(j)) count++;
    }
    return count;
  }

  private element(index: number): HTMLElement | null {
    return (
      this.root()?.querySelector<HTMLElement>(
        `[data-ui-element="word"][data-wordindex="${index}"]`,
      ) ?? null
    );
  }

  private decorate(active: number): void {
    const from = Math.max(0, active - 30);
    for (let i = from; i <= active + LOOKAHEAD; i++) {
      const el = this.element(i);
      if (!el) continue;
      const mark = this.marks.get(i);
      let shown: string | undefined;
      let label: string | undefined;
      if (this.blown.has(i)) {
        shown = "blown";
        label = "boom";
      } else if (i < active) {
        shown = undefined;
      } else if (mark !== undefined && !this.isHidden(i, mark, active)) {
        shown = mark;
        label = isMine(mark) ? MINES[mark].label : PICKUPS[mark].label;
      }
      if (el.dataset["gtMine"] !== shown) {
        if (shown === undefined) el.removeAttribute("data-gt-mine");
        else el.dataset["gtMine"] = shown;
      }
      if (label === undefined) el.removeAttribute("data-gt-label");
      else if (el.dataset["gtLabel"] !== label) el.dataset["gtLabel"] = label;
      const num = i >= active ? this.numberFor(i, active) : undefined;
      if (num === undefined) {
        el.removeAttribute("data-gt-num");
      } else if (el.dataset["gtNum"] !== String(num)) {
        el.dataset["gtNum"] = String(num);
      }
    }
  }

  private unmarkAll(): void {
    this.root()
      ?.querySelectorAll("[data-gt-mine], [data-gt-num], [data-gt-fuse-live]")
      .forEach((el) => {
        el.removeAttribute("data-gt-mine");
        el.removeAttribute("data-gt-label");
        el.removeAttribute("data-gt-num");
        el.removeAttribute("data-gt-fuse-live");
      });
  }
}
