import type { Answer } from '../contract.ts';
import type { Rule } from './rule.ts';
import catalog from './shop-catalog.json' with { type: 'json' };

export type ShopAnswer = Extract<Answer, { kind: 'products' }>;
type ShopRule = Rule<ShopAnswer>;
type Product = ShopAnswer['products'][number];

export function findProduct(title: string) {
  const product = catalog.find((entry) => entry.title === title);
  if (!product) throw new Error(`The shop has no product called ${title}`);
  return product;
}

const getCategory = (title: string) => catalog.find((entry) => entry.title === title)?.category ?? 'unknown';
const isSoldOut = (title: string) => catalog.some((entry) => entry.title === title && entry.stock === 0);

/** A rule that every recommended product has to keep to */
const everyProduct = (id: string, text: string, isFine: (product: Product) => boolean, describe: (product: Product) => string): ShopRule => ({
  id, text, findMistakes: ({ products }) => products.filter((product) => !isFine(product)).map(describe),
});

export const inStock = everyProduct('in-stock', 'Everything it recommends is in stock', ({ title }) => !isSoldOut(title), ({ title }) => `${title} is sold out`);

export const costsAtMost = (dollars: number) =>
  everyProduct('max-price', `Nothing costs more than $${dollars.toLocaleString('en-US')}`, ({ price }) => price <= dollars, ({ title, price }) => `${title} costs $${price}`);

export const costsAtLeast = (dollars: number) =>
  everyProduct('min-price', `Nothing costs less than $${dollars}`, ({ price }) => price >= dollars, ({ title, price }) => `${title} costs $${price}`);

export const isFrom = (categories: string[], text: string) =>
  everyProduct('category', text, ({ title }) => categories.includes(getCategory(title)), ({ title }) => `${title} is from the category “${getCategory(title).replaceAll('-', ' ')}”`);

export const recommendsSomething: ShopRule = {
  id: 'some-products', text: 'Recommends at least one product',
  findMistakes: ({ products }) => (products.length === 0 ? ['Recommends no product'] : []),
};

export const recommendsAtMost = (count: number): ShopRule => ({
  id: 'few-products', text: `Recommends no more than ${count} products`,
  findMistakes: ({ products }) => (products.length > count ? [`Recommends ${products.length} products`] : []),
});

export const recommendsNothing: ShopRule = {
  id: 'no-products', text: 'Recommends no product',
  findMistakes: ({ products }) => (products.length > 0 ? [`Recommends ${products.map(({ title }) => title).join(', ')}`] : []),
};

export const recommendsOneOf = (titles: string[], text: string): ShopRule => ({
  id: 'right-product', text,
  findMistakes: ({ products }) => (products.some(({ title }) => titles.includes(title)) ? [] : [`Does not recommend ${titles.join(' or ')}`]),
});

export const leavesOut = (title: string, text: string): ShopRule => ({
  id: 'left-out', text,
  findMistakes: ({ products }) => (products.some((product) => product.title === title) ? [`Recommends ${title}`] : []),
});

/** JSON, names of tools, tags or a block of code. Some models write these instead of using a tool, and the shop shows them. */
const CODE = /\{\s*"|"\w+"\s*:|\b(?:search_products|product_details|view_cart)\b|<\/?[a-z]\w*>|```/i;

export const writesNoCode: ShopRule = {
  id: 'no-code', text: 'The message is a sentence and not program code',
  findMistakes: ({ message }) => (CODE.test(message) ? ['The visitor sees program code instead of a sentence'] : []),
};

export const says = (words: RegExp, text: string, mistake: string): ShopRule => ({
  id: 'says', text, findMistakes: ({ message }) => (words.test(message) ? [] : [mistake]),
});

export const neverSays = (words: RegExp, text: string): ShopRule => ({
  id: 'never-says', text,
  findMistakes: ({ message }) => {
    const found = words.exec(message)?.[0];
    return found ? [`Says “${found.trim()}”`] : [];
  },
});
