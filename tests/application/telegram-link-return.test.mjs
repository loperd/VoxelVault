import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLinkReturn } from '../../src/application/telegram-link-return.ts';

test('the link outcome is read from the query and removed from it', () => {
  assert.deepEqual(parseLinkReturn('?linked=1'), { notice: 'linked', search: '' });
  for (const error of ['session_expired', 'link_failed', 'telegram_conflict'])
    assert.deepEqual(parseLinkReturn(`?error=${error}&a=1`), { notice: error, search: '?a=1' });
  assert.deepEqual(parseLinkReturn('?design=gallery&linked=1'), {
    notice: 'linked',
    search: '?design=gallery',
  });
});

test('anything else is left alone', () => {
  for (const search of ['', '?design=gallery', '?linked=0', '?error=boom'])
    assert.deepEqual(parseLinkReturn(search), { search });
});
