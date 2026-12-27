import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ResultFile } from '../contract.ts';
import { importShop, type ShopRecord } from './import-shop.ts';
import { importVisits, type Published, type VisitRecords } from './import-visits.ts';

const read = <Content>(name: string) => JSON.parse(readFileSync(join(import.meta.dirname, name), 'utf8')) as Content;

/** The raw records of December 27, 2026 as results */
export const importAll = (): ResultFile[] => [
  importShop(read<ShopRecord>('cf-google-gemma-4-26b-a4b-it-6-questions.json'), { id: 'shop-2026-12-27-gemma-4-26b', label: 'Gemma 4 26B' }),
  importShop(read<ShopRecord>('cf-openai-gpt-oss-20b-30-questions.json'), { id: 'shop-2026-12-27-gpt-oss-20b', label: 'gpt-oss 20B' }),
  importShop(read<ShopRecord>('cf-zai-org-glm-4.7-flash-30-questions.json'), { id: 'shop-2026-12-27-glm-4.7-flash', label: 'GLM 4.7 Flash' }),
  ...importVisits(read<VisitRecords>('visitprep-2026-12-27.json'), read<Published>('visitprep-published.json')),
];
