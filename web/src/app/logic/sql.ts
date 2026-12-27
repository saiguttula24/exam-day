export interface SqlPart {
  kind: 'word' | 'comment' | 'text' | 'plain';
  text: string;
}

const WORDS = new Set(
  'select from where group by order having as and or not in on join left right inner outer full cross using with window partition over union all distinct limit offset asc desc case when then else end is null between like array settings format any global prewhere final interval rows range unbounded preceding following current row true false'.split(
    ' ',
  ),
);

const PATTERN = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.)*')|([A-Za-z_][A-Za-z0-9_]*)|(\s+|.)/g;

/** Splits SQL into parts for a light coloring: the words of the language, comments, quoted text, the rest */
export function sqlParts(sql: string): SqlPart[] {
  const parts: SqlPart[] = [];
  const add = (kind: SqlPart['kind'], text: string): void => {
    const last = parts.at(-1);
    if (last?.kind === kind && kind === 'plain') last.text += text;
    else parts.push({ kind, text });
  };
  for (const [, comment, quoted, word, other] of sql.matchAll(PATTERN)) {
    if (comment) add('comment', comment);
    else if (quoted) add('text', quoted);
    else if (word) add(WORDS.has(word.toLowerCase()) ? 'word' : 'plain', word);
    else add('plain', other ?? '');
  }
  return parts;
}
