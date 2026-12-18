import assert from 'node:assert/strict';
import test from 'node:test';
import { volumeProblem } from './volumeProblem';

test('each solid has four distinct options, one precise answer and proportional dimensions', () => {
  for (let seed = 0; seed < 100; seed++) {
    for (let i = 0; i < 8; i++) {
      const task = volumeProblem(i, seed);
      const { shape, size: r, height: h, options, answer } = task;
      assert.equal(h, 2 * r);
      assert.equal(options.length, 4);
      assert.equal(new Set(options).size, 4);
      assert.equal(
        options[answer],
        [String(r * r * r), (r * r * h) / 3 + 'π', (4 * r * r * r) / 3 + 'π', r * r * h + 'π'][
          shape
        ],
      );
      assert.deepEqual(volumeProblem(i, seed), task);
    }
  }
});
