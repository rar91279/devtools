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

  it('keeps the bindings row on Aurelia 1', () => {
    const { hooks } = install({});
    const firstName = { $kind: 'Interpolation', parts: ['', ''], expressions: [{ $kind: 'AccessScope', name: 'firstName', ancestor: 0 }] };
    const element = document.createElement('greeting-card');
    const controller = { behavior: { elementName: 'greeting-card', properties: [] }, viewModel: { firstName: 'Ann' }, view: { bindings: [{ sourceExpression: firstName }], controllers: [] } };
    (element as any).au = { controller };
    const rows = hooks.getCustomElementInfo(element, false)?.customElementInfo?.properties ?? [];
    expect(rows.map((row: any) => row.name)).toContain('bindings');
  });
});
