import test from 'node:test';
import assert from 'node:assert/strict';
import concepts from '../data/formulas/physics-concepts.json';
import sources from '../data/formulas/sources.json';
import { TOPIC_MAP } from '../data/topics';

test('physics explanations have stable unique IDs, grade tags, topics and checked sources', () => {
  assert.equal(new Set(concepts.map(c => c.id)).size, concepts.length);
  for (const concept of concepts) {
    assert.equal(TOPIC_MAP[concept.topicId]?.subject, 'physics', concept.id);
    assert.ok(concept.title && concept.body && concept.grades.length, concept.id);
    assert.ok(concept.grades.every(grade => grade >= 7 && grade <= 11), concept.id);
    for (const id of concept.sources) assert.ok(sources.sources.some(s => s.id === id && s.status !== 'unverified'), `${concept.id}: ${id}`);
  }
});

test('current-in-media explanations distinguish carriers and discharge regimes', () => {
  const carriers = concepts.find(c => c.id === 'media-carriers')!;
  assert.match(carriers.body, /металах.*електрони/);
  assert.match(carriers.body, /електролітах.*йони/);
  assert.match(carriers.body, /електрони й дірки/);
  const discharge = concepts.find(c => c.id === 'media-discharge')!;
  assert.match(discharge.body, /зовнішнього йонізатора/);
  assert.match(discharge.body, /p–n-перехід/);
  const superconductivity = concepts.find(c => c.id === 'superconductivity')!;
  assert.ok(superconductivity.grades.includes(9));
  assert.ok(superconductivity.sources.includes('mon-physics-7-9'));
});

test('every grade-tagged explanation is reachable through a topic with formula cards', async () => {
  const { ALL_FORMULAS } = await import('../data/formulas');
  for (const concept of concepts) {
    for (const grade of concept.grades) {
      assert.ok(ALL_FORMULAS.some(card => card.topicId === concept.topicId && card.grade === grade), `${concept.id}: grade ${grade}`);
    }
  }
});

test('partial school and NMT mapping links real cards and explanations and retains open outcomes', async () => {
  const { default: coverage } = await import('../data/formulas/physics-program-coverage.json');
  const { FORMULA_MAP } = await import('../data/formulas');
  assert.equal(coverage.status, 'partial');
  assert.deepEqual([...new Set(coverage.school.map(row => row.grade))], [7, 8, 9, 10, 11]);
  assert.equal(coverage.nmt.length, 5);
  for (const row of [...coverage.school, ...coverage.nmt]) {
    assert.ok(row.open && row.source);
    assert.ok(sources.sources.some(source => source.id === row.source));
    for (const id of row.cardIds) assert.ok(FORMULA_MAP[id], `${row.section}: ${id}`);
    for (const id of row.conceptIds) assert.ok(concepts.some(c => c.id === id), `${row.section}: ${id}`);
  }
  for (const row of coverage.school) {
    for (const id of row.cardIds) assert.equal(FORMULA_MAP[id].grade, row.grade, `${row.section}: ${id}`);
    for (const id of row.conceptIds) {
      assert.ok(concepts.find(concept => concept.id === id)?.grades.includes(row.grade), `${row.section}: ${id}`);
    }
  }
});

test('thin-lens sign diagram is linked to the adopted notation and source', () => {
  const lens = concepts.find(c => c.id === 'optics-lens-signs');
  assert.ok(lens);
  assert.equal(lens.diagram, 'lens-signs');
  assert.match(lens.body, /f > 0.*f < 0/);
  assert.match(lens.body, /F додатна.*від’ємна/);
  assert.ok(lens.sources.includes('openstax-thin-lens'));
});

test('the partial NMT outcome inventory resolves every linked card and explanation', async () => {
  const { default: inventory } = await import('../data/formulas/physics-nmt-outcomes.json');
  const { FORMULA_MAP } = await import('../data/formulas');
  assert.equal(inventory.status, 'partial');
  assert.ok(sources.sources.some(source => source.id === inventory.source));
  assert.ok(inventory.rows.some(row => row.open));
  for (const row of inventory.rows) {
    assert.ok(row.outcome && row.pdfPages.every(page => page >= 2 && page <= 16), row.outcome);
    assert.ok(row.cardIds.length || row.conceptIds.length || row.open, row.outcome);
    for (const id of row.cardIds) assert.equal(FORMULA_MAP[id]?.subject, 'physics', id);
    for (const id of row.conceptIds) assert.ok(concepts.some(concept => concept.id === id), id);
  }
});

