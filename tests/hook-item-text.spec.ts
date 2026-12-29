import { describe, it, expect, jest, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { readItemTexts } from '@/hook/item-text';

let getterRuns = 0;
class Service { session = {}; }
class Session { token = 'abc-123'; user = 'Ada'; }
class SessionService { session = { token: 'abc-123', user: 'Ada' }; current = { password: 'hunter22' }; }
class Login { password = 'hunter22'; }
const element = (name: string, template: string, bindables: string[] = [], Type: any = class {}, more = {}) => CustomElement.define({ name, template, bindables, ...more }, Type);
const elements = () => [
  element('name-card', '<b>${name}</b>', ['name']),
  element('user-card', '<div>${name.slice(0, 1)}</div><p>\n  ${name}\n </p>', ['name']),
  element('label-row', '<b>Type:</b><i>${name}</i>', ['name']),
  element('plain-row', '<i>Row ${index}</i>', ['index']),
  element('empty-row', '<input value.bind="name">', ['name']),
  element('bare-row', '<b>${name}</b>', ['name'], class {}, { containerless: true }),
  element('hidden-row', '<p hidden>Loading</p><p>${name}</p>', ['name']),
  element('shadow-row', '<style>p { color: red }</style><p>${name}</p>', ['name'], class {}, { shadowOptions: { mode: 'open' } }),
  element('outer-row', '<name-card name.bind="name"></name-card>', ['name']),
  element('token-row', '<b>${token}</b>', ['token']),
  element('wrap-row', '<token-row token.bind="code"></token-row>', ['code']),
  element('slice-row', '<b>PIN: ${token.slice(0, 10)}</b>', ['token']),
  element('auth-row', '<b>${auth.password}</b>', ['auth']),
  element('deep-row', '<b>${entry.auth.password}</b>', ['entry']),
  element('list-row', '<b>${entry.logins[0].password}</b>', ['entry']),
  element('map-row', '<b>${entry.fields.get("password")}</b>', ['entry']),
  element('service-row', '<b>${name}</b>', ['name'], class { api = new Service(); }),
  element('entry-row', '<b>${entry.token}</b>', ['entry']),
  element('getter-row', '<b>${name}</b>', ['name'], class { get secretCode() { getterRuns++; return 'x'; } }),
];

async function texts(template: string, state: object = {}, hide?: string) {
  const App = class { constructor() { Object.assign(this, state); } };
  const fixture = createFixture(template, App, [...elements(), Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] } };
  const hooks = install({}).hooks as any;
  if (hide !== undefined) hooks.setHideKeys(hide);
  const names = new Map<string, string>();
  const visit = (nodes: any[]) => nodes.forEach((node) => (names.set(node.componentId, node.name), visit(node.children)));
  visit(hooks.getComponentTreeV2().apps);
  const found = Object.entries(hooks.getItemTexts()).map(([id, text]) => [names.get(id), text]);
  await fixture.stop(true);
  return found;
}
const users = () => [{ id: 7, name: 'John Doe', token: 'abc-1' }, { id: 0, name: 'Jane Smith', token: 'abc-2' }];

