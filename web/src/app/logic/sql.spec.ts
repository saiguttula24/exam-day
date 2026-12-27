import { sqlParts } from './sql';

describe('SQL coloring', () => {
  it('gives back exactly the text it was given', () => {
    const sql =
      "-- Which checks fail?\nSELECT check, count() AS times\nFROM mistakes\nWHERE exam = 'shop' /* all */\nORDER BY times DESC";
    expect(
      sqlParts(sql)
        .map((part) => part.text)
        .join(''),
    ).toBe(sql);
  });

  it('knows the words of the language in capital and small letters', () => {
    const words = sqlParts('select a From b').filter((part) => part.kind === 'word');
    expect(words.map((part) => part.text)).toEqual(['select', 'From']);
  });

  it('does not color a column that only starts like a word of the language', () => {
    expect(sqlParts('ordered')).toEqual([{ kind: 'plain', text: 'ordered' }]);
  });

  it('keeps comments and quoted text whole, with the words inside them', () => {
    const parts = sqlParts("-- select all\nWHERE a = 'from here'");
    expect(parts[0]).toEqual({ kind: 'comment', text: '-- select all' });
    expect(parts.find((part) => part.kind === 'text')?.text).toBe("'from here'");
    expect(parts.filter((part) => part.kind === 'word').map((part) => part.text)).toEqual([
      'WHERE',
    ]);
  });
});
