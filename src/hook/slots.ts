import type { HookCallError, SlotSnapshot } from '../shared/types';
import { DETACHED } from './error-text';
import { isCustomElement } from './natives';

type Controller = any;

interface SlotEntry {
  name: string;
  nodes: Node[];
}

const isFilled = (node: Node): boolean => node.nodeType === Node.ELEMENT_NODE || !!node.textContent?.trim();

// au-slot is containerless, so it is found on the controller tree (public children, name and nodes), not in the DOM
function collectAuSlots(controller: Controller, entries: SlotEntry[]): void {
  for (const child of controller?.children ?? []) {
    if (!isCustomElement(child)) collectAuSlots(child, entries);
    else if (child.definition?.name === 'au-slot') entries.push({ name: child.viewModel?.name || 'default', nodes: [...(child.viewModel?.nodes ?? [])] });
  }
}

// shortcut: an au-slot showing its fallback content counts as filled; telling them apart needs Aurelia internals
function slotEntries(controller: Controller): SlotEntry[] {
  const entries: SlotEntry[] = [];
  collectAuSlots(controller, entries);
  // aurelia-templating keeps the host on the element container
  const host = controller.host || controller.view?.host || controller.container?.element;
  const root: ParentNode | undefined = host?.shadowRoot ?? host;
  root?.querySelectorAll?.('slot').forEach((slot) => {
    entries.push({ name: slot.getAttribute('name') || 'default', nodes: slot.assignedNodes ? slot.assignedNodes() : [] });
  });
  return entries;
}

export function slotInfo(controller: Controller): SlotSnapshot | null {
  if (!controller) return null;
  try {
    const slots = slotEntries(controller).map(({ name, nodes }) => ({ name, hasContent: nodes.some(isFilled), nodeCount: nodes.length }));
    return { slots, hasDefaultSlot: slots.some((slot) => slot.name === 'default') };
  } catch {
    return null;
  }
}

/** The node Reveal in Elements selects for the slot at this index of slotInfo: its first projected element, else its first non-blank node */
export function slotNode(controller: Controller, index: number): Node | HookCallError {
  if (!controller) return DETACHED;
  const nodes = slotEntries(controller)[index]?.nodes ?? [];
  return nodes.find((node) => node.nodeType === Node.ELEMENT_NODE) ?? nodes.find(isFilled) ?? { error: 'empty' };
}
