import { describe, it, expect } from 'bun:test';
import { compareActivities, matchActivity } from '@/panel/profile-compare';
import type { Activity, SlowInteraction, WaterfallSpan } from '@/shared/types';

const span = (id: number, kind: WaterfallSpan['kind'], label: string, start: number, end: number, name?: string): WaterfallSpan => ({ id, parent: null, kind, label, start, end, ...(name ? { name } : {}) });
const activity = (index: number, text: string, spans: WaterfallSpan[] = [], kind: Activity['trigger']['kind'] = 'event', start = 0, end = 1000): Activity => ({ index, start, end, trigger: { kind, text }, spans });
const slow = (start: number, duration: number): SlowInteraction => ({ type: 'click', target: 'button', start, duration, inputDelay: 0, processing: duration, presentation: 0 });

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

  it('sums spans per component, kind and label and sorts by the largest change', () => {
    const { rows, more } = compareActivities(BEFORE, AFTER, [], []);
    expect(more).toBe(0);
    expect(rows.map((r) => [r.component, r.step, r.before, r.after, r.change])).toEqual([
      ['user-detail', 'loading', 10, 22.3, 12.3],
      ['user-card', 'activate', 4, null, -4],
      ['–', 'GET /a', null, 1, 1],
      ['x', 'same', 5, 5, 0],
      ['–', 'Slow interactions', null, null, 0],
    ]);
  });

  it('treats a missing before activity as all new', () => {
    const { rows } = compareActivities(null, AFTER, [], []);
    expect(rows.slice(0, -1).map((r) => [r.step, r.before, r.after])).toEqual([
      ['loading', null, 22.3],
      ['same', null, 5],
      ['GET /a', null, 1],
    ]);
  });

  it('shows at most 200 rows and counts the rest', () => {
    const many = activity(0, 'click', Array.from({ length: 212 }, (_, i) => span(i, 'hook', `h${i}`, 0, i + 1, 'c')));
    const { rows, more } = compareActivities(null, many, [], []);
    expect([rows.length, more, rows[0].step, rows[199].step, rows[200].step]).toEqual([201, 12, 'h211', 'h12', 'Slow interactions']);
  });

  it('compares the count and longest slow interaction that start inside each activity', () => {
    const before = activity(0, 'click', [], 'event', 100, 200);
    const after = activity(0, 'click', [], 'event', 0, 50);
    const row = compareActivities(before, after, [slow(150, 300), slow(120, 210), slow(500, 900)], [slow(10, 250)]).rows.at(-1)!;
    expect([row.component, row.step, row.before, row.after, row.change, row.beforeCount, row.afterCount]).toEqual(['–', 'Slow interactions', 300, 250, -50, 2, 1]);
  });
});
