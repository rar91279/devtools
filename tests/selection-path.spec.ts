import { describe, it, expect } from 'bun:test';
import { matchPath, selectionPath } from '@/panel/tabs/selection-path';
import type { ComponentNode } from '@/shared/types';

const node = (componentId: string, name: string, children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
const apps = (prefix: string) => [
  node(`${prefix}1`, 'app', [node(`${prefix}2`, 'nav-bar'), node(`${prefix}3`, 'repeat', [node(`${prefix}4`, 'user-card'), node(`${prefix}5`, 'user-card')])]),
  node(`${prefix}6`, 'app', [node(`${prefix}7`, 'user-card')]),
];

describe('selection path', () => {
  it('keeps names and same-name positions from the root', () => {
    expect(selectionPath(apps('a'), 'a5')).toEqual([{ name: 'app', nth: 0 }, { name: 'repeat', nth: 0 }, { name: 'user-card', nth: 1 }]);
    expect(selectionPath(apps('a'), 'a7')).toEqual([{ name: 'app', nth: 1 }, { name: 'user-card', nth: 0 }]);
    expect(selectionPath(apps('a'), 'zz')).toBeNull();
  });

  it('finds the same component in a tree with new ids', () => {
    expect(matchPath(apps('b'), selectionPath(apps('a'), 'a5')!)).toEqual({ id: 'b5', depth: 3 });
    expect(matchPath(apps('b'), selectionPath(apps('a'), 'a7')!)).toEqual({ id: 'b7', depth: 2 });
  });

  it('returns the deepest ancestor still there', () => {
    const path = [{ name: 'app', nth: 0 }, { name: 'repeat', nth: 0 }, { name: 'user-card', nth: 5 }];
    expect(matchPath(apps('b'), path)).toEqual({ id: 'b3', depth: 2 });
  });

  it('returns null when not even the app is there', () => {
    expect(matchPath(apps('b'), [{ name: 'app', nth: 2 }])).toBeNull();
    expect(matchPath([], [{ name: 'app', nth: 0 }])).toBeNull();
  });
});
