import {
  comparesModels,
  costs,
  divided,
  nameOf,
  rounds,
  runRefs,
  stepBack,
  timeline,
  totalCost,
  type ExamNumbers,
} from './findings';
import { nounsOf } from './runs';
import { attempt, exam, file, numbersOf, run } from './testing';
import type { Attempt, ResultFile } from '../../../../contract';

const numbers = (count: number): number[] => Array.from({ length: count }, (_, index) => index + 1);

function context(files: ResultFile[], count = 4): ExamNumbers {
  return { exam: exam(count), files, numbers: numbersOf(files), nouns: nounsOf(files) };
}

describe('findings', () => {
  describe('models or rounds', () => {
    it('compares models when two different models sat the whole exam', () => {
      expect(comparesModels(runRefs(context([file('A', numbers(4)), file('B', numbers(4))])))).toBe(
        true,
      );
    });

    it('does not compare when only one run asked everything', () => {
      expect(comparesModels(runRefs(context([file('A', numbers(4)), file('B', [1, 2])])))).toBe(
        false,
      );
    });

    it('does not compare runs of the same model', () => {
      const same = { model: '@cf/lab/one' };
      expect(
        comparesModels(
          runRefs(
            context([file('Round 1', numbers(4), [], same), file('Round 2', numbers(4), [], same)]),
          ),
        ),
      ).toBe(false);
    });
  });

  describe('the time line', () => {
    it('says that the fastest model is right least often only when that is true', () => {
      const slowGood = file('Slow', numbers(4), [], {}, 5);
      const fastBad = file('Fast', numbers(4), [1, 2], {}, 1);
      const found = timeline(context([slowGood, fastBad]));
      expect(found.title).toBe('The fastest model is right least often');
      expect(found.text[0]).toBe(
        'Fast needs 1.0 seconds for a typical answer and gets 2 of 4 right. Slow needs 5.0 seconds and gets 4 of 4 right.',
      );
      expect(found.text).toHaveLength(2);
    });

    describe('answers in program code', () => {
      const code = { check: 'no-code', text: 'The visitor sees program code' };
      const other = { check: 'some', text: 'Recommends no product' };
      const slow = () => file('Slow', numbers(4), [], {}, 5);
      const fast = (...wrong: Partial<Attempt>[]) => {
        const made = file('Fast', numbers(4), [], {}, 1);
        wrong.forEach((more, index) => {
          made.attempts[index] = attempt(index + 1, false, { seconds: 1, ...more });
        });
        return made;
      };

      it('counts them from the check, and those where nothing else is wrong', () => {
        const found = timeline(
          context([slow(), fast({ mistakes: [code] }, { mistakes: [other, code] }, {})]),
        );
        expect(found.text[1]).toBe(
          'In two of its three wrong answers Fast wrote program code where the visitor expects a sentence. In one of the two this is the only mistake: every other check holds.',
        );
        expect(found.text).toHaveLength(3);
      });

      it('says that the check came later when these answers counted as right on the day', () => {
        const late = { mistakes: [code], passedThen: true };
        const found = timeline(context([slow(), fast(late, late, {})]));
        expect(found.text[1]).toContain('In each of them this is the only mistake');
        expect(found.text[2]).toBe(
          'The check for program code was added after these answers had been seen. Before that, the two counted as right, and Fast had 3 of 4. It was last then too.',
        );
      });

      it('does not call the model last on the day when it was not', () => {
        const late = { mistakes: [code], passedThen: true };
        const found = timeline(context([slow(), fast(late)]));
        expect(found.text[2]).toBe(
          'The check for program code was added after these answers had been seen. Before that, this answer counted as right, and Fast had 4 of 4.',
        );
      });

      it('says nothing when no wrong answer broke this check', () => {
        expect(timeline(context([slow(), fast({})])).text).toHaveLength(2);
      });
    });

    it('drops that sentence when the fastest model is as good as another one', () => {
      const found = timeline(
        context([file('Slow', numbers(4), [], {}, 5), file('Fast', numbers(4), [], {}, 1)]),
      );
      expect(found.title).toBe('How long every answer took');
      expect(found.text).toEqual([
        'Every oval is one answer. The black mark under a line is the typical time, the median.',
      ]);
    });

    it('says what a short run covered and never compares its score as if it were whole', () => {
      const found = timeline(
        context([
          file('Short', [1, 2, 3], [], {}, 9),
          file('Slow', numbers(4), [], {}, 5),
          file('Fast', numbers(4), [1], {}, 1),
        ]),
      );
      expect(found.text).toContain(
        'Short answered only questions 1 to 3: 3 of 3 right, a typical answer took 9.0 seconds.',
      );
    });

    it('tells of the same questions getting faster from one round to the next', () => {
      const same = { model: '@cf/lab/one' };
      const before = file('Round 1', numbers(4), [], same, 10);
      const after = file('Round 2', numbers(4), [], { ...same, change: 'Long thinking off.' }, 2);
      const found = timeline(context([before, after]));
      expect(found.title).toBe(
        'The same four questions took 40.0 seconds in Round 1 and 8.0 in Round 2',
      );
      expect(found.text).toContain('All four were right both times.');
      expect(found.text.join(' ')).toContain(
        '“Long thinking off.” The numbers cannot say which part of a change did it.',
      );
    });

    it('does not tell of it when the time fell by less than half', () => {
      const same = { model: '@cf/lab/one' };
      const found = timeline(
        context([
          file('Round 1', numbers(4), [], same, 10),
          file('Round 2', numbers(4), [], same, 6),
        ]),
      );
      expect(found.title).toBe('How long every answer took');
    });

    it('gives every answer an oval that opens it', () => {
      const found = timeline(context([file('A', [1, 2], [2])]));
      expect(found.rows[0]!.dots.map((dot) => [dot.mark, dot.address])).toEqual([
        ['right', '#shop/1/a'],
        ['wrong', '#shop/2/a'],
      ]);
    });
  });

  describe('questions that divide the runs', () => {
    it('is not shown when all runs agree', () => {
      expect(divided(context([file('A', numbers(4), [1]), file('B', numbers(4), [1])]))).toBeNull();
    });

    it('counts the questions that divide the models and the ones that beat them all', () => {
      const found = divided(
        context([file('A', numbers(4), [1, 4]), file('B', numbers(4), [2, 3, 4])]),
      )!;
      expect(found.title).toBe('Three of 4 questions divide the models, and one beats them all');
      expect(found.text[0]).toBe(
        'Of the two models that answered all 4 questions, A alone is right twice and B alone is right once.',
      );
      expect(found.text[1]).toBe('Question 4 is wrong in every run that answered.');
      expect(found.rows.map((row) => row.question.number)).toEqual([1, 2, 3, 4]);
    });

    it('uses the singular for one question', () => {
      const found = divided(context([file('A', numbers(4), []), file('B', numbers(4), [1])]))!;
      expect(found.title).toBe('One of 4 questions divides the models');
      expect(found.text[0]).toBe(
        'Of the two models that answered all 4 questions, A alone is right once.',
      );
    });

    it('does not call a model the only right one when a third with fewer questions is right too', () => {
      const found = divided(
        context([file('A', numbers(4), []), file('B', numbers(4), [1]), file('C', [1], [])]),
      )!;
      expect(found.text[0]).toBe(
        'Of the two models that answered all 4 questions, A alone is right once.',
      );
    });

    it('tells of steps back in rounds of one agent', () => {
      const same = { model: '@cf/lab/one' };
      const files = [
        file('Round 1', [1, 2], [], same),
        file('Round 2', [1, 2], [1], same),
        file('Round 3', [1, 2], [], same),
      ];
      const found = divided(context(files, 2))!;
      expect(found.title).toBe('Better came with steps back');
      expect(found.text[0]).toBe('Question 1 was right in Round 1, then wrong once.');
    });

    it('says that every question failed once when that is true and all are right at last', () => {
      const same = { model: '@cf/lab/one' };
      const files = [file('Round 1', [1, 2], [1, 2], same), file('Round 2', [1, 2], [], same)];
      expect(divided(context(files, 2))!.title).toBe(
        'Every question failed at least once, and each is right in the last run that asked',
      );
    });
  });

  describe('a step back', () => {
    const marks = (passed: boolean[]) =>
      passed.map((mark, index) => ({ label: `Round ${index + 1}`, passed: mark }));

    it('names the last right run and counts the wrong ones after it', () => {
      expect(stepBack(marks([false, true, false, false, false, true, true]))).toBe(
        'right in Round 2, then wrong three times',
      );
      expect(stepBack(marks([true, false, true]))).toBe('right in Round 1, then wrong once');
      expect(stepBack(marks([true, true, false, false]))).toBe(
        'right in Round 2, then wrong twice',
      );
    });

    it('is empty when a row only got better', () => {
      expect(stepBack(marks([false, false, true, true]))).toBe('');
      expect(stepBack(marks([true]))).toBe('');
    });
  });

  describe('the name of a question', () => {
    const visits = {
      ...exam(3),
      questions: ['Maria Alvarez', 'James Okafor', 'Grace Kim'].map((name, index) => ({
        ...exam(3).questions[index]!,
        text: `Prepare the visit of ${name}`,
      })),
    };

    it('is what is left when all questions start with the same words', () => {
      expect(nameOf(visits.questions[2]!, visits)).toBe('Grace Kim');
    });

    it('does not exist when the questions share no start', () => {
      const shop = {
        ...exam(2),
        questions: [
          { ...exam(2).questions[0]!, text: 'Do you sell bicycles?' },
          { ...exam(2).questions[1]!, text: 'I need a laptop' },
        ],
      };
      expect(nameOf(shop.questions[1]!, shop)).toBeNull();
    });

    it('does not exist in an exam with one question', () => {
      expect(nameOf(exam(1).questions[0]!, exam(1))).toBeNull();
    });

    it('is used in the story of a step back', () => {
      const same = { model: '@cf/lab/one' };
      const files = [file('Round 1', [1, 2], [], same), file('Round 2', [1, 2], [2], same)];
      const found = divided({
        exam: { ...visits, questions: visits.questions.slice(0, 2) },
        files,
        numbers: numbersOf(files),
        nouns: nounsOf(files),
      })!;
      expect(found.text[0]).toBe('James Okafor was right in Round 1, then wrong once.');
      expect(found.rows[0]!.name).toBe('James Okafor');
    });
  });

  describe('run after run', () => {
    const same = { model: '@cf/lab/one' };
    const round = (
      label: string,
      asked: number[],
      wrong: number[],
      units: number,
      change?: string,
    ): ResultFile => {
      const made = file(label, asked, wrong, { ...same, ...(change ? { change } : {}) });
      return { ...made, attempts: made.attempts.map((a) => ({ ...a, units })) };
    };

    it('is for rounds of one agent, not for a comparison of models', () => {
      expect(
        rounds(context([file('A', numbers(4)), file('B', numbers(4), [], { change: 'x' })])),
      ).toBeNull();
    });

    it('needs a change between the runs', () => {
      expect(
        rounds(
          context([round('Round 1', numbers(4), [], 10), round('Round 2', numbers(4), [], 10)]),
        ),
      ).toBeNull();
    });

    it('compares only the runs with all questions and says so in the title', () => {
      const files = [
        round('Round 1', numbers(4), [1, 2, 3, 4], 90),
        round('Round 2', [1], [], 80, 'Fix'),
        round('Round 3', numbers(4), [1, 2], 60, 'Fix'),
        round('Round 4', numbers(4), [], 30, 'Fix'),
      ];
      const found = rounds(context(files))!;
      expect(found.title).toBe(
        'With all four questions: from 0 to 2 to 4 right, and cheaper each time',
      );
      expect(found.text[0]).toBe(
        'Three runs had all four questions, so they compare well: Round 1, Round 3 and Round 4. They got 0, 2 and 4 of 4 right.',
      );
      expect(found.text[1]).toBe(
        'A typical answer took 2.0, 2.0 and 2.0 seconds and used 90.0, 60.0 and 30.0 units.',
      );
    });

    it('does not claim a rise that the data does not show', () => {
      const files = [
        round('Round 1', numbers(4), [1], 10),
        round('Round 2', numbers(4), [1, 2], 10, 'Fix'),
      ];
      expect(rounds(context(files))!.title).toBe('Right answers, time and units, run after run');
    });

    it('says cheaper only when every full run used fewer units than the one before', () => {
      const files = [
        round('Round 1', numbers(4), [1, 2], 10),
        round('Round 2', numbers(4), [], 20, 'Fix'),
      ];
      expect(rounds(context(files))!.title).toBe('With all four questions: from 2 to 4 right');
    });

    it('counts the clean runs at the end against the runs before them', () => {
      const files = [
        round('Round 1', numbers(4), [1, 2], 10),
        round('Round 2', [1, 2], [], 10, 'Fix'),
        round('Round 3', numbers(4), [], 10, 'Fix'),
      ];
      expect(rounds(context(files))!.text).toContain(
        'The last two runs made no mistake: 6 of 6 answers right. The run before them got 2 of 4 right.',
      );
    });
  });

  describe('costs', () => {
    it('says that the fastest model is the most expensive one only when it is', () => {
      const cheapSlow = file('Slow', numbers(4), [], {}, 5);
      const dearFast = file('Fast', numbers(4), [1], {}, 1);
      dearFast.attempts = dearFast.attempts.map((a) => ({ ...a, units: 50 }));
      const found = costs(context([cheapSlow, dearFast]))!;
      expect(found.title).toBe('The fastest model is also the most expensive one');
      expect(found.text[0]).toBe(
        'An answer of Fast uses 50.0 units on average, one of Slow 10.0. That is 0.05 cents against 0.01 cents.',
      );
      expect(found.text[1]).toBe('At the price of Slow, one cent buys about 100 answers.');
      expect(
        costs(
          context([
            dearFast,
            { ...cheapSlow, attempts: cheapSlow.attempts.map((a) => ({ ...a, units: 80 })) },
          ]),
        ),
      ).toBeNull();
    });

    it('is not shown for rounds of one agent', () => {
      const same = { model: '@cf/lab/one' };
      expect(
        costs(
          context([
            file('Round 1', numbers(4), [], same, 5),
            file('Round 2', numbers(4), [], same, 1),
          ]),
        ),
      ).toBeNull();
    });

    it('adds up units and cents of all answers', () => {
      const files = [file('A', numbers(4)), file('B', [1, 2])];
      expect(totalCost(numbersOf(files))).toBe(
        'All 6 answers on this page together used 60 units of the AI models. That is 0.06 cents.',
      );
    });

    it('counts only the answers whose units are on record', () => {
      const website: ResultFile = {
        run: run('Dec 27, 15:40', { through: 'website' }),
        attempts: [attempt(1, true, { units: null, calls: null })],
      };
      expect(totalCost(numbersOf([file('A', numbers(4)), website]))).toBe(
        'The units are on record for 4 of the 5 answers on this page. Together they used 40 units of the AI models. That is 0.04 cents.',
      );
      expect(totalCost(numbersOf([website]))).toBe('');
    });

    it('says nothing about cost when nothing was recorded', () => {
      expect(totalCost(numbersOf([file('A', [1])], 0))).toBe('');
    });
  });
});
