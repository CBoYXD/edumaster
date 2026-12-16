import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_FORMULAS } from '../data/formulas';
import { TOPICS, ALL_TOPIC_IDS } from '../data/topics';
import { createRng } from './prng';
import {
  calculateOnlineRatingDelta,
  calculateSessionScore,
  calculateTaskScore,
  getComboMultiplier,
  getRatingTier,
  summarizeAnswerEvents,
} from './scoring';
import { getTopicMastery, updateSrsRecord } from './srs';
import { generateMentalMath, isNumericMatch } from './mentalMath';
import { generateSessionTasks } from './taskGenerator';
import {
  createBombHardware,
  createInitialTower,
  createTerminalNetwork,
  createTreasureVaultItems,
  createTreasureWave,
  evaluateAlchemistSynthesis,
  evaluateReactorStabilize,
  evaluateSapperSwitches,
  evaluateSapperWireCut,
  evaluateTerminalCommand,
  evaluateTerminalPuzzle,
  evaluateTowerDrop,
  generateAlchemistPuzzle,
  generateAlchemistReactor,
  generateBureauBoardChallenge,
  generateSapperChallenge,
  generateTerminalChallenge,
  pickTreasureTroveItem,
  TREASURE_TROVE_DIFFICULTY,
  generateTerminalPuzzle,
  resolveCorrectWireIndex,
  scoreTreasureCatch,
  type WireSpec,
} from './modeActions';

test('JSON formula catalog covers all 29 curriculum topics with unique IDs and valid Ukrainian data', () => {
  assert.ok(ALL_FORMULAS.length >= 165, `Expected large formula bank, got ${ALL_FORMULAS.length}`);

  const ids = new Set<string>();
  const topicCounts = new Map<string, number>();

  for (const f of ALL_FORMULAS) {
    assert.ok(!ids.has(f.id), `Duplicate formula id: ${f.id}`);
    ids.add(f.id);
    assert.ok(f.latex.trim().length > 0, `Empty latex on ${f.id}`);
    assert.ok(f.wrongLatex.trim().length > 0, `Empty wrongLatex on ${f.id}`);
    // A fixed special-angle value contains no variables to define.
    const fixedAngle = /^\\(?:sin|cos|tan|cot)\d+\^\\circ\s*=/.test(f.latex);
    assert.ok(f.variables.length > 0 || fixedAngle, `Missing variables on ${f.id}`);
    assert.ok(f.difficulty >= 1.0 && f.difficulty <= 2.5, `Invalid difficulty on ${f.id}`);
    topicCounts.set(f.topicId, (topicCounts.get(f.topicId) ?? 0) + 1);
  }

  for (const topic of TOPICS) {
    const count = topicCounts.get(topic.id) ?? 0;
    assert.ok(count >= 3, `Topic ${topic.id} (${topic.title}) has too few formulas: ${count}`);
  }
});

test('Deterministic PRNG produces identical Team match task sequences for identical seed across all 5 modes', () => {
  for (const world of ['classic', 'sapper', 'terminal', 'treasure', 'bureau'] as const) {
    const tasksA = generateSessionTasks({
      world,
      sessionType: 'team',
      topicIds: ALL_TOPIC_IDS,
      srs: {},
      seed: 987654321,
      count: 10,
    });
    const tasksB = generateSessionTasks({
      world,
      sessionType: 'team',
      topicIds: ALL_TOPIC_IDS,
      srs: {},
      seed: 987654321,
      count: 10,
    });

    assert.equal(tasksA.length, 10);
    assert.deepEqual(
      tasksA.map((t) => ({
        id: t.id,
        title: t.title,
        answer: t.correctOptionId ?? t.expectedNumeric,
      })),
      tasksB.map((t) => ({
        id: t.id,
        title: t.title,
        answer: t.correctOptionId ?? t.expectedNumeric,
      })),
    );
  }
});

