import { findPlace, parseAddress, runKey, toAddress } from './address';
import { exam, file, run } from './testing';

describe('addresses', () => {
  const shop = exam(30);
  const files = [
    file('Gemma 4 26B', [1, 2, 3]),
    file('GLM 4.7 Flash', [1, 2, 3, 22]),
    file('gpt-oss 20B', [1, 2, 3, 22]),
  ];
  const place = (hash: string) =>
    findPlace(
      parseAddress(hash),
      [shop],
      () => files.map((f) => f.run),
      (r, q) => files.find((f) => f.run.id === r.id)!.attempts.some((a) => a.question === q.id),
    );

  it('names a run by its label in small letters', () => {
    expect(runKey(run('gpt-oss 20B'))).toBe('gpt-oss-20b');
    expect(runKey(run('GLM 4.7 Flash'))).toBe('glm-4.7-flash');
    expect(runKey(run('Round 3'))).toBe('round-3');
  });

  it('writes the address of an exam, a question and an answer', () => {
    expect(toAddress('shop')).toBe('#shop');
    expect(toAddress('shop', 22)).toBe('#shop/22');
    expect(toAddress('shop', 22, run('gpt-oss 20B'))).toBe('#shop/22/gpt-oss-20b');
  });

  it('reads an address back into its parts', () => {
    expect(parseAddress('#shop/22/gpt-oss-20b')).toEqual({
      exam: 'shop',
      number: 22,
      run: 'gpt-oss-20b',
    });
    expect(parseAddress('#visit')).toEqual({ exam: 'visit' });
    expect(parseAddress('')).toEqual({});
  });

  it('ignores a question number that is not a number', () => {
    expect(parseAddress('#shop/abc/x')).toEqual({ exam: 'shop', run: 'x' });
    expect(parseAddress('#shop/0')).toEqual({ exam: 'shop' });
  });

  it('opens the answer that an address names', () => {
    const found = place('#shop/22/gpt-oss-20b');
    expect(found?.question?.number).toBe(22);
    expect(found?.run?.label).toBe('gpt-oss 20B');
  });

  it('shows the first exam when the address is empty or names no exam', () => {
    expect(place('')?.exam.id).toBe('shop');
    expect(place('#nothing')?.exam.id).toBe('shop');
    expect(place('')?.question).toBeUndefined();
  });

  it('opens the first run that was asked when the address names no run or an unknown one', () => {
    expect(place('#shop/22')?.run?.label).toBe('GLM 4.7 Flash');
    expect(place('#shop/22/who')?.run?.label).toBe('GLM 4.7 Flash');
  });

  it('does not open a run on a question it was never asked', () => {
    expect(place('#shop/22/gemma-4-26b')?.run?.label).toBe('GLM 4.7 Flash');
  });

  it('closes the answer when the question does not exist', () => {
    expect(place('#shop/99/gpt-oss-20b')).toEqual({ exam: shop });
  });

  it('finds a run by the name of its model too', () => {
    expect(place('#shop/1/shop-gpt-oss-20b')?.run?.label).toBe('gpt-oss 20B');
  });

  it('has nothing to show without exams', () => {
    expect(
      findPlace(
        {},
        [],
        () => [],
        () => false,
      ),
    ).toBeNull();
  });
});
