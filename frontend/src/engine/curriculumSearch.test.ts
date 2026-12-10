import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FORMULAS } from '../data/formulas';
import { searchFormulas } from '../components/CurriculumView';

test('search intersects query with subject and grade filters', () => {
  const ids = (query: string, subject: 'all' | 'math' | 'physics', grade: number | 'all') =>
    searchFormulas(ALL_FORMULAS, query, subject, grade).map(card => card.id);
  assert.ok(ids('закон бойля', 'physics', 10).includes('p-mkt-16'));
  assert.ok(!ids('закон бойля', 'physics', 9).includes('p-mkt-16'));
  assert.ok(!ids('закон бойля', 'math', 10).includes('p-mkt-16'));
  assert.ok(ids('похідна квадратного кореня', 'math', 11).includes('m-der-3'));
  assert.ok(!ids('похідна квадратного кореня', 'physics', 11).includes('m-der-3'));
  assert.deepEqual(ids('not a catalog entry', 'all', 'all'), []);
});
