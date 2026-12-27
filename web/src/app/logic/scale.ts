/** A round step for an axis: 1, 2 or 5 times a power of ten, so that about `count` steps reach `max` */
export function niceStep(max: number, count: number): number {
  const rough = max / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((factor) => factor * power >= rough) ?? 10;
  return step * power;
}

/** Axis values from 0 to the first round value that is not below `max` */
export function ticks(max: number, count: number): number[] {
  if (max <= 0) return [0];
  const step = niceStep(max, count);
  const result: number[] = [];
  for (let value = 0; value < max + step - 1e-9; value += step)
    result.push(Math.round(value * 1e6) / 1e6);
  return result;
}

/**
 * Marks on one line that would cover each other move up, lane by lane.
 * Takes positions in rising order and returns the lane of each, 0 at the bottom.
 */
export function lanes(positions: number[], width: number): number[] {
  const ends: number[] = [];
  return positions.map((position) => {
    let lane = ends.findIndex((end) => position - end >= width);
    if (lane === -1) lane = ends.length;
    ends[lane] = position;
    return lane;
  });
}