test('Solo Score formula, action bonuses, combo multipliers, and 0.8s anti-cheat behave accurately', () => {
  assert.equal(getComboMultiplier(1), 1.0);
  assert.equal(getComboMultiplier(3), 1.2);
  assert.equal(getComboMultiplier(5), 1.5);
  assert.equal(getComboMultiplier(10), 2.0);

  const res = calculateTaskScore(
    {
      taskId: 't1',
      difficulty: 2.0,
      responseTimeMs: 1000,
      timeLimitMs: 10000,
      correct: true,
    },
    5,
  );
  assert.equal(res.flaggedFast, false);
  assert.equal(res.pointsAwarded, 570);

  const session = calculateSessionScore([
    {
      taskId: 't1',
      difficulty: 2.0,
      responseTimeMs: 2000,
      timeLimitMs: 10000,
      correct: true,
      actionBonus: 180,
    },
  ]);
  assert.equal(session.actionBonusTotal, 180);
  assert.ok(session.totalScore > 180);

  // Anti-cheat: response < 800ms must be flagged
  const cheated = calculateSessionScore([
    {
      taskId: 't-fast',
      difficulty: 2.0,
      responseTimeMs: 450,
      timeLimitMs: 10000,
      correct: true,
    },
  ]);
  assert.equal(cheated.flaggedFastCount, 1);
  assert.equal(cheated.eligibleForSpeedRecord, false);
  assert.equal(cheated.totalScore, 0);
});

test('Unified online rating delta and tier resolution work accurately', () => {
  assert.equal(calculateOnlineRatingDelta(true, false), 35);
  assert.equal(calculateOnlineRatingDelta(false, true), 10);
  assert.equal(calculateOnlineRatingDelta(false, false), -15);

  assert.equal(getRatingTier(850).name, 'Бронза');
  assert.equal(getRatingTier(1000).name, 'Срібло');
  assert.equal(getRatingTier(1300).name, 'Золото');
  assert.equal(getRatingTier(1650).name, 'Платина');
  assert.equal(getRatingTier(1950).name, 'Діамант');
  assert.equal(getRatingTier(2200).name, 'Гросмейстер');
});

test('Sapper bomb defusal wire rules and switch bank evaluator work accurately', () => {
  const bombOdd = { ...createBombHardware(101), lastDigit: 7, lastDigitEven: false };
  const wiresTwoRed: WireSpec[] = [
    { id: 0, color: 'red', labelUk: 'Червоний', hex: '#EF4444', cut: false },
    { id: 1, color: 'blue', labelUk: 'Синій', hex: '#3B82F6', cut: false },
    { id: 2, color: 'red', labelUk: 'Червоний', hex: '#EF4444', cut: false },
    { id: 3, color: 'white', labelUk: 'Білий', hex: '#E4E4E7', cut: false },
  ];
  const ruleRes = resolveCorrectWireIndex(wiresTwoRed, bombOdd);
  assert.equal(ruleRes.index, 2, '2+ red wires with odd serial must cut last red wire');

  const wireChallenge = generateSapperChallenge(bombOdd, 0, 101);
  assert.equal(wireChallenge.kind, 'wires');
  const goodCut = evaluateSapperWireCut(wireChallenge, wireChallenge.correctWireIndex);
  assert.equal(goodCut.success, true);
  assert.equal(goodCut.strikeAdded, false);
  assert.ok(goodCut.bonusPoints > 0);

  const wrongIdx = (wireChallenge.correctWireIndex + 1) % wireChallenge.wires.length;
  const badCut = evaluateSapperWireCut(wireChallenge, wrongIdx);
  assert.equal(badCut.success, false);
  assert.equal(badCut.strikeAdded, true);

  const switchChallenge = generateSapperChallenge(bombOdd, 1, 101);
  assert.equal(switchChallenge.kind, 'switches');
  assert.ok(switchChallenge.targetVoltage >= 3 && switchChallenge.targetVoltage <= 14);
  const computedVoltage = switchChallenge.weights.reduce(
    (sum, w, idx) => sum + (switchChallenge.targetBits[idx] ? w : 0),
    0,
  );
  assert.equal(computedVoltage, switchChallenge.targetVoltage);
  assert.ok(!switchChallenge.hintText.includes('['));
  const goodSwitch = evaluateSapperSwitches(switchChallenge, switchChallenge.targetBits);
  assert.equal(goodSwitch.success, true);
});

