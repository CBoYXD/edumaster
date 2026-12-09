import type { FormulaItem, FormulaSeed } from '../../types/curriculum';
import { TOPIC_MAP } from '../topics';

import mathAlgebra79 from './math_algebra_7_9.json';
import mathTrigLogComb from './math_trig_log_comb.json';
import mathCalculus from './math_calculus.json';
import mathGeometry from './math_geometry.json';
import mathVectorsStereo from './math_vectors_stereo.json';
import physicsMechanics from './physics_mechanics.json';
import physicsThermoElectroQuantum from './physics_thermo_electro_quantum.json';
import extraCurriculumDeep from './extra_curriculum_deep.json';

const RAW_SEEDS: FormulaSeed[] = [
  ...(mathAlgebra79 as FormulaSeed[]),
  ...(mathTrigLogComb as FormulaSeed[]),
  ...(mathCalculus as FormulaSeed[]),
  ...(mathGeometry as FormulaSeed[]),
  ...(mathVectorsStereo as FormulaSeed[]),
  ...(physicsMechanics as FormulaSeed[]),
  ...(physicsThermoElectroQuantum as FormulaSeed[]),
  ...(extraCurriculumDeep as FormulaSeed[]),
];

export const ALL_FORMULAS: FormulaItem[] = RAW_SEEDS.map((seed) => {
  const topic = TOPIC_MAP[seed.topicId];
  return {
    ...seed,
    branch: topic ? topic.branch : 'Загальний курс',
    topicTitle: topic ? topic.title : seed.topicId,
  };
});

export const FORMULA_MAP: Record<string, FormulaItem> = Object.fromEntries(
  ALL_FORMULAS.map((f) => [f.id, f]),
);

export function getFormulasByTopics(topicIds: string[]): FormulaItem[] {
  if (!topicIds.length) return ALL_FORMULAS;
  const set = new Set(topicIds);
  return ALL_FORMULAS.filter((f) => set.has(f.topicId));
}

export function getTopicFormulaCount(topicId: string): number {
  return ALL_FORMULAS.filter((f) => f.topicId === topicId).length;
}