describe('item text of a repeated component on Aurelia 2', () => {
  it('is the first text it shows, on one line, and passes over initials', async () => {
    expect(await texts('<user-card repeat.for="u of users" name.bind="u.name"></user-card>', { users: users() })).toEqual([['user-card', 'John Doe'], ['user-card', 'Jane Smith']]);
    expect(await texts('<user-card repeat.for="u of users" name.bind="u.name"></user-card>', { users: [{ name: 'Jo' }] })).toEqual([['user-card', 'J']]);
  });

  it('joins the static and the bound part of one text', async () => {
    expect(await texts('<plain-row repeat.for="i of 2" index.bind="i"></plain-row>')).toEqual([['plain-row', 'Row 0'], ['plain-row', 'Row 1']]);
  });

  it('is the key of the repeat, written as a name or as an expression', async () => {
    expect(await texts('<name-card repeat.for="u of users; key: id" name.bind="u.name"></name-card>', { users: users() })).toEqual([['name-card', '7'], ['name-card', '0']]);
    expect(await texts('<name-card repeat.for="u of users; key.bind: u.id + 1" name.bind="u.name"></name-card>', { users: users() })).toEqual([['name-card', '8'], ['name-card', '1']]);
  });

  it('gives two items with the same key that key, and an object as key the text', async () => {
    expect(await texts('<name-card repeat.for="u of users; key: kind" name.bind="u.name"></name-card>', { users: ['x', 'x', 'y'].map((kind) => ({ kind, name: 'Ada' })) })).toEqual([['name-card', 'x'], ['name-card', 'x'], ['name-card', 'y']]);
    expect(await texts('<name-card repeat.for="u of users; key: ref" name.bind="u.name"></name-card>', { users: users().map((u) => ({ ...u, ref: {} })) })).toEqual([['name-card', 'John Doe'], ['name-card', 'Jane Smith']]);
  });

  it('holds at most 20 characters', async () => {
    expect(await texts('<name-card repeat.for="n of names" name.bind="n"></name-card>', { names: ['x'.repeat(20), 'x'.repeat(21)] })).toEqual([['name-card', 'x'.repeat(20)], ['name-card', `${'x'.repeat(19)}…`]]);
  });

  it('reads containerless items, shadow roots and the text inside a child component, and passes over a hidden element', async () => {
    const names = { names: ['Ada', 'Bob'] };
    for (const tag of ['bare-row', 'shadow-row', 'outer-row', 'hidden-row']) {
      expect(await texts(`<${tag} repeat.for="n of names" name.bind="n"></${tag}>`, names)).toEqual([[tag, 'Ada'], [tag, 'Bob']]);
    }
  });

  it('is left out without a text, outside a repeat, and behind another template controller', async () => {
    expect(await texts('<empty-row repeat.for="n of names" name.bind="n"></empty-row><name-card name="Solo"></name-card><li repeat.for="n of names">${n}</li><p repeat.for="n of names"><name-card if.bind="true" name.bind="n"></name-card></p>', { names: ['Ada'] })).toEqual([]);
  });

  it('is found for a component inside a repeated plain element', async () => {
    expect(await texts('<ul><li repeat.for="n of names"><name-card name.bind="n"></name-card></li></ul>', { names: ['Ada'] })).toEqual([['name-card', 'Ada']]);
  });
});

describe('item texts that tell nothing apart', () => {
  const labels = '<label-row repeat.for="n of names" name.bind="n"></label-row>';

  it('are left out when every item starts with the same label, and when every key is the same', async () => {
    expect(await texts(labels, { names: ['Ada', 'Bob', 'Cid'] })).toEqual([]);
    expect(await texts('<name-card repeat.for="u of users; key: kind" name.bind="u.name"></name-card>', { users: users().map((u) => ({ ...u, kind: 'x' })) })).toEqual([]);
  });

  it('stay when one of them differs', async () => {
    expect(await texts('<name-card repeat.for="n of names" name.bind="n"></name-card>', { names: ['Open', 'Open', 'Paid'] })).toEqual([['name-card', 'Open'], ['name-card', 'Open'], ['name-card', 'Paid']]);
  });

  it('stay for a single item, also with two components in it', async () => {
    expect(await texts(labels, { names: ['Ada'] })).toEqual([['label-row', 'Type:']]);
    expect(await texts('<div repeat.for="u of users; key: id"><name-card name.bind="u.name"></name-card><name-card name.bind="u.name"></name-card></div>', { users: [{ id: 7, name: 'Ada' }] })).toEqual([['name-card', '7'], ['name-card', '7']]);
  });

  it('are judged for each repeat', async () => {
    expect(await texts(`${labels}<name-card repeat.for="n of names" name.bind="n"></name-card>`, { names: ['Ada', 'Bob'] })).toEqual([['name-card', 'Ada'], ['name-card', 'Bob']]);
  });

  it('count as the same when they differ only behind the cut', async () => {
    expect(await texts('<name-card repeat.for="n of names" name.bind="n"></name-card>', { names: [`${'x'.repeat(20)}1`, `${'x'.repeat(20)}2`] })).toEqual([]);
  });

  it('do not count an item without a text', async () => {
    const items = [{ name: 'Open' }, { name: 'abc-1', token: 'abc-1' }];
    const markup = '<name-card repeat.for="i of items" name.bind="i.name"></name-card>';
    expect(await texts(markup, { items })).toEqual([['name-card', 'Open']]);
    expect(await texts(markup, { items: [items[0], ...items] })).toEqual([]);
  });
});

