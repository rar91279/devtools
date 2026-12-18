import { describe, it, expect, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

describe('hook getRecentUpdates', () => {
  it('returns the updates with whether the Timeline records', async () => {
    document.body.innerHTML = '';
    const log = spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    const fixture = createFixture('<span>${name}</span>', class { name = 'a'; }, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
    const appId = hooks.getComponentTreeV2().apps[0].componentId;

    expect(hooks.getRecentUpdates(appId)).toEqual({ updates: [], recording: false });
    hooks.configureTimeline({ recording: true });
    expect(hooks.getRecentUpdates(appId)).toEqual({ updates: [], recording: true });
    expect(hooks.getRecentUpdates('aui-999999')).toEqual({ error: 'gone' });

    hooks.configureTimeline({ recording: false });
    log.mockRestore();
    await fixture.stop(true);
  });
});
