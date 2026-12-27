import type { Answer, Attempt, Question } from '../contract.ts';
import { mark, type PreparedVisit, type ShopAnswer } from '../exams/index.ts';
import { NoAnswer } from './request.ts';

export interface Reply {
  at: string;
  seconds: number;
  steps: string[];
  answer: Answer;
  /** The answer with everything the marking looks at */
  marked: ShopAnswer | PreparedVisit;
  /** Empty if the agent does not tell */
  model: string;
}

export interface Sitting {
  questions: Question[];
  ask: (question: Question) => Promise<Reply>;
  atTheSameTime: number;
  onAnswer: (attempt: Attempt, question: Question, model: string) => void;
  onNoAnswer: (question: Question, reason: string) => void;
}

/** After this many outages the agent is left alone. */
const MOST_OUTAGES = 2;

const toAttempt = (question: Question, { at, seconds, steps, answer, marked }: Reply): Attempt => {
  const mistakes = mark(question, marked);
  // Visitors are not told what an answer costs, so units and calls stay unknown.
  return { question: question.id, at, passed: mistakes.length === 0, mistakes, seconds, units: null, calls: null, steps, answer };
};

/** Asks all questions in their order. Returns those that have no answer. */
export async function runExam({ questions, ask, atTheSameTime, onAnswer, onNoAnswer }: Sitting): Promise<Question[]> {
  const waiting = [...questions], open: Question[] = [];
  let outages = 0, isOver = false;

  const askOne = async (question: Question) => {
    try {
      const reply = await ask(question);
      onAnswer(toAttempt(question, reply), question, reply.model);
    } catch (error) {
      if (!(error instanceof NoAnswer)) throw error;
      open.push(question);
      if (error.endsExam || ++outages === MOST_OUTAGES) isOver = true;
      onNoAnswer(question, error.message);
    }
  };
  const askNext = async (): Promise<void> => {
    const question = isOver ? undefined : waiting.shift();
    if (!question) return;
    await askOne(question);
    await askNext();
  };
  await Promise.all(Array.from({ length: atTheSameTime }, askNext));
  return questions.filter((question) => open.includes(question) || waiting.includes(question));
}
