import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { detailKeydown, KEY_REST_MS, listKeydown, LoadAtRest, movedTo } from '@/sidebar/list-keys';

const event = (key: string, init: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });

function listOf(count: number, rowHeight: number, viewHeight: number) {
  const view = document.createElement('div');
  view.style.overflowY = 'auto';
  view.innerHTML = `<div role="listbox">${'<div role="option"></div>'.repeat(count)}</div>`;
  Object.defineProperty(view.querySelector('[role="option"]')!, 'offsetHeight', { value: rowHeight });
  Object.defineProperty(view, 'clientHeight', { value: viewHeight });
  Object.defineProperty(view, 'scrollHeight', { value: count * rowHeight });
  document.body.append(view);
  return view.firstElementChild as HTMLElement;
}

describe('list keys', () => {
  it('moves by a row, to the ends and by the rows the view shows, and stays inside the list', () => {
    const list = listOf(100, 20, 300);
    const to = (key: string, at: number) => movedTo(event(key), at, 100, list);
    expect(['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].map((key) => to(key, 50))).toEqual([51, 49, 0, 99, 65, 35]);
    expect([to('ArrowUp', 0), to('ArrowDown', 99), to('PageDown', 95), to('PageUp', 3)]).toEqual([0, 99, 99, 0]);
    expect(movedTo(event('PageDown'), 0, 8, listOf(8, 20, 300))).toBe(7);
    expect([to('a', 5), movedTo(event('ArrowDown'), -1, 0, list), movedTo(event('ArrowDown', { ctrlKey: true }), 5, 100, list)]).toEqual([null, null, null]);
  });

  it('selects the focused row on Enter only when it is not selected yet, and opens on Alt+Enter', () => {
    const select = mock();
    const open = mock();
    const row = document.createElement('div');
    row.setAttribute('role', 'option');
    const used: boolean[] = [];
    row.addEventListener('keydown', (e) => used.push(!listKeydown(e, { count: 3, at: 1, select, open })));
    row.dispatchEvent(event('Enter'));
    row.setAttribute('aria-selected', 'true');
    row.dispatchEvent(event('Enter'));
    row.dispatchEvent(event('Enter', { altKey: true }));
    row.dispatchEvent(event('c', { ctrlKey: true }));
    row.dispatchEvent(event('ArrowDown', { repeat: true }));
    expect([select.mock.calls, open.mock.calls, used]).toEqual([[[1, false], [2, true]], [[1]], [true, true, true, false, true]]);
  });

  it('opens once while Alt+Enter is held down', () => {
    const open = mock();
    const used: boolean[] = [];
    const list = document.createElement('div');
    list.addEventListener('keydown', (e) => used.push(!listKeydown(e, { count: 3, at: 1, select: mock(), open })));
    for (const repeat of [false, true, true]) list.dispatchEvent(event('Enter', { altKey: true, repeat }));
    expect([open.mock.calls, used]).toEqual([[[1]], [true, true, true]]);
  });

  it('leaves Enter to a button inside the row', () => {
    const select = mock();
    const row = document.createElement('div');
    row.innerHTML = '<button></button>';
    row.addEventListener('keydown', (e) => void listKeydown(e, { count: 3, at: 1, select }));
    const enter = event('Enter');
    row.firstElementChild!.dispatchEvent(enter);
    expect([select.mock.calls.length, enter.defaultPrevented]).toEqual([0, false]);
  });

  it('goes back from the details with Esc and keeps it from DevTools, but leaves it to a field', () => {
    const back = mock();
    const reached = mock();
    const detail = document.createElement('div');
    detail.innerHTML = '<button></button><input>';
    document.body.append(detail);
    detail.addEventListener('keydown', (e) => void detailKeydown(e, back));
    document.addEventListener('keydown', reached);
    detail.querySelector('input')!.dispatchEvent(event('Escape'));
    expect([back.mock.calls.length, reached.mock.calls.length]).toEqual([0, 1]);
    detail.querySelector('button')!.dispatchEvent(event('Escape'));
    expect([back.mock.calls.length, reached.mock.calls.length]).toEqual([1, 1]);
    document.removeEventListener('keydown', reached);
    detail.remove();
  });

  it('loads at once, or only the last row of a held key', async () => {
    const loads = new LoadAtRest();
    const loaded: number[] = [];
    loads.run(() => loaded.push(1), false);
    loads.run(() => loaded.push(2), true);
    loads.run(() => loaded.push(3), true);
    expect(loaded).toEqual([1]);
    await new Promise((resolve) => setTimeout(resolve, KEY_REST_MS + 30));
    expect(loaded).toEqual([1, 3]);
  });
});
