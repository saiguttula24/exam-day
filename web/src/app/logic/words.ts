const WORDS = [
  'no',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const oneDecimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const twoDigits = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 });
const lists = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const days = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

/** 'one question', '8 questions' are built from this: plural(8, 'question') */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${number.format(count)} ${count === 1 ? one : many}`;
}

/** Small counts read better as words: 'two agents', 'Three models' */
export function countWord(count: number): string {
  return WORDS[count] ?? number.format(count);
}

export function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function scoreWords(right: number, asked: number): string {
  return `${number.format(right)} of ${number.format(asked)}`;
}

export function seconds(value: number): string {
  return `${oneDecimal.format(value)} s`;
}

export function units(value: number | null): string {
  return value === null ? 'not recorded' : plural(Math.round(value * 10) / 10, 'unit');
}

export function calls(value: number | null): string {
  return value === null ? 'not recorded' : plural(value, 'call');
}

/** Parts of a cent need two digits that count: 0.081 becomes '0.081 cents', 1 becomes '1 cent' */
export function cents(value: number | null): string {
  if (value === null) return 'not recorded';
  const text = twoDigits.format(value);
  return `${text} ${text === '1' ? 'cent' : 'cents'}`;
}

export function times(count: number): string {
  if (count === 1) return 'once';
  if (count === 2) return 'twice';
  return `${countWord(count)} times`;
}

export function list(items: string[]): string {
  return lists.format(items);
}

export function day(iso: string): string {
  return days.format(new Date(iso));
}

/** The days of some moments, in order: '27 December 2026 and 2 January 2027', from three on '5 days from … to …' */
export function daysOf(moments: string[]): string {
  const all = [...new Set([...moments].sort().map(day))];
  return all.length > 2
    ? `${countWord(all.length)} days from ${all[0]} to ${all.at(-1)}`
    : list(all);
}

export function time(iso: string): string {
  return `${clock.format(new Date(iso))} UTC`;
}
