// An agent may pass a page link where a page id is asked for. The link's other
// digits (site name, title, dates) must not be glued onto the id: before this,
// ".../pages/4554851/Rovo+draft+P10+run+1+(test+2026-12-06)" on site "acme2"
// became 2455485110120261206 and the person was told the page did not exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageIdOf } from '../src/app/handlers.js';

test('a page link gives its own page id, not every digit in it', () => {
  assert.equal(pageIdOf('https://acme2.atlassian.net/wiki/spaces/MED/pages/4554851/Rovo+draft+P10+run+1+(test+2026-12-06)'), '4554851');
  assert.equal(pageIdOf('https://acme2.atlassian.net/wiki/pages/viewpage.action?spaceKey=MED&pageId=98765'), '98765');
});

test('a bare id still works; text with two numbers names no page', () => {
  assert.equal(pageIdOf('4554851'), '4554851');
  assert.equal(pageIdOf(4554851), '4554851');
  assert.equal(pageIdOf('page 123'), '123');
  assert.equal(pageIdOf('12 and 34'), '');
  assert.equal(pageIdOf(undefined), '');
});
