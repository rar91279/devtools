import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomAttribute, CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import type { ComponentNode, ComponentTreeSnapshot } from '@/shared/types';

const UserCard = CustomElement.define({ name: 'user-card', template: '${name}', bindables: ['name'] }, class {});
const MyCard = CustomElement.define({ name: 'my-card', template: '<au-slot><b if.bind="fallback">x</b></au-slot>' }, class { fallback = true; });
const Toggle = CustomAttribute.define({ name: 'switch-it', bindables: ['value'] }, class { value: unknown; });
const hooks = install({}).hooks as any;

async function conditions(template: string, state: object = {}, options?: { cached: boolean }) {
  const App = class {};
  Object.assign(App.prototype, { open: true, users: [{ name: 'a', active: true }, { name: 'b', active: true }], mode: 'x' }, state);
  const fixture = createFixture(template, App, [UserCard, MyCard, Toggle, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] } };
  const tree = hooks.getComponentTreeV2(options) as ComponentTreeSnapshot;
  const out: Array<[string, string | undefined]> = [];
  const visit = (nodes: ComponentNode[]) => nodes.forEach((node) => {
    if (node.kind !== 'custom-element') out.push([node.name, node.condition]);
    visit(node.children);
  });
  visit(tree.apps);
  const plain = JSON.parse(JSON.stringify(tree));
  await fixture.stop(true);
  expect(plain).toEqual(tree);
  return out;
}

describe('condition of if and switch in the Aurelia 2 tree', () => {
  it('reads an if in the component itself', async () => {
    expect(await conditions('<p if.bind="open && users.length">x</p>')).toEqual([['if', 'open&&users.length']]);
  });

  it('drops only the parentheses unparsing puts around the whole expression', async () => {
    expect(await conditions('<p if.bind="!open">x</p><p if.bind="(open || mode).length">x</p><p if.bind="open ? users : mode">x</p>')).toEqual([
      ['if', '!open'],
      ['if', '(open||mode).length'],
      ['if', 'open?users:mode'],
    ]);
  });

  it('reads every if of a repeated element', async () => {
    expect(await conditions('<user-card repeat.for="user of users" if.bind="user.active" name.bind="user.name"></user-card>')).toEqual([
      ['repeat', undefined],
      ['if', 'user.active'],
      ['if', 'user.active'],
    ]);
  });

  it('reads an if inside another if and inside a repeat view', async () => {
    expect(await conditions('<div if.bind="open"><p if.bind="mode">x</p><i repeat.for="user of users"><b if.bind="user.name">x</b></i></div>')).toEqual([
      ['if', 'open'],
      ['if', 'mode'],
      ['repeat', undefined],
      ['if', 'user.name'],
      ['if', 'user.name'],
    ]);
  });

  it('reads an if in projected content, also inside another if', async () => {
    const nested = await conditions('<my-card><p if.bind="open"><i if.bind="mode">x</i></p></my-card>');
    expect(nested.map(([, condition]) => condition).sort()).toEqual(['mode', 'open']);
    expect(await conditions('<my-card><p au-slot if.bind="open">x</p></my-card>')).toEqual([['if', 'open']]);
  });

  it('reads an if in the fallback content of a slot', async () => {
    expect(await conditions('<my-card></my-card>')).toEqual([['if', 'fallback']]);
  });

  it('reads an if in a template au-compose renders', async () => {
    expect(await conditions('<au-compose template.bind="card"></au-compose>', { card: '<p if.bind="title">x</p>' })).toEqual([['if', 'title']]);
  });

  it('reads a switch, and gives case and else none', async () => {
    const rows = await conditions('<div switch.bind="mode"><p case="x">x</p><p default-case>y</p></div><p if.bind="!open">a</p><p else>b</p>');
    expect(rows.filter(([, condition]) => condition)).toEqual([['switch', 'mode'], ['if', '!open']]);
    expect(rows.map(([name]) => name)).toEqual(expect.arrayContaining(['case', 'else']));
  });

  it('gives an if with a literal value and other attributes with a bound value none', async () => {
    expect(await conditions('<p if="true">x</p><p switch-it.bind="mode">x</p>')).toEqual([['if', undefined], ['switch-it', undefined]]);
  });

  it('reads an if kept in a hidden, cached view', async () => {
    const App = class { open = true; mode = 'x'; };
    const fixture = createFixture('<div if.bind="open"><p if.bind="mode">x</p></div>', App, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] } };
    fixture.component.open = false;
    await new Promise((done) => setTimeout(done, 20));
    const [outer] = hooks.getComponentTreeV2({ cached: true }).apps[0].children;
    expect([outer.condition, outer.children[0]?.inactive, outer.children[0]?.condition]).toEqual(['open', true, 'mode']);
    await fixture.stop(true);
  });

  it('sends at most 200 characters', async () => {
    const [[, condition]] = await conditions(`<p if.bind="${'users.length + '.repeat(30)}1">x</p>`);
    expect(condition).toHaveLength(200);
  });
});
