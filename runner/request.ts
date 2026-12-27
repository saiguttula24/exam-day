/** There is no answer to mark: a limit, an outage or a lost connection. This says nothing about how good the agent is. */
export class NoAnswer extends Error {
  constructor(message: string, readonly endsExam = false) {
    super(message);
  }
}

/** The agents stop by themselves after four minutes. */
const LONGEST_WAIT = 5 * 60 * 1000;

type AgentEvent = { type: 'step' | 'limit' | 'used-up' | 'error'; text: string };

export async function post(address: string, body?: object, token?: string): Promise<Response> {
  const headers = { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) };
  const response = await fetch(address, { method: 'POST', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(LONGEST_WAIT) })
    .catch(() => { throw new NoAnswer(`${new URL(address).host} cannot be reached`); });
  if (response.ok) return response;
  const { message } = await response.json().catch(() => ({})) as { message?: string };
  throw new NoAnswer(message ?? `${new URL(address).host} answered with status ${response.status}`);
}

/** Both agents answer with one JSON object per line. A line can arrive in several pieces. */
async function* readLines(response: Response): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const chunk of response.body ?? []) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
    rest = lines.pop()!;
    yield* lines;
  }
  yield rest;
}

/** Follows the agent until its last event, which has the given type. */
export async function follow<Last extends { type: string }>(response: Response, type: Last['type']): Promise<{ steps: string[]; last: Last }> {
  const steps: string[] = [];
  try {
    for await (const line of readLines(response)) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as AgentEvent | Last;
      if (event.type === type) return { steps, last: event as Last };
      const { type: kind, text } = event as AgentEvent;
      if (kind !== 'step') throw new NoAnswer(text, kind !== 'error');
      steps.push(text);
    }
  } catch (error) {
    if (error instanceof NoAnswer) throw error;
  }
  throw new NoAnswer('The connection was lost before the answer was complete');
}
