import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { TreeView, type TreeItem } from '@/sidebar/components/tree-view';
import { defineElement } from './helpers';

const median = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];

describe.skipIf(!process.env.TREE_BENCH)('tree view apply bench (TREE_BENCH=1)', () => {
  it('applies a 5,000-row tree', async () => {
    const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
    const tree = (round: number): TreeItem[] => [{ id: 'app', label: 'app', children: Array.from({ length: 5000 }, (_, i) => ({ id: `r${round}-${i}`, label: 'many-item', children: [] })) }];
    const fixture = createFixture(
      '<tree-view nodes.bind="nodes" selected-id.bind="null" filter.bind="\'\'" search.bind="null" hints.bind="{}" hint-descriptions.bind="{}" hover-id.bind="null"></tree-view>',
      class { nodes: TreeItem[] = []; },
      [TreeViewElement, Registration.instance(IPlatform, PLATFORM)],
    );
    await fixture.startPromise;
    const runs: number[] = [];
    for (let round = 0; round < 5; round++) {
      const start = performance.now();
      (fixture.component as { nodes: TreeItem[] }).nodes = tree(round);
      await tasksSettled();
      runs.push(performance.now() - start);
    }
    console.log(`TREE_BENCH tree-view 5,000 rows: apply median ${median(runs).toFixed(1)} ms [${runs.map((t) => t.toFixed(1)).join(', ')}], ${fixture.appHost.querySelectorAll('[role="treeitem"]').length} rows rendered`);
    expect(runs.length).toBe(5);
    await fixture.stop(true);
  }, 120000);
});