describe('item text and Hide values', () => {
  it('shows nothing when the key of the repeat is a hidden key', async () => {
    expect(await texts('<name-card repeat.for="u of users; key: token" name.bind="u.name"></name-card>', { users: users() })).toEqual([]);
    expect(await texts('<name-card repeat.for="u of users; key.bind: u.token" name.bind="u.name"></name-card>', { users: users() })).toEqual([]);
    expect(await texts('<name-card repeat.for="u of users; key: token" name.bind="u.name"></name-card>', { users: users() }, '')).toEqual([['name-card', 'abc-1'], ['name-card', 'abc-2']]);
  });

  it('shows nothing when the text is the value of a hidden property of the component', async () => {
    const markup = '<token-row repeat.for="t of list" token.bind="t"></token-row>';
    expect(await texts(markup, { list: ['abc-1'] })).toEqual([]);
    expect(await texts(markup, { list: ['abc-1'] }, '^other$')).toEqual([['token-row', 'abc-1']]);
  });

  it('shows nothing when the text is a hidden value of the repeated item or its local', async () => {
    expect(await texts('<entry-row repeat.for="u of users" entry.bind="u"></entry-row>', { users: users() })).toEqual([]);
    expect(await texts('<name-card repeat.for="u of users" name.bind="u.token"></name-card>', { users: users() })).toEqual([]);
    expect(await texts('<name-card repeat.for="token of list" name.bind="token"></name-card>', { list: ['abc-1'] })).toEqual([]);
  });

  it('keeps another text of an item that also holds a hidden value', async () => {
    expect(await texts('<name-card repeat.for="u of users" name.bind="u.name"></name-card>', { users: users() })).toEqual([['name-card', 'John Doe'], ['name-card', 'Jane Smith']]);
  });

  it('shows nothing when the text is a hidden value deep in the item', async () => {
    const show = (tag: string, entry: object) => texts(`<${tag} repeat.for="e of list" entry.bind="e" auth.bind="e.auth"></${tag}>`, { list: [entry] });
    expect(await show('deep-row', { auth: { password: 'hunter22' } })).toEqual([]);
    expect(await show('deep-row', { auth: new Login() })).toEqual([]);
    expect(await show('auth-row', { auth: new Login() })).toEqual([]);
    expect(await show('list-row', { logins: [{ password: 'hunter22' }] })).toEqual([]);
    expect(await show('map-row', { fields: new Map([['password', 'hunter22']]) })).toEqual([]);
  });

  it('shows nothing when the text is a hidden value of a component inside', async () => {
    const markup = '<wrap-row repeat.for="code of codes" code.bind="code"></wrap-row>';
    expect(await texts(markup, { codes: ['abc-9'] })).toEqual([]);
    expect(await texts(markup, { codes: ['abc-9'] }, '^other$')).toEqual([['wrap-row', 'abc-9']]);
  });

  it('shows nothing when the text holds a part of a hidden value, but passes over parts of three characters or less', async () => {
    expect(await texts('<slice-row repeat.for="t of list" token.bind="t"></slice-row>', { list: ['abcdefghijklm'] })).toEqual([]);
    expect(await texts('<name-card repeat.for="u of users" name.bind="u.name"></name-card>', { users: [{ name: 'Ada', token: 'xAdaz' }] })).toEqual([['name-card', 'Ada']]);
  });

  it('shows nothing when the key is the value of a hidden property', async () => {
    const markup = '<name-card repeat.for="u of users; key: id" name.bind="u.name"></name-card>';
    expect(await texts(markup, { users: [{ id: 'abc-1', name: 'Ada', token: 'abc-1' }] })).toEqual([]);
    expect(await texts(markup, { users: [{ id: 'abc-1', name: 'Ada', token: 'abc-1' }] }, '')).toEqual([['name-card', 'abc-1']]);
  });

  it('keeps the text of a component with a service that has a hidden name, and of items that lead back to their list', async () => {
    expect(await texts('<service-row repeat.for="n of names" name.bind="n"></service-row>', { names: ['Ada'] })).toEqual([['service-row', 'Ada']]);
    const list: any[] = ['Ada', 'Bob'].map((name, i) => ({ name, token: `abc-${i}` }));
    for (const item of list) item.all = list;
    expect(await texts('<name-card repeat.for="u of list" name.bind="u.name"></name-card>', { list })).toEqual([['name-card', 'Ada'], ['name-card', 'Bob']]);
  });

  it('shows nothing for an item, or an object around the repeat, that leads to more hidden values than can be compared', async () => {
    const all = Array.from({ length: 101 }, (_, i) => ({ token: `abc-${i}` }));
    const show = (list: object[]) => texts('<name-card repeat.for="u of users" name.bind="u.name"></name-card>', { users: [{ name: 'Ada', all: list }] });
    expect(await show(all.slice(1))).toEqual([['name-card', 'Ada']]);
    expect(await show(all)).toEqual([]);
    expect(await texts('<name-card repeat.for="n of names" name.bind="n"></name-card>', { names: ['Ada'], all })).toEqual([]);
  });

  it('shows nothing when a parent passes a hidden value under another name', async () => {
    const around = { password: 'hunter22', items: [1], groups: [{ items: [1], pin: 'x' }] };
    expect(await texts('<name-card repeat.for="i of items" name.bind="password"></name-card>', around)).toEqual([]);
    expect(await texts('<name-card repeat.for="i of items" name.bind="password"></name-card>', around, '^other$')).toEqual([['name-card', 'hunter22']]);
    expect(await texts('<div repeat.for="g of groups"><name-card repeat.for="i of g.items" name.bind="$parent.$parent.password"></name-card></div>', around)).toEqual([]);
    expect(await texts('<let password.bind="1234567"></let><name-card repeat.for="i of items" name.bind="password"></name-card>', { items: [1] })).toEqual([]);
  });

  it('keeps the text next to a service of the parent with a hidden name', async () => {
    expect(await texts('<name-card repeat.for="n of names" name.bind="n"></name-card>', { names: ['Ada'], api: new Service(), sessionService: new Service() })).toEqual([['name-card', 'Ada']]);
    expect(await texts('<name-card repeat.for="n of names" name.bind="n"></name-card>', { names: ['Ada'], session: { id: 1 } })).toEqual([]);
  });

  it('shows nothing when a parent passes a hidden value out of a class instance with a hidden name, and keeps the other texts', async () => {
    const around = { items: [1], session: new Session(), sessionService: new SessionService() };
    const show = (path: string, hide?: string) => texts(`<name-card repeat.for="i of items" name.bind="${path}"></name-card>`, around, hide);
    expect(await show('session.token')).toEqual([]);
    expect(await show('session.token', '^other$')).toEqual([['name-card', 'abc-123']]);
    expect(await show('sessionService.session.token')).toEqual([]);
    expect(await show('sessionService.current.password')).toEqual([]);
    expect(await show('session.user')).toEqual([['name-card', 'Ada']]);
  });

  it('runs no getter of the app', async () => {
    getterRuns = 0;
    expect(await texts('<getter-row repeat.for="n of names" name.bind="n"></getter-row>', { names: ['Ada'] })).toEqual([['getter-row', 'Ada']]);
    const item = Object.defineProperty({ name: 'Ada' }, 'token', { enumerable: true, get() { getterRuns++; return 'x'; } });
    expect(await texts('<name-card repeat.for="u of list" name.bind="u.name"></name-card>', { list: [item] })).toEqual([]);
    expect(getterRuns).toBe(0);
  });

  it('new keys let the panel read the tree again', () => {
    const post = spyOn(window, 'postMessage').mockImplementation(() => {});
    jest.useFakeTimers();
    try {
      const hooks = install({}).hooks as any;
      hooks.setStreaming(true);
      jest.advanceTimersByTime(1000);
      post.mockClear();
      hooks.setHideKeys('name');
      jest.advanceTimersByTime(1000);
      expect(post.mock.calls.flatMap(([data]: any[]) => data?.events ?? []).map((event: any) => event.kind)).toContain('tree-changed');
      hooks.setStreaming(false);
    } finally {
      jest.useRealTimers();
      post.mockRestore();
    }
  });
});

