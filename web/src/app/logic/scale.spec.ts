import { lanes, niceStep, ticks } from './scale';

describe('the axis', () => {
  it('steps in round values', () => {
    expect(niceStep(41.3, 5)).toBe(10);
    expect(niceStep(7.2, 4)).toBe(2);
    expect(niceStep(0.9, 5)).toBe(0.2);
  });

  it('starts at zero and ends at the first round value that holds the largest one', () => {
    expect(ticks(41.3, 5)).toEqual([0, 10, 20, 30, 40, 50]);
    expect(ticks(40, 4)).toEqual([0, 10, 20, 30, 40]);
    expect(ticks(0, 4)).toEqual([0]);
  });

  it('has no rounding dust in small steps', () => {
    expect(ticks(0.9, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });
});

describe('ovals on one line', () => {
  it('stay in the bottom lane when they are far enough apart', () => {
    expect(lanes([0, 20, 40], 20)).toEqual([0, 0, 0]);
  });

  it('move up a lane when they would cover each other', () => {
    expect(lanes([0, 5, 10, 22], 20)).toEqual([0, 1, 2, 0]);
  });
});
