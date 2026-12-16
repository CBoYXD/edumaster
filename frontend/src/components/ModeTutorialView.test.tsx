import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import { WORLD_CONFIGS } from '../data/topics';
import { ModeTutorialView } from './ModeTutorialView';

const noop = () => {};

test('ModeTutorialView renders 6 mode tabs, 3-step guide, live 3D panel, and action CTAs for every mode', () => {
  for (const world of WORLD_CONFIGS) {
    const html = renderToStaticMarkup(
      <ModeTutorialView
        initialWorld={world.id}
        onClose={noop}
        onPracticeWithMode={noop}
        onGoToDuel={noop}
      />,
    );

    for (const tab of WORLD_CONFIGS) {
      assert.match(html, new RegExp(`data-testid="tutorial-tab-${tab.id}"`));
    }

    assert.ok(html.includes(`Туторіал режимів: ${world.name}`), world.name);
    assert.ok(html.includes('Крок 1 · Формула'));
    assert.ok(html.includes('Крок 2 · Дія в 3D'));
    assert.ok(html.includes('Крок 3 · У дуелі'));
    assert.match(html, new RegExp(`data-testid="mode-action-${world.id}"`));
    assert.ok(html.includes(`Потренувати формули + «${world.name}»`));
    assert.ok(html.includes(`У дуель «${world.name}»`));
  }
});

test('ModeTutorialView exposes sub-mechanic variants for terminal and sapper', () => {
  const termHtml = renderToStaticMarkup(
    <ModeTutorialView
      initialWorld="terminal"
      onClose={noop}
      onPracticeWithMode={noop}
      onGoToDuel={noop}
    />,
  );
  assert.ok(termHtml.includes('1. Процеси (kill)'));
  assert.ok(termHtml.includes('2. Порти (breach)'));
  assert.ok(termHtml.includes('3. Пакет (decrypt)'));

  const sapperHtml = renderToStaticMarkup(
    <ModeTutorialView
      initialWorld="sapper"
      onClose={noop}
      onPracticeWithMode={noop}
      onGoToDuel={noop}
    />,
  );
  assert.ok(sapperHtml.includes('1. 3D-дроти'));
  assert.ok(sapperHtml.includes('2. 3D-тумблери'));
});