test('Cyber Terminal interactive command parser and hex matrix challenge work accurately', () => {
  const net = createTerminalNetwork();
  assert.equal(net.firewallIntegrity, 100);
  assert.equal(net.layers.length, 4);

  const cmdChallenge = generateTerminalChallenge(0, 777);
  assert.equal(cmdChallenge.kind, 'command');
  const ok = evaluateTerminalCommand(
    cmdChallenge,
    `  ${cmdChallenge.requiredCommand.toUpperCase()}  `,
  );
  assert.equal(ok.success, true);
  assert.equal(ok.integrityDrop, 25);

  const bad = evaluateTerminalCommand(cmdChallenge, 'rm -rf /');
  assert.equal(bad.success, false);

  const hexChallenge = generateTerminalChallenge(1, 777);
  assert.equal(hexChallenge.kind, 'hex_grid');
  assert.equal(hexChallenge.cells.length, 9);
  assert.equal(hexChallenge.cells[hexChallenge.targetIndex], hexChallenge.targetHex);

  const pKill = generateTerminalPuzzle(0, 777);
  assert.equal(pKill.kind, 'process_kill');
  assert.ok(!pKill.syntaxHint.includes(pKill.expectedArg));
  assert.equal(evaluateTerminalPuzzle(pKill, `  KILL   ${pKill.expectedArg} `).success, true);
  assert.equal(evaluateTerminalPuzzle(pKill, 'kill 0000').success, false);

  const pBreach = generateTerminalPuzzle(1, 777);
  assert.equal(pBreach.kind, 'port_breach');
  assert.equal(evaluateTerminalPuzzle(pBreach, pBreach.expectedCommand).success, true);

  const pDecrypt = generateTerminalPuzzle(2, 777);
  assert.equal(pDecrypt.kind, 'packet_decrypt');
  assert.equal(evaluateTerminalPuzzle(pDecrypt, pDecrypt.expectedCommand).success, true);
});

test('Treasure Trove (Скарбничка) wave spawns items and scores combos vs traps accurately', () => {
  const wave = createTreasureWave(42, 0, 11);
  assert.equal(wave.length, 11);
  assert.ok(wave.every((d) => d.lane >= 0 && d.lane <= 4));

  const c1 = scoreTreasureCatch({ basePoints: 40, isTrap: false, labelUk: 'Монета' }, 0);
  assert.equal(c1.deltaPoints, 40);
  assert.equal(c1.nextCombo, 1);

  const c5 = scoreTreasureCatch({ basePoints: 100, isTrap: false, labelUk: 'Скриня' }, 4);
  assert.equal(c5.deltaPoints, 150);
  assert.equal(c5.nextCombo, 5);

  const trap = scoreTreasureCatch({ basePoints: -90, isTrap: true, labelUk: 'Бомба' }, 5);
  assert.equal(trap.deltaPoints, -90);
  assert.equal(trap.nextCombo, 0);
  assert.equal(trap.isTrap, true);
});

test('Tallest Tower (Вежа) block alignment handles perfect snap, partial trim, and miss', () => {
  const tower = createInitialTower();
  const base = tower[0]; // x: 25, width: 50

  const perfect = evaluateTowerDrop(base, 27, 50);
  assert.equal(perfect.landed, true);
  assert.equal(perfect.perfect, true);
  assert.equal(perfect.pointsAwarded, 190);
  assert.equal(perfect.newFloor?.x, base.x);

  const partial = evaluateTowerDrop(base, 40, 50);
  assert.equal(partial.landed, true);
  assert.equal(partial.perfect, false);
  assert.ok(partial.pointsAwarded > 0);
  assert.ok((partial.newFloor?.width ?? 0) < base.width);

  const miss = evaluateTowerDrop(base, 80, 50);
  assert.equal(miss.landed, false);
  assert.equal(miss.newFloor, null);
  assert.equal(miss.pointsAwarded, 0);
});

