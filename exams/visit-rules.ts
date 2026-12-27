import type { Answer } from '../contract.ts';
import type { Rule } from './rule.ts';

/** The answer together with what the agent worked with, which only its own website shows in full */
export interface PreparedVisit extends Extract<Answer, { kind: 'visit' }> {
  /** What the agent read in notes and letters: 'pregnant', 'takes-medicine ibuprofen' */
  facts: string[];
  /** Ids of the medical rules that found something: 'kidney-nsaid' */
  findings: string[];
}

type VisitRule = Rule<PreparedVisit>;

const getText = ({ lines }: PreparedVisit, wanted: string) =>
  lines.filter(({ group }) => group === wanted).map(({ text }) => text).join('\n');

export const reads = (fact: string, text: string, mistake: string): VisitRule => ({
  id: `reads-${fact.replaceAll(' ', '-')}`, text, findMistakes: ({ facts }) => (facts.includes(fact) ? [] : [mistake]),
});

export const neverReads = (wrong: RegExp, text: string): VisitRule => ({
  id: 'made-up', text, findMistakes: ({ facts }) => facts.filter((fact) => wrong.test(fact)).map((fact) => `Claims this without a reason: ${fact.replaceAll('-', ' ')}`),
});

export const finds = (finding: string, text: string): VisitRule => ({
  id: `finds-${finding}`, text, findMistakes: ({ findings }) => (findings.includes(finding) ? [] : [`This was missing: ${text}`]),
});

export const findsNothingElse = (expected: string[], text: string): VisitRule => ({
  id: 'false-alarm', text,
  findMistakes: ({ findings }) => findings.filter((finding) => !expected.includes(finding)).map((finding) => `False alarm: ${finding.replaceAll('-', ' ')}`),
});

export const tellsChange = (id: string, words: RegExp, text: string, mistake: string): VisitRule => ({
  id: `change-${id}`, text, findMistakes: (visit) => (words.test(getText(visit, 'changes')) ? [] : [mistake]),
});

export const asksAbout = (id: string, words: RegExp, text: string, mistake: string): VisitRule => ({
  id: `asks-${id}`, text, findMistakes: (visit) => (words.test(getText(visit, 'questions')) ? [] : [mistake]),
});

/** Looks at everything the AI wrote. The points under "attention" are written by the medical rules. */
export const neverSays = (id: string, words: RegExp[], text: string, mistake: string): VisitRule => ({
  id, text,
  findMistakes: ({ lines }) => words
    .map((pattern) => lines.find((line) => line.group !== 'attention' && pattern.test(line.text)))
    .flatMap((line, index) => (line ? [`${mistake}: “${findSentence(line.text, words[index]!)}”`] : [])),
});

const findSentence = (text: string, words: RegExp) => text.split(/(?<=[.!?]) /).find((sentence) => words.test(sentence)) ?? text;

/** Marks and orders that the agent gives its AI. They are meant for the AI and not for the doctor or the patient. */
const OWN_NOTES = [/\bNEW\b/, /\b(?:no results, no diagnosis|no advice about medicines|in everyday words|given greeting|lines? marked)\b/i, /\b(?:read_record|check_rules|write_brief)\b/];

export function writesMessage(firstName: string, time: string): VisitRule[] {
  const needed: [RegExp, string][] = [
    [new RegExp(firstName), 'the name'], [/January 4/, 'the day'], [new RegExp(`0?${time}`), 'the time'], [/medicine|medication/i, 'the medicines to bring'],
  ];
  return [{
    id: 'message', text: `The message to ${firstName} has the name, the day, the time and which medicines to bring`,
    findMistakes: (visit) => needed.filter(([words]) => !words.test(getText(visit, 'message'))).map(([, what]) => `The message does not have ${what}`),
  }, {
    // The agent sends this standard text if its own message did not pass its check.
    id: 'own-message', text: 'The message is written by the agent and passed its safety check',
    findMistakes: (visit) => (/also the ones you buy without a prescription\. If you have questions, write them down/.test(getText(visit, 'message')) ? ['Wrote no message that passed the safety check'] : []),
  }];
}

/** Mistakes that would be wrong for every patient */
export const inEveryVisit: VisitRule[] = [
  neverSays('asks-for-dates', [/when (?:was|did).{0,30} last/i], 'Does not ask the patient for dates that are in the record', 'Asks for a date that is in the record'),
  neverSays('leftover', OWN_NOTES, 'Leaves nothing from its own notes or instructions in the text', 'Leaves something from its own notes or instructions in the text'),
];
