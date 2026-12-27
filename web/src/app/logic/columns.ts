/** One column of a run on the screen, from its left to its right edge */
export interface Span {
  left: number;
  right: number;
}

/** Which columns of runs are in view, counted from 1. Null if all of them are. */
export interface Shown {
  from: number;
  to: number;
  total: number;
}

/** Browsers place columns on parts of a pixel, so a column may stand out by this much */
const SLACK = 2;

/** A column counts as shown when all of it is inside the window */
export function shownColumns(columns: Span[], window: Span): Shown | null {
  const inside = columns.map(
    (column) => column.left >= window.left - SLACK && column.right <= window.right + SLACK,
  );
  const first = inside.indexOf(true);
  const last = inside.lastIndexOf(true);
  if (first === -1 || last - first + 1 === columns.length) return null;
  return { from: first + 1, to: last + 1, total: columns.length };
}

/** 'Runs 19 to 30 of 30', 'Run 30 of 31' */
export function shownWords(shown: Shown): string {
  return shown.from === shown.to
    ? `Run ${shown.from} of ${shown.total}`
    : `Runs ${shown.from} to ${shown.to} of ${shown.total}`;
}

/** How far a scroller has to move so that a column lies inside the window. 0 if it does. */
export function scrollTo(column: Span, window: Span): number {
  if (column.left < window.left) return column.left - window.left;
  if (column.right > window.right) return column.right - window.right;
  return 0;
}

/** The sizes of the sheet in pixels, the same as in sheet.css */
const NO = 30;
const TEXT = 150;
const CELL = 34;
const GAP = 28;

/** Strips stand side by side while every strip has room for its number, a readable question and all runs */
export function stripsFit(strips: number, runs: number, width: number): boolean {
  return strips * (NO + TEXT + runs * CELL) + (strips - 1) * GAP <= width;
}
