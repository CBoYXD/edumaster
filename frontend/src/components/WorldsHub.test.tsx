import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';

import { TOPICS, WORLD_CONFIGS, WORLD_MAP } from '../data/topics';
import type { SessionType } from '../types/curriculum';
import { ModePlayPanel, SESSION_MODES } from './ModePlayPanel';
import { WorldsHub } from './WorldsHub';

const noop = () => {};

function renderHub(selectedTopicIds: string[] = []): string {
  return renderToStaticMarkup(
    <WorldsHub
      selectedWorld="sapper"
      onSelectWorld={noop}
      selectedTopicIds={selectedTopicIds}
      onResetToFullCourse={noop}
      onStartSession={noop}
      onOpenCurriculum={noop}
      onOpenTeamLobby={noop}
      srs={{}}
      overallMastery={0}
    />,
  );
}

function renderPanel(sessionType: SessionType, world = WORLD_MAP.terminal) {
  return renderToStaticMarkup(
    <ModePlayPanel
      world={world}
      sessionType={sessionType}
      onSessionTypeChange={noop}
      onStart={noop}
      onOpenTeamLobby={noop}
      onClose={noop}
    />,
  );
}

test('the lobby shows all six modes as cards that keep their test ids', () => {
  const html = renderHub();
  for (const world of WORLD_CONFIGS) {
    assert.match(html, new RegExp(`data-testid="world-card-${world.id}"`));
    assert.ok(html.includes(world.name), world.name);
    assert.ok(html.includes(world.mechanicPrimary), world.mechanicPrimary);
  }
  assert.equal(html.match(/data-testid="world-card-/g)?.length, 6);
});

test('the lobby has no play panel, no team button and no session choice until a card is tapped', () => {
  const html = renderHub();
  assert.ok(!html.includes('<dialog'));
  assert.ok(!html.includes('Командна гра'));
  assert.ok(!html.includes('type="radio"'));
  assert.ok(!html.includes('data-start'));
  assert.ok(!html.includes('aria-pressed="true"'));
});

test('the course strip is one compact line with a neutral due count', () => {
  const html = renderHub();
  assert.ok(html.includes(`Загальний мікс курсу: усі ${TOPICS.length} тем`));
  assert.match(html, /Опановано 0%/);
  assert.match(html, /До повторення: \d+/);
  assert.ok(!html.includes('text-bad'));
  assert.ok(!html.includes('Скинути на повний курс'));
  assert.ok(!html.includes('<table'));
});

test('a chosen subset of topics offers the way back to the full course', () => {
  const html = renderHub([TOPICS[0].id, TOPICS[1].id]);
  assert.ok(html.includes('Обрано тем: 2'));
  assert.ok(html.includes('Скинути на повний курс'));
  assert.ok(html.includes('Налаштувати теми'));
  assert.ok(!html.includes('<table'));
});

test('the panel is one modal dialog named after the mode', () => {
  const html = renderPanel('timed');
  assert.match(html, /<dialog[^>]*aria-label="Кібер-термінал"/);
  assert.ok(html.includes('aria-label="Закрити"'));
  assert.ok(html.includes(WORLD_MAP.terminal.tagline));
  assert.ok(html.includes(WORLD_MAP.terminal.mechanicSecondary));
});

test('the session type is one native single-choice group with the chosen value checked', () => {
  for (const { id } of SESSION_MODES) {
    const html = renderPanel(id);
    assert.equal(html.match(/role="radiogroup"/g)?.length, 1);
    assert.equal(html.match(/type="radio"/g)?.length, SESSION_MODES.length);
    assert.equal(html.match(/name="session-type"/g)?.length, SESSION_MODES.length);
    assert.equal(html.match(/checked=""/g)?.length, 1);
    assert.match(html, new RegExp(`value="${id}"[^>]*checked=""|checked=""[^>]*value="${id}"`));
  }
  assert.deepEqual(
    SESSION_MODES.map((mode) => mode.label),
    ['Забіг на час', 'Тренування SRS', 'Виживання'],
  );
});

test('the panel has one primary action named after the mode and a secondary team action', () => {
  for (const world of WORLD_CONFIGS) {
    const html = renderPanel('training', world);
    assert.equal(html.match(/data-start="true"/g)?.length, 1);
    assert.ok(html.includes(`Грати у «${world.name}»`), world.name);
    assert.equal(html.match(/ui-btn-primary/g)?.length, 1);
    assert.equal(html.match(/Командна гра/g)?.length, 1);
  }
});

test('only the chosen session description is visible; the others only hold the space', () => {
  const html = renderPanel('survival');
  for (const { id, desc } of SESSION_MODES) {
    assert.ok(html.includes(desc), id);
  }
  assert.equal(html.match(/<p[^>]*invisible[^>]*aria-hidden="true"/g)?.length, SESSION_MODES.length - 1);
  assert.ok(!/<p[^>]*invisible[^>]*>Нескінченний/.test(html));
});

// jsdom has no layout, so the first-screen fit on a 320x568 phone is measured in a real browser; this
// only keeps the short-phone rule from being dropped from the stylesheet.
test('the stylesheet lets the phone sheet use the full height and a slimmer picture on short phones', () => {
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
  const rule = css.match(/@media \(width < 40rem\) and \(height <= 40rem\) \{([\s\S]*?)\n  \}\n/);
  assert.ok(rule, 'short-phone media rule');
  const body = rule[1] ?? '';
  assert.match(body, /\.ui-dialog\.ui-mode-panel \{[^}]*max-height: 100dvh/);
  assert.match(body, /\.ui-mode-panel-art \{[^}]*height: 4\.5rem/);
});
