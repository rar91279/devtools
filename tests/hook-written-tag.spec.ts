import { describe, it, expect, beforeEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

const UserCard = CustomElement.define({ name: 'user-card', template: '<span>card</span>', aliases: ['person-card'] }, class {});

class App {
  cardType = UserCard;
}

describe('written tag', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  beforeEach(() => {
    hooks = install({}).hooks;
  });

  it('gives the inspector info the alias an Aurelia 2 element is written under, and nothing for its own name or composed content', async () => {
    const fixture = createFixture('<person-card id="aliased"></person-card><user-card id="plain"></user-card><au-compose component.bind="cardType" id="composed"></au-compose>', App, [UserCard, Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    const tag = (selector: string) => {
      const info = hooks.getCustomElementInfo(fixture.appHost.querySelector(selector), false)?.customElementInfo;
      return [info?.name, info?.tag ?? null];
    };
    expect([tag('#aliased'), tag('#plain'), tag('#composed')]).toEqual([['user-card', 'person-card'], ['user-card', null], ['user-card', null]]);
    await fixture.tearDown();
  });
});