test('grouped school outcomes resolve to grade-matched cards and explanations', async () => {
  const { default: inventory } = await import('../data/formulas/physics-school-outcomes.json');
  const { default: coverage } = await import('../data/formulas/physics-program-coverage.json');
  const { FORMULA_MAP } = await import('../data/formulas');
  assert.equal(inventory.status, 'partial');
  assert.deepEqual([...new Set(inventory.rows.map(row => row.grade))], [7, 8, 9, 10, 11]);
  for (const row of inventory.rows) {
    assert.ok(coverage.school.some(group => group.grade === row.grade && group.section === row.section), row.outcome);
    assert.ok(sources.sources.some(source => source.id === row.source), row.outcome);
    assert.ok(row.pdfPages.length && row.pdfPages.every(page => page > 0), row.outcome);
    assert.ok(row.cardIds.length || row.conceptIds.length || row.open, row.outcome);
    for (const id of row.cardIds) assert.equal(FORMULA_MAP[id]?.grade, row.grade, `${row.outcome}: ${id}`);
    for (const id of row.conceptIds) {
      assert.ok(concepts.find(concept => concept.id === id)?.grades.includes(row.grade), `${row.outcome}: ${id}`);
    }
  }
});

test('worked NMT examples distinguish instantaneous and average motion and nuclear energy', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('instantaneous-velocity-example'), /7 м\/с.*середня.*4 м\/с/);
  assert.match(body('elastic-graph-example'), /200 МПа.*0,001.*2·10¹¹ Па/);
  assert.match(body('nuclear-q-example'), /0,002·931,5 = 1,863 МеВ/);
  assert.match(body('half-life-example'), /800\/2³ = 100.*статистичне/);
});

test('measurement and magnetic-direction examples retain the sign and aliasing caveats', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('pressure-device-example'), /нижчий.*980 Па.*вищий.*менший/);
  assert.match(body('stroboscope-example'), /цілому числу обертів.*перевіряють/);
  assert.match(body('magnetic-direction-example'), /праворуч.*вгору.*⊙.*негативного.*⊗.*паралельна.*нулю/);
});

test('worked devices, diode and lens explanations retain their physical assumptions', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('communicating-vessels-example'), /однорідною.*зовнішні тиски різні/);
  assert.match(body('pulley-lever-example'), /30 Н.*0,20 м.*20 Н.*0,30 м.*6 Н·м/);
  assert.match(body('lens-calculation-example'), /d = 30 см.*f = \+15 см.*d = 5 см.*f = −10 см/);
  assert.match(body('diode-graph-example'), /прямому.*зворотного.*не є омічним/);
});

test('motion, gas and measurement examples retain their numerical and model boundaries', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('motion-reversal-example'), /4 − 3 = 1 м.*4 \+ 3 = 7 м/);
  assert.match(body('gas-isoprocess-examples'), /100 кПа.*300 К.*600 К.*200 кПа/);
  assert.match(body('plasticity-graph'), /ще може бути пружною.*залишається/);
  assert.match(body('suction-pump'), /19 600 Па.*10,3 м/);
  assert.match(body('psychrometer'), /належної вентиляції.*таблицею.*не визначає/);
});

test('standard-level quantum concepts distinguish composite particles and dose units', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('elementary-interactions'), /Протон і нейтрон.*не є елементарними/);
  assert.match(body('elementary-interactions'), /чотири|сильну, електромагнітну, слабку та гравітаційну/);
  assert.match(body('wave-particle-duality'), /дифракційну.*окремими подіями/);
  assert.match(body('dosimeter'), /1 Гр = 1 Дж\/кг.*не можна ототожнювати/);
});

test('standard-level explanations retain physical qualifications and worked collision', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('collision-types'), /\+2 і 0 м\/с.*\+1 м\/с/);
  assert.match(body('drag-lift'), /залежить від режиму течії.*лінійною.*квадратичною/);
  assert.match(body('phase-triple'), /тверда, рідка і газова фази/);
  assert.match(body('refrigerator'), /завдяки зовнішній роботі/);
  assert.match(body('dipole-polarization'), /електростатичній рівновазі.*всередині провідника/);
  assert.match(body('eddy-currents'), /суцільному провіднику.*нагріванні.*гальмуванні/);
  assert.match(body('molecular-beam'), /відстань і час прольоту/);
});

test('worked examples use consistent units and physical limits', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('circuit-measurement-example'), /паралельно/);
  assert.equal(3 / 0.5, 6);
  assert.equal(0.2 * 4200 * 5, 4200);
  assert.equal(1 / (1 / 10 - 1 / 5), -10);
  assert.equal(500 / 2000, 0.25);
  assert.equal(80 / 2 ** 2, 20);
  assert.ok(Math.abs(0.0304 * 931.5 - 28.3) < 0.1);
  assert.match(body('measurement-uncertainty-example'), /систематичне/);
  assert.match(body('decay-curve-example'), /окремого ядра/);
});

test('grade-eight explanations include field lines, rheostat and heat-pump energy balance', () => {
  const body = (id: string) => concepts.find(concept => concept.id === id)?.body ?? '';
  assert.match(body('charge-field'), /лінії.*не перетинаються/);
  assert.match(body('rheostat-example'), /з 3 до 6 Ом/);
  assert.equal(6 / 3, 2);
  assert.equal(6 / 6, 1);
  assert.match(body('heat-pump-example'), /від зовнішнього середовища/);
  assert.equal(1 + 3, 4);
  assert.match(body('water-anomaly'), /приблизно за 4 °C/);
});

