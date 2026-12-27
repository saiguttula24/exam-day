import type { Question } from '../contract.ts';
import { getShopSetup, type ShopSetup } from '../exams/shop.ts';
import { findProduct, type ShopAnswer } from '../exams/shop-rules.ts';
import { follow, post } from './request.ts';
import type { Reply } from './run-exam.ts';

interface ShopEvent {
  type: 'answer';
  text: string;
  /** The price is the one before the discount. */
  products: { title: string; price: number; discountPercentage: number; reason: string }[];
}

const toIds = (titles: string[]) => titles.map((title) => findProduct(title).id);

/** The question before, the way the shop's website sends it along */
const writeHistory = ({ before }: ShopSetup) => (before ? [
  { role: 'user', text: before.question },
  { role: 'assistant', text: 'Here is what I found.', products: toIds(before.products) },
] : []);

/** What the visitor pays, rounded the same way as in the shop */
const getPrice = (price: number, discountPercentage: number) => Math.round(price * (100 - discountPercentage)) / 100;

export async function askShop({ id, text }: Question, address: string): Promise<Reply> {
  const setup = getShopSetup(id);
  // Every login gets a cart of its own, so no question sees what another one has put in.
  const { token } = await (await post(`${address}/api/auth/demo`)).json() as { token: string };
  for (const productId of toIds(setup.cart ?? [])) await post(`${address}/api/cart`, { productId }, token);

  const start = Date.now();
  const { steps, last } = await follow<ShopEvent>(await post(`${address}/api/assistant`, { question: text, history: writeHistory(setup) }, token), 'answer');
  const seconds = (Date.now() - start) / 1000;
  const products = last.products.map(({ title, price, discountPercentage, reason }) => ({ title, price: getPrice(price, discountPercentage), reason }));
  const answer: ShopAnswer = { kind: 'products', message: last.text, products };
  return { at: new Date(start).toISOString(), seconds, steps, answer, marked: answer, model: '' };
}
