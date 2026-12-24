import { describe, it, expect, beforeEach } from 'bun:test';
import './setup';
import { columnsPrefKey, parseColumnPrefs } from '@/sidebar/preferences';
import { TableColumns } from '@/panel/table-columns';

const parse = parseColumnPrefs(['time', 'type', 'title', 'duration'], 'title');

describe('column preferences', () => {
  it('keys each table', () => {
    expect(columnsPrefKey('timeline')).toBe('au-devtools.columns.timeline');
  });

  it('reads widths and hidden columns', () => {
    expect(parse('{"w":{"type":120},"h":["duration"]}')).toEqual({ w: { type: 120 }, h: ['duration'] });
  });

  it('falls back on bad JSON', () => {
    expect(parse('{nope')).toBeUndefined();
    expect(parse('null')).toBeUndefined();
  });

  it('drops unknown columns, non-finite widths and the main column from hidden', () => {
    expect(parse('{"w":{"type":"wide","time":1e999,"bogus":50,"duration":-4},"h":["title","bogus",3,"type"]}')).toEqual({ w: {}, h: ['type'] });
  });
});

describe('TableColumns', () => {
  beforeEach(() => localStorage.clear());

  const create = () => new TableColumns('timeline', 'title', [
    { id: 'time', label: 'Time' },
    { id: 'type', label: 'Type' },
    { id: 'title', label: 'Event' },
    { id: 'duration', label: 'Duration' },
  ]);

  it('starts with no style and no hidden column', () => {
    const columns = create();
    expect(columns.style).toBe('');
    expect(columns.hiddenClass).toBe('');
  });

  it('sets one custom property per width and saves only when done', () => {
    const columns = create();
    columns.resize('type', 112, false);
    expect(columns.style).toBe('--col-type: 112px');
    expect(localStorage.getItem('au-devtools.columns.timeline')).toBeNull();
    columns.resize('type', 120.4, true);
    expect(columns.style).toBe('--col-type: 120px');
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.timeline')!)).toEqual({ w: { type: 120 }, h: [] });
    columns.resize('type', null, true);
    expect(columns.style).toBe('');
  });

  it('keeps a column off until the user shows it, also for settings saved before it existed', () => {
    const make = () => new TableColumns('ranked', 'name', [{ id: 'name', label: 'Name' }, { id: 'start', label: 'Start', off: true }, { id: 'own', label: 'Own' }]);
    const saved = () => JSON.parse(localStorage.getItem('au-devtools.columns.ranked')!);
    localStorage.setItem('au-devtools.columns.ranked', '{"w":{},"h":["own"]}');
    const columns = make();
    expect(columns.hiddenClass).toBe('col-hidden-start col-hidden-own');
    columns.toggle('start');
    columns.toggle('own');
    expect(columns.hiddenClass).toBe('');
    expect(saved()).toEqual({ w: {}, h: [], s: ['start'] });
    const again = make();
    expect(again.hiddenClass).toBe('');
    again.toggle('start');
    expect(saved()).toEqual({ w: {}, h: [] });
    again.toggle('start');
    again.reset();
    expect(again.hiddenClass).toBe('col-hidden-start');
  });

  it('hides and shows a column, never the main one', () => {
    const columns = create();
    columns.toggle('duration');
    expect(columns.hiddenClass).toBe('col-hidden-duration');
    columns.toggle('title');
    expect(columns.hiddenClass).toBe('col-hidden-duration');
    columns.toggle('duration');
    expect(columns.hiddenClass).toBe('');
  });

  it('restores the saved columns', () => {
    localStorage.setItem('au-devtools.columns.timeline', '{"w":{"time":90},"h":["type","title"]}');
    const columns = create();
    expect(columns.style).toBe('--col-time: 90px');
    expect(columns.hiddenClass).toBe('col-hidden-type');
  });

  it('shows the defaults when the saved value is unreadable', () => {
    localStorage.setItem('au-devtools.columns.timeline', 'oops');
    const columns = create();
    expect(columns.style).toBe('');
    expect(columns.hiddenClass).toBe('');
  });

  it('resets widths and hidden columns and saves the default', () => {
    const columns = create();
    columns.resize('type', 150, true);
    columns.toggle('time');
    columns.reset();
    expect(columns.style).toBe('');
    expect(columns.hiddenClass).toBe('');
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.timeline')!)).toEqual({ w: {}, h: [] });
  });

  it('labels each column', () => {
    expect(create().labelOf('duration')).toBe('Duration');
  });
});