describe('item text on Aurelia 1', () => {
  const host = (html: string, tag = 'user-card') => Object.assign(document.createElement(tag), { innerHTML: html });
  const v1El = (viewModel: object, element: Node, first: Node | null = element.firstChild) => ({ behavior: { properties: [], elementName: 'user-card' }, viewModel, container: { element }, view: { controllers: [], firstChild: first } });
  const v1Repeat = (views: object[], viewModel = {}) => ({ behavior: { properties: [], attributeName: 'repeat', liftsContent: true }, viewModel: { key: 'key', value: 'value', local: 'user', viewSlot: { children: views }, ...viewModel }, container: { viewSlot: { children: views } } });
  const app = (repeat: object) => ({ behavior: { properties: [], elementName: 'app' }, viewModel: {}, container: {}, view: { controllers: [repeat] } });
  const read = (root: object, secret: RegExp | null = /token/i) => Object.values(readItemTexts([], [root], (() => { let n = 0; return () => `aui-${++n}`; })(), secret));

  it('is the first text it shows; its repeat has no key', () => {
    const cards = ['John Doe', 'Jane Smith'].map((name) => ({ controllers: [v1El({}, host(`<div>${name[0]}</div><h3>${name}</h3>`))], bindingContext: { user: { name } } }));
    expect(read(app(v1Repeat(cards)))).toEqual(['John Doe', 'Jane Smith']);
    expect(read(app(v1Repeat(cards)), /key/)).toEqual(['John Doe', 'Jane Smith']);
  });

  it('is left out when every item has the same, and stays for one item', () => {
    const cards = ['John Doe', 'Jane Smith'].map((name) => ({ controllers: [v1El({}, host(`<b>Type:</b><i>${name}</i>`))], bindingContext: { user: { name } } }));
    expect(read(app(v1Repeat(cards)))).toEqual([]);
    expect(read(app(v1Repeat(cards.slice(1))))).toEqual(['Type:']);
  });

  it('reads a containerless item up to its anchor', () => {
    const parent = host('<b>Ada</b><!--anchor--><i>after</i>', 'div');
    const empty = host('<!--first--><!--anchor--><i>after</i>', 'div');
    const views = [parent, empty].map((p) => ({ controllers: [v1El({}, p.querySelector('i')!.previousSibling!, p.firstChild)], bindingContext: {} }));
    expect(read(app(v1Repeat(views)))).toEqual(['Ada']);
  });

  it('leaves out a hidden value of a scope around the repeat', () => {
    class Page { password = 'hunter22'; }
    const page = { bindingContext: new Page(), parentOverrideContext: undefined };
    const view = (text: string) => {
      const bindingContext = { user: {} };
      return { controllers: [v1El({}, host(`<b>${text}</b>`))], bindingContext, overrideContext: { bindingContext, parentOverrideContext: page } };
    };
    expect(read(app(v1Repeat([view('hunter22'), view('Ada')])), /password/)).toEqual(['Ada']);
  });

  it('leaves out a text that a hidden bindable holds', () => {
    const viewModel = Object.defineProperty({}, '__observers__', { value: { token: { currentValue: 'abc-1' } } });
    Object.defineProperty(viewModel, 'token', { get: () => 'abc-1' });
    const view = (text: string) => ({ controllers: [v1El(viewModel, host(`<b>${text}</b>`))], bindingContext: {} });
    expect(read(app(v1Repeat([view('Token: abc-1'), view('Ada')])))).toEqual(['Ada']);
  });
});
