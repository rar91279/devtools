import type { ComponentNode } from './types';

export type PathStep = { name: string; nth: number };

/** Names from the app root down to the node, each with its position among same-name siblings */
export function selectionPath(nodes: ComponentNode[], id: string): PathStep[] | null {
  for (const node of nodes) {
    const rest = node.componentId === id ? [] : selectionPath(node.children, id);
    if (rest) return [{ name: node.name, nth: nodes.filter((n) => n.name === node.name).indexOf(node) }, ...rest];
  }
  return null;
}

/** The node at the path, or the deepest one on it that is there; depth counts the matched steps */
export function matchPath(nodes: ComponentNode[], path: PathStep[]): { id: string; depth: number } | null {
  let found: { id: string; depth: number } | null = null;
  for (const [depth, step] of path.entries()) {
    const node = nodes.filter((n) => n.name === step.name)[step.nth];
    if (!node) break;
    found = { id: node.componentId, depth: depth + 1 };
    nodes = node.children;
  }
  return found;
}

/** How long the selection and the watches of a reloaded page are looked for */
export const RESTORE_MS = 5000;
