import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

const Greeting = CustomElement.define({ name: 'greeting-card', template: '<span>${firstName}</span>' }, class { firstName = 'Ann'; });

describe('bindings row', () => {
  it('shows no bindings row on Aurelia 2 and keeps the expression hint', async () => {
    const { hooks } = install({});
    const fixture = createFixture('<greeting-card id="card"></greeting-card>', class {}, [Greeting, Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    try {
      const rows = hooks.getCustomElementInfo(fixture.appHost.querySelector('#card'), false)?.customElementInfo?.properties ?? [];
      expect(rows.map((row: any) => row.name)).not.toContain('bindings');
      expect(rows.find((row: any) => row.name === 'firstName')?.expression).toBe('firstName');
    } finally {
      await fixture.stop(true);
    }
  });

  const firstName = { $kind: 'Interpolation', parts: ['', ''], expressions: [{ $kind: 'AccessScope', name: 'firstName', ancestor: 0 }] };
  const v1Rows = (viewModel: object) => {
    const { hooks } = install({});
    const element = document.createElement('greeting-card');
    const controller = { behavior: { elementName: 'greeting-card', properties: [] }, viewModel, view: { bindings: [{ sourceExpression: firstName }], controllers: [] } };
    (element as any).au = { controller };
    return hooks.getCustomElementInfo(element, false)?.customElementInfo?.properties ?? [];
  };

  it('shows no bindings row for the view bindings on Aurelia 1 and keeps the expression hint', () => {
    const rows = v1Rows({ firstName: 'Ann' });
    expect(rows.map((row: any) => row.name)).not.toContain('bindings');
    expect(rows.find((row: any) => row.name === 'firstName')?.expression).toBe('${firstName}');
  });

  it('lists an Aurelia 1 view-model own bindings field once', () => {
    const rows = v1Rows({ firstName: 'Ann', bindings: ['own'] }).filter((row: any) => row.name === 'bindings');
    expect(rows.length).toBe(1);
    expect(rows[0].debugId).toBeDefined();
  });
});
