import { randomUUID } from 'node:crypto';
import catalog from '../../exams/shop-catalog.json' with { type: 'json' };
import { finish, readJson, sendJson, sendLines, startServer, type Mood, type PretendAgent } from './pretend-server.ts';

export interface ShopAnswerDraft {
  text: string;
  titles?: string[];
}

interface Question {
  question: string;
  history: { role: string; text: string; products?: string[] }[];
}

interface Options {
  /** What it says. It sees the cart and the products that were shown before, as titles. */
  answer: (question: string, seen: { cart: string[]; shown: string[] }) => ShopAnswerDraft;
  mood?: (question: string) => Mood;
  questionsPerDay?: number;
}

const getTitle = (id: string) => catalog.find((product) => product.id === id)!.title;

/** The shop sends the price before the discount. This one makes up a discount of 20 percent for everything. */
function describeProduct(title: string) {
  const { id, price } = catalog.find((product) => product.title === title)!;
  return { _id: id, title, thumbnail: '', price: Math.round(price / 0.8 * 100) / 100, discountPercentage: 20, rating: 4, reason: 'It fits.' };
}

const isValid = ({ question, history }: Question) => typeof question === 'string' && question.length >= 2 && question.length <= 500
  && Array.isArray(history) && history.every(({ role, text, products = [] }) => ['user', 'assistant'].includes(role) && text.length <= 700 && products.length <= 4);

/** Stands in for the API of ShopZone: demo login, a cart for every login, and the assistant with its daily limit */
export function startShop({ answer, mood = () => 'answers', questionsPerDay = 10 }: Options): Promise<PretendAgent> {
  const carts = new Map<string, string[]>();
  let asked = 0;

  return startServer(8791, async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 404, {});
    if (req.url === '/api/auth/demo') {
      const token = randomUUID();
      carts.set(token, []);
      return sendJson(res, 200, { success: true, message: 'Login successful', token });
    }
    const cart = carts.get(req.headers.authorization?.split(' ')[1] ?? '');
    if (!cart) return sendJson(res, 401, { success: false, message: 'No token provided' });
    const body = await readJson(req);
    if (req.url === '/api/cart') {
      cart.push(getTitle(String(body.productId)));
      return sendJson(res, 200, { success: true, data: [] });
    }
    if (req.url !== '/api/assistant') return sendJson(res, 404, {});

    const input = body as unknown as Question;
    if (!isValid(input)) return sendJson(res, 400, { success: false, message: '"question" is not valid' });
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
    if (asked === questionsPerDay) {
      await sendLines(res, [{ type: 'limit', text: `You have asked your ${questionsPerDay} questions for today. You can ask again tomorrow.` }]);
      return void res.end();
    }
    asked++;
    const left = questionsPerDay - asked;
    await sendLines(res, [{ type: 'step', text: 'Searching for “gifts” up to $50' }, { type: 'step', text: 'Comparing the reviews of 2 products' }]);
    const { text, titles = [] } = answer(input.question, { cart, shown: input.history.flatMap(({ products = [] }) => products.map(getTitle)) });
    await finish(res, mood(input.question), { type: 'answer', text, products: titles.map(describeProduct), left }, {
      usedUp: 'The assistant has answered all the questions it can for today. It is back tomorrow.',
      error: 'The assistant cannot answer right now. Please try again in a moment.',
    });
  }, (path) => path === '/api/assistant');
}
