import { describe, it, expect, beforeEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

const FrameBox = CustomElement.define({ name: 'frame-box', template: '<div class="frame-box"><au-slot></au-slot></div>' }, class {});
const UserCard = CustomElement.define({ name: 'user-card', template: '<span>${name}</span>', bindables: ['name'] }, class { name = ''; });

const TEMPLATE = `
  <frame-box id="frame"><user-card repeat.for="u of users.slice(0, 1)" id="repeated" name.bind="u.name"></user-card></frame-box>
  <frame-box id="single"><user-card id="projected" name.bind="users[0].name"></user-card></frame-box>
  <frame-box id="outer"><frame-box id="inner"><user-card id="nested" name.bind="users[0].name"></user-card></frame-box></frame-box>
  <au-compose template="<div><user-card id='composed' name.bind='users[0].name'></user-card></div>"></au-compose>
  <au-compose component.bind="cardType" id="composed-vm"></au-compose>
  <user-card id="plain" name.bind="users[0].name"></user-card>`;

class App {
  users = [{ name: 'Ann' }];
  cardType = UserCard;
}

describe('declared in', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  beforeEach(() => {
    hooks = install({}).hooks;
  });

  async function render() {
    const fixture = createFixture(TEMPLATE, App, [FrameBox, UserCard, Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    const appName = (fixture.appHost as any).$au['au:resource:custom-element'].definition.name;
    const declaredIn = (selector: string) => hooks.getCustomElementInfo(fixture.appHost.querySelector(selector), false)?.customElementInfo?.declaredIn;
    return { appHost: fixture.appHost, tearDown: () => fixture.tearDown(), appName, declaredIn };
  }

  it('names the outer component of a projected element', async () => {
    const { declaredIn, appName, tearDown } = await render();
    expect(declaredIn('#projected')?.name).toBe(appName);
    expect(declaredIn('#projected')?.componentId).toMatch(/^aui-/);
    await tearDown();
  });

  it('walks through a repeat inside the projection and a nested projection', async () => {
    const { declaredIn, appName, tearDown } = await render();
    expect([declaredIn('#repeated')?.name, declaredIn('#inner')?.name, declaredIn('#nested')?.name]).toEqual([appName, appName, appName]);
    await tearDown();
  });

  it('gives an ordinary child, a slot host and composed content none', async () => {
    const { declaredIn, appHost, tearDown } = await render();
    const composedVm = appHost.querySelector('#composed-vm');
    expect(composedVm?.tagName).toBe('USER-CARD');
    expect([declaredIn('#plain'), declaredIn('#frame'), declaredIn('#outer'), declaredIn('#composed'), hooks.getCustomElementInfo(composedVm, false)?.customElementInfo?.declaredIn]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    await tearDown();
  });

  it('gives routed content none', () => {
    const appVm: any = {};
    const app: any = { vmKind: 'customElement', definition: { name: 'app', key: 'au:resource:custom-element:app', bindables: {} }, viewModel: appVm, parent: null };
    app.scope = { bindingContext: appVm, parent: null };
    appVm.$controller = app;
    const viewportVm: any = {};
    const viewport: any = { vmKind: 'customElement', definition: { name: 'au-viewport', key: 'au:resource:custom-element:au-viewport', bindables: {} }, viewModel: viewportVm, parent: app };
    viewport.scope = { bindingContext: viewportVm, parent: app.scope };
    viewportVm.$controller = viewport;
    const el = document.createElement('home-page');
    const page: any = { vmKind: 'customElement', definition: { name: 'home-page', key: 'au:resource:custom-element:home-page', bindables: {} }, viewModel: {}, host: el, parent: viewport, isActive: true };
    (el as any).$au = { 'au:resource:custom-element': page };
    document.body.appendChild(el);
    expect(hooks.getCustomElementInfo(el, false)?.customElementInfo?.declaredIn).toBeUndefined();
    el.remove();
  });

  it('gives an aurelia 1 controller none', () => {
    const el = document.createElement('user-card');
    (el as any).au = { controller: { behavior: { elementName: 'user-card', properties: [] }, viewModel: { name: 'Ann' }, view: {} } };
    document.body.appendChild(el);
    const info = hooks.getCustomElementInfo(el, false)?.customElementInfo;
    expect(info?.name).toBe('user-card');
    expect(info?.declaredIn).toBeUndefined();
    el.remove();
  });
});
