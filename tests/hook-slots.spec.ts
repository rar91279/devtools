import { describe, it, expect } from 'bun:test';
import { slotInfo, slotNode } from '@/hook/slots';

const text = (value: string) => document.createTextNode(value);
const el = (tag: string, id = '') => Object.assign(document.createElement(tag), { id });

function auSlot(name: string, nodes: Node[]) {
  return { vmKind: 'customElement', definition: { name: 'au-slot' }, viewModel: { name, nodes } };
}

function v2(children: any[]) {
  return { vmKind: 'customElement', definition: { name: 'user-card', key: 'au:resource:custom-element:user-card' }, host: el('user-card'), children };
}

describe('hook slots', () => {
  it('lists au-slots from the controller tree, through template controllers but not into child elements', () => {
    const nested = v2([auSlot('inner', [el('b')])]);
    const controller = v2([
      auSlot('default', [text('\n  '), el('span', 'projected')]),
      { vmKind: 'customAttribute', children: [{ vmKind: 'synthetic', children: [auSlot('footer', [text('  ')])] }] },
      nested,
    ]);
    expect(slotInfo(controller)).toEqual({
      slots: [
        { name: 'default', hasContent: true, nodeCount: 2 },
        { name: 'footer', hasContent: false, nodeCount: 1 },
      ],
      hasDefaultSlot: true,
    });
  });

  it('returns the first projected element, else the first non-blank node, else empty', () => {
    const lone = text(' hello ');
    const controller = v2([
      auSlot('default', [text('\n'), el('span', 'first'), el('i')]),
      auSlot('label', [text('\n'), lone]),
      auSlot('footer', [text('  ')]),
    ]);
    expect((slotNode(controller, 0) as Element).id).toBe('first');
    expect(slotNode(controller, 1) === lone).toBe(true);
    expect(slotNode(controller, 2)).toEqual({ error: 'empty' });
    expect(slotNode(controller, 3)).toEqual({ error: 'empty' });
    expect(slotNode(null, 0)).toEqual({ error: 'This component is no longer on the page.' });
  });

  it('reads native slots from the shadow root, also for an Aurelia 1 controller', () => {
    const host = el('v1-card');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<slot></slot><slot name="footer"></slot>';
    host.appendChild(el('p', 'light'));
    const controller = { behavior: { elementName: 'v1-card' }, viewModel: {}, container: { element: host } };
    expect(slotInfo(controller)?.slots.map((slot) => [slot.name, slot.hasContent])).toEqual([['default', true], ['footer', false]]);
    expect((slotNode(controller, 0) as Element).id).toBe('light');
    expect(slotNode(controller, 1)).toEqual({ error: 'empty' });
    host.remove();
  });
});
