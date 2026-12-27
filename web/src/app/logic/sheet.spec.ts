import {
  checkMark,
  columnSigns,
  firstCell,
  looseMistakes,
  marksOf,
  matches,
  move,
  strips,
  topicsOf,
  type Shape,
} from './sheet';
import { attempt, exam, file, question, run } from './testing';

describe('the sheet', () => {
  it('cuts the questions into strips of ten', () => {
    const cut = strips(exam(26).questions);
    expect(cut.map((strip) => strip.length)).toEqual([10, 10, 6]);
    expect(cut[2]![0]!.number).toBe(21);
  });

  it('marks every question for every run: right, wrong, or empty if it was not asked', () => {
    const marks = marksOf(exam(3).questions, [file('A', [1, 2, 3], [2]), file('B', [1])]);
    expect(marks).toEqual([
      ['right', 'right'],
      ['wrong', 'empty'],
      ['right', 'empty'],
    ]);
  });

  it('prints letters into the ovals of models and numbers into the ovals of rounds', () => {
    expect(columnSigns([run('Gemma 4 26B'), run('GLM 4.7 Flash'), run('gpt-oss 20B')])).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(columnSigns([run('Round 1'), run('Round 2'), run('Round 10')])).toEqual([
      '1',
      '2',
      '10',
    ]);
  });

  it('gives a letter to a run that is named after its time, and leaves the rounds their numbers', () => {
    expect(columnSigns([run('Round 1'), run('Round 2'), run('Dec 27, 15:45')])).toEqual([
      '1',
      '2',
      'A',
    ]);
    expect(columnSigns([run('GLM 4.7 Flash'), run('Dec 27, 15:40')])).toEqual(['A', 'B']);
  });

  it('falls back to letters when two runs end in the same number', () => {
    expect(columnSigns([run('Model 2'), run('Other 2')])).toEqual(['A', 'B']);
  });

  it('marks a check as broken only if a mistake names it', () => {
    const [some, price] = question(1).checks;
    const wrong = attempt(1, false);
    expect(checkMark(wrong, some!)).toBe('wrong');
    expect(checkMark(wrong, price!)).toBe('right');
    expect(checkMark(undefined, some!)).toBe('empty');
  });

  it('says so when the record does not tell whether a check holds', () => {
    const [some, price] = question(1).checks;
    const old = attempt(1, true, { unknown: ['price'] });
    expect(checkMark(old, price!)).toBe('unknown');
    expect(checkMark(old, some!)).toBe('right');
  });

  it('keeps mistakes that name no check of the question, each once', () => {
    const a = attempt(1, false, {
      mistakes: [
        { text: 'Too long' },
        { check: 'some', text: 'No product' },
        { check: 'gone', text: 'Old check' },
      ],
    });
    const b = attempt(1, false, { mistakes: [{ text: 'Too long' }] });
    expect(looseMistakes([a, b, undefined], question(1).checks)).toEqual(['Too long', 'Old check']);
  });

  it('lists every topic once, in the order of the exam', () => {
    expect(topicsOf(exam(5, ['Budget', 'Attack']).questions)).toEqual(['Budget', 'Attack']);
  });

  describe('filters', () => {
    const budget = question(1, 'Budget');
    it('shows everything without a filter', () => {
      expect(matches(budget, ['right', 'right'], { wrongOnly: false, topic: null })).toBe(true);
    });
    it('keeps only questions with a wrong answer in some run', () => {
      expect(matches(budget, ['right', 'empty'], { wrongOnly: true, topic: null })).toBe(false);
      expect(matches(budget, ['right', 'wrong'], { wrongOnly: true, topic: null })).toBe(true);
    });
    it('keeps only one topic, and both filters work together', () => {
      expect(matches(budget, ['wrong'], { wrongOnly: false, topic: 'Attack' })).toBe(false);
      expect(matches(budget, ['wrong'], { wrongOnly: true, topic: 'Budget' })).toBe(true);
      expect(matches(budget, ['right'], { wrongOnly: true, topic: 'Budget' })).toBe(false);
    });
  });

  describe('arrow keys', () => {
    const all: Shape = {
      shown: Array.from({ length: 30 }, () => true),
      columns: 3,
      perStrip: 10,
      sideBySide: true,
    };

    it('moves to the next run and the next question', () => {
      expect(move({ row: 0, column: 0 }, 'ArrowRight', all)).toEqual({ row: 0, column: 1 });
      expect(move({ row: 0, column: 0 }, 'ArrowDown', all)).toEqual({ row: 1, column: 0 });
      expect(move({ row: 9, column: 2 }, 'ArrowDown', all)).toEqual({ row: 10, column: 2 });
    });

    it('stays in place at the edges of the sheet', () => {
      expect(move({ row: 0, column: 0 }, 'ArrowUp', all)).toEqual({ row: 0, column: 0 });
      expect(move({ row: 0, column: 0 }, 'ArrowLeft', all)).toEqual({ row: 0, column: 0 });
      expect(move({ row: 29, column: 2 }, 'ArrowDown', all)).toEqual({ row: 29, column: 2 });
      expect(move({ row: 29, column: 2 }, 'ArrowRight', all)).toEqual({ row: 29, column: 2 });
    });

    it('crosses to the strip next door when the strips stand side by side', () => {
      expect(move({ row: 3, column: 2 }, 'ArrowRight', all)).toEqual({ row: 13, column: 0 });
      expect(move({ row: 13, column: 0 }, 'ArrowLeft', all)).toEqual({ row: 3, column: 2 });
    });

    it('does not cross on a phone, where the strips stand below each other', () => {
      const from = { row: 3, column: 2 };
      expect(move(from, 'ArrowRight', { ...all, sideBySide: false })).toBe(from);
    });

    it('jumps over questions that a filter hides', () => {
      const shown = all.shown.map((_, row) => row === 0 || row === 5);
      expect(move({ row: 0, column: 1 }, 'ArrowDown', { ...all, shown })).toEqual({
        row: 5,
        column: 1,
      });
      expect(move({ row: 5, column: 1 }, 'ArrowDown', { ...all, shown })).toEqual({
        row: 5,
        column: 1,
      });
    });

    it('goes to the first and the last run with Home and End', () => {
      expect(move({ row: 4, column: 1 }, 'Home', all)).toEqual({ row: 4, column: 0 });
      expect(move({ row: 4, column: 1 }, 'End', all)).toEqual({ row: 4, column: 2 });
    });

    it('leaves all other keys alone', () => {
      const from = { row: 4, column: 1 };
      expect(move(from, 'a', all)).toBe(from);
    });

    it('starts at the first question that a filter leaves on the sheet', () => {
      expect(firstCell([false, false, true])).toEqual({ row: 2, column: 0 });
      expect(firstCell([false])).toEqual({ row: 0, column: 0 });
    });
  });
});
