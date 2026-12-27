import { scrollTo, shownColumns, shownWords, stripsFit, type Span } from './columns';

/** Columns of 30 pixels, the first one starts at `left` */
const columns = (count: number, left = 0): Span[] =>
  Array.from({ length: count }, (_, index) => ({
    left: left + index * 30,
    right: left + (index + 1) * 30,
  }));

describe('columns of runs', () => {
  describe('which runs are in view', () => {
    it('says nothing when every column is in view', () => {
      expect(shownColumns(columns(9), { left: 0, right: 270 })).toBeNull();
    });

    it('names the last columns when the row stands at the newest run', () => {
      expect(shownColumns(columns(30, -540), { left: 0, right: 360 })).toEqual({
        from: 19,
        to: 30,
        total: 30,
      });
    });

    it('leaves out a column that is cut, so that a cut oval never goes without a sign', () => {
      expect(shownColumns(columns(12, -6), { left: 0, right: 354 })).toEqual({
        from: 2,
        to: 12,
        total: 12,
      });
    });

    it('keeps a column that stands out by a part of a pixel', () => {
      expect(shownColumns(columns(9, -0.4), { left: 0, right: 269.5 })).toBeNull();
    });

    it('says nothing when there are no columns', () => {
      expect(shownColumns([], { left: 0, right: 360 })).toBeNull();
    });
  });

  it('puts the runs in view into words, one or many', () => {
    expect(shownWords({ from: 19, to: 30, total: 30 })).toBe('Runs 19 to 30 of 30');
    expect(shownWords({ from: 30, to: 30, total: 31 })).toBe('Run 30 of 31');
  });

  describe('how far to scroll to a column', () => {
    const window = { left: 100, right: 400 };

    it('stays in place for a column in view', () => {
      expect(scrollTo({ left: 130, right: 160 }, window)).toBe(0);
    });

    it('moves back for a column that is hidden on the left', () => {
      expect(scrollTo({ left: 40, right: 70 }, window)).toBe(-60);
    });

    it('moves on for a column that is cut on the right', () => {
      expect(scrollTo({ left: 390, right: 420 }, window)).toBe(20);
    });
  });

  describe('strips side by side', () => {
    it('have room for three strips of nine runs on a wide screen', () => {
      expect(stripsFit(3, 9, 1528)).toBe(true);
    });

    it('have no room for three strips of thirty runs', () => {
      expect(stripsFit(3, 30, 1808)).toBe(false);
    });

    it('count the gaps between the strips', () => {
      expect(stripsFit(2, 3, 2 * (30 + 150 + 3 * 34) + 28)).toBe(true);
      expect(stripsFit(2, 3, 2 * (30 + 150 + 3 * 34) + 27)).toBe(false);
    });
  });
});
