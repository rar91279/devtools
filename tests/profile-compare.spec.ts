import { describe, it, expect } from 'bun:test';
import { compareActivities, matchActivity, summed } from '@/shared/profile-compare';
import type { Activity, WaterfallSpan } from '@/shared/types';

const span = (id: number, kind: WaterfallSpan['kind'], label: string, start: number, end: number, name?: string): WaterfallSpan => ({ id, parent: null, kind, label, start, end, ...(name ? { name } : {}) });
const activity = (index: number, text: string, spans: WaterfallSpan[] = [], kind: Activity['trigger']['kind'] = 'event', start = 0, end = 1000): Activity => ({ index, start, end, trigger: { kind, text }, spans });

describe('matchActivity', () => {
  const before = [activity(0, 'Page load', [], 'navigation'), activity(1, 'click → open(1)'), activity(2, 'click → close()')];

  it('takes the first activity with the same trigger', () => {
    expect(matchActivity(activity(0, 'click → open(1)'), before)).toBe(1);
  });

  it('needs the same trigger kind for a text match', () => {
    expect(matchActivity(activity(5, 'Page load', [], 'event'), before)).toBeNull();
  });

  it('falls back to the same position, else null', () => {
    expect(matchActivity(activity(2, 'click → other()'), before)).toBe(2);
    expect(matchActivity(activity(3, 'click → other()'), before)).toBeNull();
  });
});

describe('compareActivities', () => {
  const BEFORE = activity(0, 'click', [span(1, 'router-hook', 'loading', 0, 6, 'user-detail'), span(2, 'router-hook', 'loading', 10, 14, 'user-detail'), span(3, 'activate', 'activate', 20, 24, 'user-card'), span(4, 'render', 'same', 0, 5, 'x')]);
  const AFTER = activity(0, 'click', [span(1, 'router-hook', 'loading', 0, 22.3, 'user-detail'), span(4, 'render', 'same', 0, 5, 'x'), span(5, 'request', 'GET /a', 0, 1)]);

  it('sums spans per component, kind and label, sorts by the largest change and counts unchanged rows apart', () => {
    const { rows, more, unchanged } = compareActivities(BEFORE, AFTER);
    expect([more, unchanged]).toEqual([0, 1]);
    expect(rows.map((r) => [r.component, r.step, r.before, r.after, r.change])).toEqual([
      ['user-detail', 'loading', 10, 22.3, 12.3],
      ['user-card', 'activate', 4, null, -4],
      ['', 'GET /a', null, 1, 1],
    ]);
  });

  it('treats a missing before activity as all new', () => {
    const { rows } = compareActivities(null, AFTER);
    expect(rows.map((r) => [r.step, r.before, r.after])).toEqual([
      ['loading', null, 22.3],
      ['same', null, 5],
      ['GET /a', null, 1],
    ]);
  });

  it('leaves the component name out of Step', () => {
    const after = activity(0, 'click', [span(1, 'compile', 'user-detail template compiled', 0, 3, 'user-detail'), span(2, 'render', 'user-detail rendered', 3, 4, 'user-detail')]);
    expect(compareActivities(null, after).rows.map((r) => [r.component, r.step])).toEqual([
      ['user-detail', 'template compiled'],
      ['user-detail', 'rendered'],
    ]);
  });

  it('shows at most 200 rows and counts the rest', () => {
    const many = activity(0, 'click', Array.from({ length: 212 }, (_, i) => span(i, 'hook', `h${i}`, 0, i + 1, 'c')));
    const { rows, more } = compareActivities(null, many);
    expect([rows.length, more, rows[0].step, rows[199].step]).toEqual([200, 12, 'h211', 'h12']);
  });
});

describe('summed', () => {
  it('compares like the whole activity, with one span per row', () => {
    const before = activity(0, 'click', [span(1, 'hook', 'attached', 0, 3, 'list'), span(2, 'hook', 'attached', 5, 6, 'list'), span(3, 'update', 'list updates', 6, 9, 'list'), span(4, 'request', 'GET /a|b', 6, 9)]);
    const after = activity(0, 'click', [span(1, 'hook', 'attached', 0, 10, 'list'), span(2, 'request', 'GET /a|b', 6, 8)]);
    expect(summed(before).spans.length).toBe(3);
    expect(compareActivities(JSON.parse(JSON.stringify(summed(before))), after)).toEqual(compareActivities(before, after));
    expect(matchActivity(after, [summed(before)])).toBe(0);
  });
});
