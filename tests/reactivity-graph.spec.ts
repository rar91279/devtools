import { describe, it, expect } from 'bun:test';
import type { ReactivityNode, ReactivitySnapshot } from '@/shared/types';
import { buildGraph, layoutGraph, GRAPH_MAX_VERTICES, toneFor, type GraphLayout } from '@/sidebar/reactivity-graph';

const CW = 7;

const userCard = (): ReactivitySnapshot => ({
  nodes: [
    { key: 'initials', label: 'initials', isGetter: true, reads: [{ kind: 'this', label: 'name', key: 'name' }], usedBy: [{ kind: 'property', label: 'initials', bindingId: 'binding-1' }] },
    { key: 'name', label: 'name', isGetter: false, reads: [], usedBy: [{ kind: 'get', label: 'initials', key: 'initials' }, { kind: 'property', label: 'name', bindingId: 'binding-2' }] },
    { key: 'count', label: 'counter.count', isGetter: false, foreign: { path: 'counter.count', classHint: 'Gr' }, reads: [], usedBy: [{ kind: 'watch', label: 'onCount' }] },
  ],
});

const getter = (key: string, reads: string[], usedBy: ReactivityNode['usedBy'] = []): ReactivityNode => ({
  key,
  label: key,
  isGetter: true,
  reads: reads.map((r) => ({ kind: 'this', label: r, key: r })),
  usedBy,
});
const prop = (key: string): ReactivityNode => ({ key, label: key, isGetter: false, reads: [], usedBy: [] });

const column = (layout: GraphLayout, id: string) => layout.vertices.find((v) => v.id === id)!.column;
const columnIds = (layout: GraphLayout, c: number) => layout.columns[c];

describe('buildGraph', () => {
  it('creates node and reader vertices with merged edges and spoken names', () => {
    const graph = buildGraph(userCard());
    expect(graph.vertices.map((v) => v.id).sort()).toEqual(['b:binding-1', 'b:binding-2', 'n:foreign:counter.count', 'n:initials', 'n:name', 'w:onCount']);
    expect(graph.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual([
      'n:foreign:counter.count>w:onCount',
      'n:initials>b:binding-1',
      'n:name>b:binding-2',
      'n:name>n:initials',
    ]);
    const byId = Object.fromEntries(graph.vertices.map((v) => [v.id, v]));
    expect(byId['n:initials']).toMatchObject({ kind: 'getter', kindWord: 'get', name: 'initials, getter, 1 read, 1 used by', key: 'initials' });
    expect(byId['n:name']).toMatchObject({ kind: 'key', kindWord: '', name: 'name, 2 used by' });
    expect(byId['n:foreign:counter.count']).toMatchObject({ kind: 'foreign', label: 'counter.count', name: 'counter.count, class Gr, 1 used by' });
    expect(byId['b:binding-1']).toMatchObject({ kind: 'binding', kindWord: 'prop', name: 'initials, property binding', bindingId: 'binding-1', openable: true });
    expect(byId['w:onCount']).toMatchObject({ kind: 'watch', kindWord: 'watch', name: 'onCount, watcher', openable: false });
  });

  it('handles an empty or missing snapshot', () => {
    expect(buildGraph(null)).toEqual({ vertices: [], edges: [] });
  });
});

describe('layoutGraph', () => {
  it('puts properties first, getters in the middle and readers last', () => {
    const layout = layoutGraph(buildGraph(userCard()), CW);
    expect(column(layout, 'n:name')).toBe(0);
    expect(column(layout, 'n:foreign:counter.count')).toBe(0);
    expect(column(layout, 'n:initials')).toBe(1);
    expect(column(layout, 'b:binding-1')).toBe(2);
    expect(column(layout, 'w:onCount')).toBe(2);
    const name = layout.vertices.find((v) => v.id === 'n:name')!;
    const initials = layout.vertices.find((v) => v.id === 'n:initials')!;
    expect(initials.x).toBeGreaterThanOrEqual(name.x + name.width + 48);
    const edge = layout.edges.find((e) => e.from === 'n:name' && e.to === 'n:initials')!;
    expect(edge.d.startsWith(`M${name.x + name.width},${name.y + 10} C`)).toBe(true);
    expect(edge.d.endsWith(`${initials.x},${initials.y + 10}`)).toBe(true);
  });

  it('places getters by getter depth', () => {
    const layout = layoutGraph(buildGraph({ nodes: [getter('b', ['a']), getter('a', ['x']), prop('x')] }), CW);
    expect(column(layout, 'n:x')).toBe(0);
    expect(column(layout, 'n:a')).toBe(1);
    expect(column(layout, 'n:b')).toBe(2);
  });

  it('finishes on a getter cycle and keeps both edges', () => {
    const layout = layoutGraph(buildGraph({ nodes: [getter('a', ['b']), getter('b', ['a'])] }), CW);
    expect(layout.vertices).toHaveLength(2);
    expect(layout.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual(['n:a>n:b', 'n:b>n:a']);
  });

  it('orders later columns by the mean row of their sources, then column 0 by its targets', () => {
    const snapshot: ReactivitySnapshot = {
      nodes: [
        { ...prop('a'), usedBy: [{ kind: 'property', label: 'z', bindingId: 'z' }] },
        { ...prop('b'), usedBy: [{ kind: 'property', label: 'y', bindingId: 'y' }] },
        { ...prop('c'), usedBy: [{ kind: 'property', label: 'x', bindingId: 'x' }] },
      ],
    };
    const layout = layoutGraph(buildGraph(snapshot), CW);
    expect(columnIds(layout, 0)).toEqual(['n:a', 'n:b', 'n:c']);
    expect(columnIds(layout, 1)).toEqual(['b:z', 'b:y', 'b:x']);
  });

  it('clamps widths and ellipsizes long labels', () => {
    const long = 'x'.repeat(60);
    const layout = layoutGraph(buildGraph({ nodes: [prop('a'), { ...prop(long), usedBy: [{ kind: 'get', label: 'a', key: 'a' }] }] }), CW);
    const short = layout.vertices.find((v) => v.id === 'n:a')!;
    const wide = layout.vertices.find((v) => v.id === `n:${long}`)!;
    expect(short.width).toBe(60);
    expect(wide.width).toBe(180);
    expect(wide.text.endsWith('…')).toBe(true);
    expect(wide.text.length * CW).toBeLessThanOrEqual(180 - 12);
    expect(wide.label).toBe(long);
  });

  it('lays out 120 vertices quickly and reports the cap', () => {
    const nodes = Array.from({ length: 60 }, (_, i) => ({ ...prop(`p${i}`), usedBy: [{ kind: 'property' as const, label: `b${i}`, bindingId: `b${i}` }] }));
    const graph = buildGraph({ nodes });
    expect(graph.vertices).toHaveLength(GRAPH_MAX_VERTICES);
    const started = performance.now();
    layoutGraph(graph, CW);
    expect(performance.now() - started).toBeLessThan(50);
  });

  it('marks the active vertex, its neighbours and edges and dims the rest', () => {
    const layout = layoutGraph(buildGraph(userCard()), CW);
    const tone = toneFor(layout, 'n:initials');
    expect(tone['n:initials']).toBe('active');
    expect(tone['n:name']).toBe('related');
    expect(tone['b:binding-1']).toBe('related');
    expect(tone['b:binding-2']).toBe('dim');
    expect(tone['n:name>n:initials']).toBe('related');
    expect(tone['n:initials>b:binding-1']).toBe('related');
    expect(tone['n:name>b:binding-2']).toBe('dim');
    expect(toneFor(layout, null)).toEqual({});
  });
});
