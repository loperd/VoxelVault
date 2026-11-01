import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = pathToFileURL(resolve(process.env.MCROULETTE_UI_BUILD ?? '.test-build/src') + '/');
const require = createRequire(new URL('package.json', build));
const { Window } = await import(pathToFileURL(require.resolve('happy-dom')));
// react-dom decides once, at load, whether `input` events exist: load it with a DOM in place.
const bootstrap = new Window();
const hadDom = 'document' in globalThis;
Object.assign(globalThis, { window: bootstrap, document: bootstrap.document });
const { act, createElement } = require('react');
const { createRoot } = require('react-dom/client');
if (!hadDom) {
  delete globalThis.window;
  delete globalThis.document;
}
await bootstrap.happyDOM.abort();
bootstrap.close();
const { SettingsScreen } = await import(new URL('adapters/inbound/react/SettingsScreen.js', build));
const { AuthError } = await import(new URL('application/ports/auth-gateway.js', build));

let window, root;
const descriptors = new Map();
beforeEach(() => {
  window = new Window({
    url: 'https://example.test/',
    settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true },
  });
  for (const name of [
    'window',
    'document',
    'HTMLElement',
    'Node',
    'Event',
    'MouseEvent',
    'navigator',
  ]) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value: name === 'window' ? window : window[name],
    });
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  await window.happyDOM.abort();
  window.close();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
  descriptors.clear();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

const { AccountContext } = await import(new URL('adapters/inbound/react/AccountContext.js', build));

const player = { id: 'u1', handle: 'steve', displayName: 'Стив', roles: ['player', 'admin'] };
const walletState = { loaded: true, balances: [] };
const account = {
  player,
  wallet: { getState: () => walletState, subscribe: () => () => {} },
  signOut() {},
};
const fakeAuth = (overrides = {}) => ({
  telegramLinkUrl: '/api/v1/auth/telegram/link/start',
  providers: async () => ({ passkey: true, telegram: true }),
  linkedProviders: async () => [],
  ...overrides,
});
const mount = (props) =>
  act(async () =>
    root.render(
      createElement(
        AccountContext.Provider,
        { value: account },
        createElement(SettingsScreen, { navigation: { go() {} }, ...props }),
      ),
    ),
  );
const telegram = () => document.querySelector('[aria-labelledby="settings-telegram"]');

test('profile card shows handle, name and roles', async () => {
  await mount({ auth: fakeAuth() });
  const text = document.querySelector('.settings-card').textContent;
  assert.match(text, /Стив/);
  assert.match(text, /@steve/);
  assert.match(text, /player, admin/);
});

test('Telegram block: not linked offers linking, linked says so, no provider hides it', async () => {
  await mount({ auth: fakeAuth() });
  assert.match(telegram().textContent, /Привязать Telegram/);
  await act(async () => root.unmount());
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await mount({ auth: fakeAuth({ linkedProviders: async () => ['telegram'] }) });
  assert.match(telegram().textContent, /Привязан/);
  assert.equal(telegram().querySelector('button'), null);
  await act(async () => root.unmount());
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await mount({ auth: fakeAuth({ providers: async () => ({ passkey: true, telegram: false }) }) });
  assert.equal(telegram(), null);
});

test('Telegram block: a failed load can be retried', async () => {
  let fail = true;
  await mount({
    auth: fakeAuth({
      linkedProviders: async () => {
        if (fail) throw new Error('down');
        return ['telegram'];
      },
    }),
  });
  assert.match(telegram().textContent, /Не удалось/);
  fail = false;
  await act(async () => telegram().querySelector('button').click());
  assert.match(telegram().textContent, /Привязан/);
});

test('the return notice is shown on the screen', async () => {
  await mount({ auth: fakeAuth(), notice: 'telegram_conflict' });
  assert.match(
    document.querySelector('.settings-screen__notice').textContent,
    /уже привязан к другому/,
  );
});
