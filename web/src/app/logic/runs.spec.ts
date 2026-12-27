import {
  brokeForm,
  brokeOnlyForm,
  changesBefore,
  coverage,
  formNote,
  headline,
  headlineWords,
  markedAgainNote,
  markedAgainWords,
  nounsOf,
  scoreOf,
  unknownNote,
} from './runs';
import { attempt, exam, file } from './testing';

const numbers = (count: number): number[] => Array.from({ length: count }, (_, index) => index + 1);
const questionNouns = nounsOf([file('A', [1])]);
const visit = (number: number) =>
  attempt(number, true, { answer: { kind: 'visit', lines: [], removed: [] } });

describe('runs', () => {
  it('calls the rows questions in a shop exam and patients in a visit exam', () => {
    expect(questionNouns.one).toBe('question');
    expect(nounsOf([{ ...file('Round 1', []), attempts: [visit(1)] }])).toEqual({
      one: 'patient',
      many: 'patients',
      answer: 'visit',
      answers: 'visits',
    });
  });

  it('counts right answers and asked questions of a run', () => {
    expect(scoreOf(file('A', [1, 2, 3], [2]))).toMatchObject({ right: 2, asked: 3 });
  });

  describe('the score in the head', () => {
    const shop = exam(4);

    it('is the best run that asked every question, not a short run with a full score', () => {
      const files = [
        file('Small', [1, 2]),
        file('Good', numbers(4), [1]),
        file('Weak', numbers(4), [1, 2]),
      ];
      const top = headline(shop, files)!;
      expect(top.score.run.label).toBe('Good');
      expect(headlineWords(shop, top, questionNouns)).toBe(
        'Good, the better of two runs with all 4 questions',
      );
    });

    it('takes the latest of two equal runs', () => {
      const files = [
        file('Early', numbers(4), [1], { at: '2026-12-26T10:00:00.000Z' }),
        file('Late', numbers(4), [2], { at: '2026-12-27T10:00:00.000Z' }),
      ];
      expect(headline(shop, files)!.score.run.label).toBe('Late');
    });

    it('says best for three runs or more and only for one', () => {
      const three = [
        file('A', numbers(4), [1]),
        file('B', numbers(4)),
        file('C', numbers(4), [1, 2]),
      ];
      expect(headlineWords(shop, headline(shop, three)!, questionNouns)).toBe(
        'B, the best of three runs with all 4 questions',
      );
      const single = [file('A', numbers(4))];
      expect(headlineWords(shop, headline(shop, single)!, questionNouns)).toBe(
        'A, the only run with all 4 questions',
      );
    });

    it('falls back to the latest run and says how much it covered when no run asked everything', () => {
      const files = [
        file('First', [1, 2], [], { at: '2026-12-26T10:00:00.000Z' }),
        file('Second', [1, 2, 3], [], { at: '2026-12-27T10:00:00.000Z' }),
      ];
      expect(headlineWords(shop, headline(shop, files)!, questionNouns)).toBe(
        'Second, the latest run, with 3 of 4 questions',
      );
    });

    it('has no score without runs', () => {
      expect(headline(shop, [])).toBeNull();
    });
  });

  describe('what a run covered', () => {
    const shop = exam(30, [
      'Budget',
      'Budget',
      'Budget',
      'Budget',
      'Budget',
      'Budget',
      'Reviews',
      'Attack',
    ]);
    const mixed = exam(30, ['Budget', 'Reviews']);

    it('says nothing about a run of the whole exam', () => {
      expect(coverage(file('A', numbers(30)), shop, questionNouns)).toBe('');
    });

    it('names the questions in a row and their one topic', () => {
      expect(coverage(file('A', numbers(6)), shop, questionNouns)).toBe(
        'only questions 1 to 6, all on the topic Budget',
      );
    });

    it('leaves the topic out when the questions are of several topics', () => {
      expect(coverage(file('A', numbers(6)), mixed, questionNouns)).toBe('only questions 1 to 6');
    });

    it('counts the questions when they are not in a row', () => {
      expect(coverage(file('A', [1, 11, 18]), mixed, questionNouns)).toBe('only 3 of 30 questions');
      expect(coverage(file('A', [2]), mixed, questionNouns)).toBe('only 1 of 30 questions');
    });

    it('uses the singular for an exam with one question', () => {
      expect(coverage(file('A', []), exam(1), questionNouns)).toBe('none of the 1 question');
    });
  });

  describe('what was changed before a run', () => {
    const [q1, q2] = exam(2).questions;
    const files = [
      file('Round 1', [1, 2]),
      file('Round 2', [1], [], { change: 'Shorter prompt' }),
      file('Round 3', [1, 2], [], { change: 'New rule' }),
      file('Round 4', [1, 2]),
    ];

    it('is the change of the run itself when the question was in the run before', () => {
      expect(changesBefore(files, 2, q1!).map((change) => change.text)).toEqual(['New rule']);
    });

    it('adds the changes of the runs that left the question out', () => {
      expect(changesBefore(files, 2, q2!).map((change) => change.text)).toEqual([
        'Shorter prompt',
        'New rule',
      ]);
    });

    it('is empty when nothing was changed', () => {
      expect(changesBefore(files, 3, q1!)).toEqual([]);
      expect(changesBefore(files, 0, q1!)).toEqual([]);
    });
  });

  describe('answers that were marked again', () => {
    it('says nothing when no answer carries a mark of the day', () => {
      expect(markedAgainWords([file('A', [1, 2], [1])])).toBe('');
    });

    it('names every run whose score changed, with both scores', () => {
      const round = {
        ...file('Round 3', []),
        attempts: [
          attempt(1, false, { passedThen: true }),
          attempt(2, false, { passedThen: true }),
          attempt(3, true, { passedThen: true }),
        ],
      };
      const words = markedAgainWords([file('Round 1', [1]), round]);
      expect(words).toContain('Round 3 counted as 3 of 3 right on the day and is 1 of 3 now.');
      expect(words).not.toContain('Round 1 counted');
      expect(words).not.toContain('does not tell');
    });

    it('says that no score changed when every mark stayed', () => {
      const round = { ...file('Round 3', []), attempts: [attempt(1, true, { passedThen: true })] };
      expect(markedAgainWords([round])).toContain('No score changed.');
    });

    it('adds a sentence when an old record leaves a check open', () => {
      const round = {
        ...file('Round 2', []),
        attempts: [attempt(1, true, { passedThen: true, unknown: ['price'] })],
      };
      expect(markedAgainWords([round])).toContain('the check counts neither way');
    });

    it('tells the reader of one answer what its mark was on the day', () => {
      expect(markedAgainNote(attempt(1))).toBe('');
      expect(markedAgainNote(attempt(1, false, { passedThen: true }))).toContain(
        'On the day this counted as right.',
      );
      expect(markedAgainNote(attempt(1, true, { passedThen: false }))).toContain(
        'On the day this counted as wrong.',
      );
      expect(markedAgainNote(attempt(1, true, { passedThen: true }))).toContain(
        'the mark stayed the same',
      );
    });
  });

  it('tells the reader of one answer how many checks the record leaves open', () => {
    expect(unknownNote(attempt(1))).toBe('');
    expect(unknownNote(attempt(1, true, { unknown: ['price'] }))).toBe(
      'For one check the record does not tell. It counts neither way.',
    );
    expect(unknownNote(attempt(1, true, { unknown: ['some', 'price'] }))).toBe(
      'For 2 checks the record does not tell. They count neither way.',
    );
  });

  describe('an answer in program code', () => {
    const code = { check: 'no-code', text: 'The visitor sees program code' };
    const none = { check: 'some', text: 'Recommends no product' };
    const hidden = { kind: 'products' as const, products: [] };

    it('is wrong in form only when no other check is broken', () => {
      expect(brokeOnlyForm(attempt(1, false, { mistakes: [code] }))).toBe(true);
      expect(brokeOnlyForm(attempt(1, false, { mistakes: [none, code] }))).toBe(false);
      expect(brokeOnlyForm(attempt(1))).toBe(false);
      expect(brokeForm(attempt(1, false, { mistakes: [none, code] }))).toBe(true);
    });

    it('tells the reader when the code is the only mistake', () => {
      expect(formNote(attempt(1, false, { mistakes: [code] }))).toBe(
        'This is the only mistake. Every other check holds.',
      );
    });

    it('tells the reader when products stand only inside the code, even broken code', () => {
      const whole = '{"message":"Here","products":[{"number":7,"reason":"Good"}]}';
      const broken = '{"message":"Here", "products": [ {"number":7,"reason":"Good}]';
      for (const message of [whole, broken]) {
        const lost = attempt(1, false, { mistakes: [none, code], answer: { ...hidden, message } });
        expect(formNote(lost)).toContain('they stand only inside the code');
      }
    });

    it('says nothing about products for code with an empty list, and nothing without the check', () => {
      const empty = { ...hidden, message: '{"message":"Nothing","products":[]}' };
      expect(formNote(attempt(1, false, { mistakes: [none, code], answer: empty }))).toBe('');
      expect(formNote(attempt(1, false))).toBe('');
      expect(formNote(attempt(1))).toBe('');
    });
  });
});
