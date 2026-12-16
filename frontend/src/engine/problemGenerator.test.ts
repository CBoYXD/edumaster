import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';

import {
  CORE_FORMULAS,
  CORE_TOPIC_IDS,
  CORE_TOPICS,
  EXCLUDED_TOPIC_IDS,
} from '../data/curatedCatalog';
import { createRng } from './prng';
import {
  generateProblemTasks,
  PROBLEM_TEMPLATES,
  specToGameTask,
} from './problemGenerator';
import { generateSessionTasks } from './taskGenerator';

test('curated core catalog removes junk topics, trig table lookups, SI prefix spam, and leaked IDs', () => {
  assert.ok(CORE_FORMULAS.length >= 450 && CORE_FORMULAS.length <= 510, `got ${CORE_FORMULAS.length}`);
  assert.equal(CORE_TOPICS.length, 31);

  for (const excluded of EXCLUDED_TOPIC_IDS) {
    assert.ok(!CORE_TOPIC_IDS.includes(excluded), `excluded topic leaked: ${excluded}`);
  }

  for (const f of CORE_FORMULAS) {
    assert.ok(!f.id.startsWith('m-trig-t'), `trig table card leaked: ${f.id}`);
    assert.ok(!/m-[a-z]+-\d+/.test(f.intuition), `leaked internal ID in intuition: ${f.id}`);
  }
});

test('every single core topic has at least one procedural problem template', () => {
  const covered = new Set(PROBLEM_TEMPLATES.map((t) => t.topicId));
  for (const topicId of CORE_TOPIC_IDS) {
    assert.ok(covered.has(topicId), `Missing procedural problem template for ${topicId}`);
  }
});

test('every procedural problem template renders valid KaTeX and unique options across seeds', () => {
  for (const tpl of PROBLEM_TEMPLATES) {
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      for (const seed of [1, 17, 73, 211]) {
        const rng = createRng(seed);
        const spec = tpl.build(rng, diff);
        const task = specToGameTask(spec, rng, 0);

        assert.equal(task.topicId, tpl.topicId, tpl.id);
        assert.ok(task.questionText.trim().length > 0, tpl.id);
        assert.ok(task.explanation.trim().length > 0, tpl.id);

        if (task.lhsLatex) {
          assert.doesNotThrow(
            () => katex.renderToString(task.lhsLatex!, { throwOnError: true, strict: false }),
            `${tpl.id}: ${task.lhsLatex}`,
          );
        }
        if (task.numericPromptLatex) {
          assert.doesNotThrow(
            () =>
              katex.renderToString(task.numericPromptLatex!, {
                throwOnError: true,
                strict: false,
              }),
            `${tpl.id}: ${task.numericPromptLatex}`,
          );
        }

        if (task.kind === 'terminal_ddos') {
          assert.ok(task.expectedNumeric && task.expectedNumeric.trim().length > 0, tpl.id);
        } else {
          assert.ok(task.options && task.options.length === 4, `${tpl.id}: 4 options expected`);
          const labels = task.options.map((o) => o.label);
          assert.equal(new Set(labels).size, 4, `${tpl.id}: duplicate option labels ${labels.join(' | ')}`);
          assert.equal(
            task.options.filter((o) => o.id === task.correctOptionId).length,
            1,
            `${tpl.id}: exactly one correct option`,
          );
          for (const opt of task.options) {
            if (opt.isLatex) {
              assert.doesNotThrow(
                () => katex.renderToString(opt.label, { throwOnError: true, strict: false }),
                `${tpl.id}: option ${opt.label}`,
              );
            }
          }
        }
      }
    }
  }
});

test('practice sessions generate fresh numbers per seed for any chosen topic', () => {
  const a = generateSessionTasks({
    world: 'classic',
    sessionType: 'practice',
    topicIds: ['alg-quad'],
    srs: {},
    seed: 101,
    count: 8,
  });
  const b = generateSessionTasks({
    world: 'classic',
    sessionType: 'practice',
    topicIds: ['alg-quad'],
    srs: {},
    seed: 202,
    count: 8,
  });
  assert.equal(a.length, 8);
  assert.equal(b.length, 8);
  assert.notDeepEqual(
    a.map((t) => t.lhsLatex ?? t.numericPromptLatex),
    b.map((t) => t.lhsLatex ?? t.numericPromptLatex),
  );

  const full = generateProblemTasks({ topicIds: [], seed: 42, count: 12 });
  assert.equal(full.length, 12);
});