test('Bureau forensic board, Treasure vault, and Alchemist 2-axis synthesis behave accurately', () => {
  const board = generateBureauBoardChallenge(0, 555);
  assert.equal(board.nodes.length, 3);
  assert.ok(board.nodes.some((n) => n.id === board.correctNodeId));
  assert.ok(board.nodes.every((n) => n.tag.startsWith('АЛІБІ')));

  const vault = createTreasureVaultItems(42, 0);
  assert.equal(vault.length, 9);
  assert.ok(vault.some((v) => v.isMultiplier));
  assert.ok(vault.some((v) => v.isTrap));

  const troveRng = createRng(777);
  const troveSample = Array.from({ length: 40 }, (_, i) =>
    pickTreasureTroveItem(troveRng, TREASURE_TROVE_DIFFICULTY.medium.trashChance, i),
  );
  assert.ok(troveSample.some((item) => !item.isTrash && item.points > 0));
  assert.ok(troveSample.some((item) => item.isTrash && item.points < 0));
  assert.ok(troveSample.some((item) => item.kind === 'golden_skull' && item.points === 60));

  const reactor = generateAlchemistReactor(0, 555);
  const mid = (reactor.zoneMin + reactor.zoneMax) / 2;
  assert.equal(evaluateReactorStabilize(mid, reactor).success, true);
  assert.equal(evaluateReactorStabilize(5, reactor).success, false);

  const puzzle = generateAlchemistPuzzle(0, 555);
  const midT = Math.round((puzzle.targetTempMin + puzzle.targetTempMax) / 2);
  const midP = Math.round((puzzle.targetPressureMin + puzzle.targetPressureMax) / 2);
  assert.equal(evaluateAlchemistSynthesis(midT, midP, puzzle).success, true);
  assert.equal(evaluateAlchemistSynthesis(5, 5, puzzle).success, false);
});

test('SRS updates intervals and mastery accurately after right and wrong reviews', () => {
  const now = 1_700_000_000_000;
  let rec = updateSrsRecord(undefined, 'm-fsu-1', true, 2500, now);
  assert.equal(rec.repetitions, 1);
  assert.equal(rec.intervalDays, 1);
  assert.ok(rec.mastery > 0);

  rec = updateSrsRecord(rec, 'm-fsu-1', true, 3000, now + 86_400_000);
  assert.equal(rec.repetitions, 2);
  assert.equal(rec.intervalDays, 4);

  rec = updateSrsRecord(rec, 'm-fsu-1', false, 5000, now + 200_000_000);
  assert.equal(rec.repetitions, 0);
  assert.ok(rec.intervalDays < 1);

  const topicPct = getTopicMastery('alg-fsu', ALL_FORMULAS, { 'm-fsu-1': rec });
  assert.ok(topicPct >= 0 && topicPct <= 100);
});

test('Procedural mental math generator produces clean numeric answers across 50 seeds', () => {
  const rng = createRng(42);
  for (let i = 0; i < 50; i++) {
    const prob = generateMentalMath(rng);
    assert.ok(prob.prompt.length > 0);
    assert.ok(isNumericMatch(prob.answer, prob.answer));
    assert.ok(!Number.isNaN(Number(prob.answer)), `Expected numeric answer, got ${prob.answer}`);
  }
});

test('All 5 worlds generate valid distinct task types including Boss phase on timed runs', () => {
  for (const world of ['classic', 'sapper', 'terminal', 'treasure', 'bureau'] as const) {
    const tasks = generateSessionTasks({
      world,
      sessionType: 'timed',
      topicIds: ALL_TOPIC_IDS,
      srs: {},
      seed: 12345,
      count: 10,
    });
    assert.equal(tasks.length, 10);
    const bossTasks = tasks.filter((t) => t.isBoss);
    assert.equal(bossTasks.length, 3, `Expected 3 Boss tasks for world ${world}`);
  }
});

test('summarizeAnswerEvents counts correct answers and the best streak', () => {
  const answer = (correct: boolean) => ({
    taskId: 't',
    difficulty: 1,
    responseTimeMs: 1000,
    timeLimitMs: 10000,
    correct,
  });
  const stats = summarizeAnswerEvents([true, true, false, true, true, true].map(answer));
  assert.deepEqual(stats, { correctCount: 5, answeredCount: 6, bestStreak: 3 });
  assert.deepEqual(summarizeAnswerEvents([]), { correctCount: 0, answeredCount: 0, bestStreak: 0 });
});
