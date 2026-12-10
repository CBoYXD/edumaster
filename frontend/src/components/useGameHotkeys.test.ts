import test from 'node:test';
import assert from 'node:assert/strict';
import { ignoreWhileDialogOpen } from './useGameHotkeys.ts';

/** Only the one question the guard asks the page. */
function fakePage() {
  const page = {
    dialogOpen: false,
    querySelector: (selector: string): unknown =>
      selector === 'dialog[open]' && page.dialogOpen ? {} : null,
  };
  return page;
}

const press = (key: string) => ({ key }) as KeyboardEvent;

test('hotkeys reach the game when no dialog is open', () => {
  const seen: string[] = [];
  const listener = ignoreWhileDialogOpen((e) => seen.push(e.key), fakePage());

  for (const key of ['1', '4', 'Enter', ' ', 'Escape']) listener(press(key));

  assert.deepEqual(seen, ['1', '4', 'Enter', ' ', 'Escape']);
});

test('an open dialog silences every game key, and closing it gives them back', () => {
  const seen: string[] = [];
  const page = fakePage();
  const listener = ignoreWhileDialogOpen((e) => seen.push(e.key), page);

  page.dialogOpen = true;
  for (const key of ['1', '2', '3', '4', '5', 'Enter', ' ', 'Escape']) listener(press(key));
  assert.deepEqual(seen, []);

  page.dialogOpen = false;
  listener(press('1'));
  assert.deepEqual(seen, ['1']);
});
