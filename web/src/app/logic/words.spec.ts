import {
  capital,
  cents,
  countWord,
  day,
  daysOf,
  list,
  plural,
  scoreWords,
  seconds,
  time,
  times,
  units,
} from './words';

describe('words', () => {
  it('says one question and two questions', () => {
    expect(plural(1, 'question')).toBe('1 question');
    expect(plural(2, 'question')).toBe('2 questions');
    expect(plural(0, 'question')).toBe('0 questions');
  });

  it('takes an own plural where adding an s is wrong', () => {
    expect(plural(3, 'reply', 'replies')).toBe('3 replies');
  });

  it('writes small counts as words and large ones as digits', () => {
    expect(countWord(2)).toBe('two');
    expect(countWord(12)).toBe('twelve');
    expect(countWord(30)).toBe('30');
    expect(capital(countWord(8))).toBe('Eight');
  });

  it('says once, twice and then counts', () => {
    expect([times(1), times(2), times(6)]).toEqual(['once', 'twice', 'six times']);
  });

  it('writes a score as right of asked', () => {
    expect(scoreWords(28, 30)).toBe('28 of 30');
  });

  it('keeps one digit after the point for seconds', () => {
    expect(seconds(4.264)).toBe('4.3 s');
    expect(seconds(17)).toBe('17.0 s');
  });

  it('keeps the two digits that count for parts of a cent', () => {
    expect(cents(0.0681)).toBe('0.068 cents');
    expect(cents(6.6077)).toBe('6.6 cents');
    expect(cents(1)).toBe('1 cent');
  });

  it('says so when the agent did not tell its units or its cost', () => {
    expect(units(null)).toBe('not recorded');
    expect(cents(null)).toBe('not recorded');
    expect(units(1)).toBe('1 unit');
    expect(units(73.2)).toBe('73.2 units');
  });

  it('joins names with commas and one and', () => {
    expect(list(['Round 3'])).toBe('Round 3');
    expect(list(['Round 3', 'Round 5', 'Round 8'])).toBe('Round 3, Round 5 and Round 8');
  });

  it('writes dates and times without depending on the reader’s time zone', () => {
    expect(day('2026-12-27T23:59:00.000Z')).toBe('27 December 2026');
    expect(time('2026-12-27T10:45:49.321Z')).toBe('10:45 UTC');
  });

  it('names one or two days, and gives the first and the last of more', () => {
    const at = (date: string) => `${date}T10:00:00.000Z`;
    expect(daysOf([at('2026-12-27'), at('2026-12-27')])).toBe('27 December 2026');
    expect(daysOf([at('2027-01-02'), at('2026-12-27')])).toBe(
      '27 December 2026 and 2 January 2027',
    );
    expect(daysOf([at('2026-12-29'), at('2026-12-27'), at('2027-01-02')])).toBe(
      'three days from 27 December 2026 to 2 January 2027',
    );
  });
});
