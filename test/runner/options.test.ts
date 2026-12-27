import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readOptions } from '../../runner/options.ts';

const getIds = (...args: string[]) => readOptions(args).questions.map(({ id }) => id);

test('without anything else, the whole exam goes to the live website', () => {
  assert.equal(getIds('shop').length, 30);
  assert.equal(readOptions(['shop']).address, 'https://shopzone-wine.vercel.app');
  assert.equal(readOptions(['visit']).address, 'https://visit-prep-mu.vercel.app');
});

test('the questions can be chosen', () => {
  assert.equal(getIds('shop', '--quick').length, 6);
  assert.deepEqual(getIds('shop', '--only', 'shop-08, shop-07'), ['shop-07', 'shop-08']);
});

test('empty texts count as not given, because the workflow passes on what people left empty', () => {
  const { label, change, address } = readOptions(['visit', '--label', ' ', '--change', '', '--at', 'http://localhost:4100/']);
  assert.deepEqual([label, change, address], [undefined, undefined, 'http://localhost:4100']);
});

test('a typing mistake is explained before anything is asked', () => {
  assert.throws(() => readOptions([]), /Say which exam: shop or visit/);
  assert.throws(() => readOptions(['shop', '--only', 'shop-07,shop-77']), /has no question shop-77/);
  assert.throws(() => readOptions(['shop', '--at', 'localhost']), /is not an address/);
  assert.throws(() => readOptions(['shop', '--fast']), /Unknown option/);
});
