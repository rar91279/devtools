import { describe, it, expect } from 'bun:test';
import { createTemplateSnapshots } from '@/hook/template-snapshot';

const { extractTemplateSnapshot } = createTemplateSnapshots({ detectControllerVersion: (c: any) => (c.behavior ? 1 : 2), formatPreview: String }) as any;

describe('Template section tags', () => {
  it('reads containerless and shadow DOM of an Aurelia 1 element', () => {
    expect(extractTemplateSnapshot({ behavior: { elementName: 'plain-note', containerless: true }, view: { bindings: [], controllers: [], slots: {} } }))
      .toMatchObject({ isContainerless: true, shadowMode: 'none', hasSlots: false });
    expect(extractTemplateSnapshot({ behavior: { elementName: 'shadow-card', usesShadowDOM: true }, view: { bindings: [], controllers: [] } }))
      .toMatchObject({ isContainerless: false, shadowMode: 'open' });
  });

  it('keeps the Aurelia 2 tags', () => {
    expect(extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'x', containerless: true, hasSlots: true, shadowOptions: { mode: 'closed' } }, bindings: [], children: [] }))
      .toMatchObject({ isContainerless: true, shadowMode: 'closed', hasSlots: true });
  });
});
