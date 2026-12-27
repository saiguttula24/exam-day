import { once } from 'node:events';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';

/** How a pretend agent behaves, for one question */
export type Mood = 'answers' | 'is slow' | 'reports an error' | 'is used up' | 'hangs up';

export interface PretendAgent extends AsyncDisposable {
  address: string;
  /** The most questions that were open at the same time */
  mostAtOnce: () => number;
}

/** Sends the bytes in small pieces, so that lines and even letters are torn apart */
export async function sendLines(res: ServerResponse, events: object[]): Promise<void> {
  const bytes = Buffer.from(events.map((event) => `${JSON.stringify(event)}\n`).join(''));
  for (let start = 0; start < bytes.length; start += 97) {
    res.write(bytes.subarray(start, start + 97));
    await wait(0);
  }
}

export const sendJson = (res: ServerResponse, status: number, body: object): void => {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
};

export async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let text = '';
  for await (const chunk of req) text += chunk;
  return text ? JSON.parse(text) : {};
}

export async function startServer(port: number, answer: (req: IncomingMessage, res: ServerResponse) => Promise<void>, isQuestion: (path: string) => boolean): Promise<PretendAgent> {
  let open = 0, most = 0;
  const server = createServer(async (req, res) => {
    const counts = isQuestion(req.url ?? '');
    if (counts) most = Math.max(most, ++open);
    // The next test starts another server at the same address, so no connection may stay open.
    res.setHeader('Connection', 'close');
    await answer(req, res);
    if (counts) open--;
  }).listen(port, '127.0.0.1');
  await once(server, 'listening');
  return {
    address: `http://127.0.0.1:${port}`,
    mostAtOnce: () => most,
    [Symbol.asyncDispose]: async () => {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}

/** The end of an answer, the way both agents write it */
export async function finish(res: ServerResponse, mood: Mood, last: object, texts: { usedUp: string; error: string }): Promise<void> {
  if (mood === 'hangs up') return void res.destroy();
  if (mood === 'is slow') await wait(200);
  await sendLines(res, [mood === 'is used up' ? { type: 'used-up', text: texts.usedUp } : mood === 'reports an error' ? { type: 'error', text: texts.error } : last]);
  res.end();
}
