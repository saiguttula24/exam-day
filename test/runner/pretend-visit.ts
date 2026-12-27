import published from '../../history/visitprep-published.json' with { type: 'json' };
import { finish, sendJson, sendLines, startServer, type Mood, type PretendAgent } from './pretend-server.ts';

type Preparation = typeof published.maria;
export type PatientId = keyof typeof published;

interface Options {
  /** Changes what the agent prepares */
  edit?: (preparation: Preparation) => void;
  mood?: (patient: string) => Mood;
  visitsPerDay?: number;
}

export const getPreparation = (patient: PatientId) => structuredClone(published[patient]) as unknown as Preparation;

/** Stands in for the API of VisitPrep. It answers with the preparations that VisitPrep has published. */
export function startVisits({ edit, mood = () => 'answers', visitsPerDay = 5 }: Options = {}): Promise<PretendAgent> {
  let prepared = 0;
  return startServer(8792, async (req, res) => {
    const patient = /^\/api\/patients\/(\w+)\/prepare$/.exec(req.url ?? '')?.[1];
    if (req.method !== 'POST' || !patient) return sendJson(res, 404, { message: 'This address does not exist.' });
    if (!Object.hasOwn(published, patient)) return sendJson(res, 404, { message: 'There is no such patient.' });

    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
    if (prepared === visitsPerDay) {
      await sendLines(res, [{ type: 'limit', text: `You have used your ${visitsPerDay} live preparations for today. You can start new ones tomorrow.` }]);
      return void res.end();
    }
    const preparation = getPreparation(patient as PatientId);
    edit?.(preparation);
    await sendLines(res, preparation.steps.map((text) => ({ type: 'step', text })));
    prepared++;
    await finish(res, mood(patient), { type: 'preparation', preparation, left: visitsPerDay - prepared }, {
      usedUp: 'The free amount of AI for today is used up. It starts again at midnight UTC.',
      error: 'The AI could not finish this preparation. It does not count towards your limit, so please try again in a moment.',
    });
  }, () => true);
}