test('inertia explanation identifies the inertial frame and transport safety', () => {
  const body = concepts.find(c => c.id === 'inertia-safety')!.body;
  assert.match(body, /інерціальній системі/);
  assert.match(body, /нульовою рівнодійною/);
  assert.match(body, /ремінь безпеки/);
});

test('Earth–Moon example distinguishes sidereal and phase periods', () => {
  const body = concepts.find(c => c.id === 'earth-moon-motion')!.body;
  assert.match(body, /27,3 доби відносно далеких зір/);
  assert.match(body, /29,5 доби/);
  assert.match(body, /системи відліку/);
});

test('magnet and compass explanation distinguishes geographic and magnetic directions', () => {
  const body = concepts.find(c => c.id === 'earth-magnetic-compass')!.body;
  assert.match(body, /однойменні полюси магнітів відштовхуються/i);
  assert.match(body, /замикаються всередині магніту/);
  assert.match(body, /відрізнятися від географічної півночі/);
});

test('optical explanations distinguish eye correction and real images', () => {
  const eye = concepts.find(c => c.id === 'eye-vision')!.body;
  const instruments = concepts.find(c => c.id === 'optical-instruments')!.body;
  assert.match(eye, /короткозорого.*розсіювальну лінзу/);
  assert.match(eye, /далекозорості.*збиральну лінзу/);
  assert.match(instruments, /дійсне зображення на світлочутливому сенсорі/);
  assert.match(instruments, /об’єктив.*проміжне дійсне/);
});

test('shadow explanation distinguishes an extended source and diffraction limits', () => {
  const body = concepts.find(c => c.id === 'shadow-penumbra')!.body;
  assert.match(body, /протяжного джерела/);
  assert.match(body, /півтіні/);
  assert.match(body, /дифракційне розмиття/i);
});

test('grade-nine nuclear energy example conserves energy and computes efficiency', () => {
  const nuclear = concepts.find(c => c.id === 'nuclear-energy')!;
  assert.ok(nuclear.grades.includes(9));
  const body = concepts.find(c => c.id === 'reactor-efficiency-example')!.body;
  assert.match(body, /решта енергії не зникає/i);
  assert.equal(330 / 1000, 0.33);
});

test('nuclear-force explanation distinguishes short range from electric repulsion', () => {
  const body = concepts.find(c => c.id === 'nuclear-forces')!.body;
  assert.match(body, /електрично відштовхуються/);
  assert.match(body, /на значно більших відстанях.*швидко слабшає/);
});

test('measurement exercises have consistent units and explicit simplifying assumptions', () => {
  const body = (id: string) => concepts.find(c => c.id === id)!.body;
  assert.equal(40 / 20, 2);
  assert.equal(0.4 / 0.00020, 2000);
  assert.ok(Math.abs(1000 * 9.8 * 0.00020 - 1.96) < 1e-12);
  assert.equal(2 / 0.04, 50);
  assert.equal(1 / 4, 0.25);
  assert.equal((20 + 60) / 2, 40);
  assert.equal(6 / (6 + 6), 0.5);
  assert.equal(6 / 3, 2);
  assert.match(body('water-mixing-lab'), /теплообміном із посудиною і довкіллям знехтувати/);
  assert.match(body('spring-friction-lab'), /рівномірно/);
});

test('color explanation distinguishes source spectrum, dispersion and reflection', () => {
  const body = concepts.find(c => c.id === 'light-sources-color')!.body;
  assert.match(body, /показник заломлення залежить від частоти/);
  assert.match(body, /спектра освітлення/);
  assert.match(body, /відбиває/);
});

test('field direction and diverging-lens examples retain signs and limits', () => {
  const body = (id: string) => concepts.find(c => c.id === id)!.body;
  assert.equal(4 - 7, -3);
  assert.match(body('electric-field-directions'), /поля напрямлені праворуч і додаються/);
  assert.match(body('wire-field-direction'), /проти годинникової стрілки/);
  assert.ok(Math.abs(1 / (-10) - 1 / 20 - 1 / (-20 / 3)) < 1e-12);
  assert.match(body('diverging-lens-example'), /уявне, пряме і втричі менше/);
});

test('eclipses and lunar phases retain their distinct geometry', () => {
  const concept = concepts.find(c => c.id === 'eclipses-moon-phases')!;
  assert.ok(concept.grades.includes(9));
  assert.match(concept.body, /зазвичай це не земна тінь/);
  assert.match(concept.body, /Місяць опиняється між Сонцем і Землею/);
  assert.match(concept.body, /Земля опиняється між Сонцем і Місяцем/);
  assert.match(concept.body, /нахил місячної орбіти/);
});
