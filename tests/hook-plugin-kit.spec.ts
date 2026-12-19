import { describe, it, expect, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

describe('pluginKit', () => {
  it('gives the on-demand script the ids the component tree lists', async () => {
    document.body.innerHTML = '';
    spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    const fixture = createFixture('<span>${label}</span>', class { label = 'x'; }, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    const controller = (fixture.appHost as any).$au['au:resource:custom-element'];
    (fixture.appHost as any).$aurelia = { root: { controller }, container: fixture.container };
    const appId = hooks.getComponentTreeV2().apps[0].componentId;

    const kit = hooks.pluginKit();
    expect(kit.getInstanceId(controller)).toBe(appId);
    expect(kit.getController(appId) === controller).toBe(true);
    expect(kit.appRecords().some((record: any) => record.aurelia?.root?.controller === controller)).toBe(true);
    expect(typeof kit.sanitize).toBe('function');
    expect(typeof kit.unparse).toBe('function');
    expect(typeof kit.walkControllers).toBe('function');
    expect(typeof kit.listen).toBe('function');
    await fixture.stop(true);
  });
});
