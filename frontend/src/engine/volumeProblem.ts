import { createRng } from './prng';

/** The models of revolution have height twice the radius. The answer keeps π symbolic. */
export function volumeProblem(round: number, seed = 0) {
  const rng = createRng(seed + round * 179);
  const shape = (seed + round) % 4;
  const size =
    round === 0 && seed === 0
      ? 4
      : shape === 1 || shape === 2
        ? rng.pick([3, 6, 9])
        : rng.int(2, 8);
  const height = 2 * size;
  const unit = shape === 0 ? '' : 'π';
  const measure =
    shape === 0
      ? `Ребро a = ${size} см`
      : `Радіус r = ${size} см` + (shape === 2 ? '' : `, висота h = ${height} см`);
  const volume = [size ** 3, (size ** 2 * height) / 3, (4 * size ** 3) / 3, size ** 2 * height][
    shape
  ];
  // Keep one correct answer even when two common mistakes give the same number.
  const candidates = [
    size ** 2,
    6 * size ** 2,
    size ** 3,
    2 * size ** 3,
    3 * size ** 2,
    4 * size ** 2,
    volume * 2,
  ];
  const distractors = rng
    .shuffle(Array.from(new Set(candidates)).filter((x) => x !== volume))
    .slice(0, 3);
  const values = rng.shuffle([volume, ...distractors]);
  return {
    shape,
    size,
    height,
    measure,
    options: values.map((v) => v + unit),
    answer: values.indexOf(volume),
  };
}
