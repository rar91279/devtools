import { describe, it, expect, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { creationTools } from '@/hook-plugins/creations';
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
    expect(kit.appRecords().some((record: any) => record.aurelia?.root?.controller === controller)).toBe(true);
    expect(typeof kit.listen).toBe('function');
    await fixture.stop(true);
  });

  it('gives Record creations every helper it needs', () => {
    spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    const { startCreations, stopCreations } = creationTools({ ...hooks.pluginKit(), appRecords: () => [] });
    expect(startCreations()).toMatchObject({ on: true });
    expect(stopCreations()).toMatchObject({ on: false });
    expect(hooks.pluginKit().callerStack(1).split('\n').length).toBe(1);
  });

  it('Row function: records plugins rows unbound only while recording', () => {
    spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    const { record } = hooks.pluginKit();
    hooks.configureTimeline({ recording: true, layers: ['plugins'], bufferSize: 500 });
    record('i18n', { title: 'Locale en → de' });
    hooks.configureTimeline({ recording: false });
    record('i18n', { title: 'Locale de → en' });
    const rows = hooks.getTimeline().rows.map((r: any) => [r.layer, r.title, r.detail?.Plugin]);
    expect(rows).toEqual([['plugins', 'Locale en → de', 'i18n']]);
  });
});
