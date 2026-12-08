import { describe, it, expect } from 'bun:test';
import './setup';
import { OVERSCAN, scrollRowIntoView, sliceWindow } from '@/sidebar/virtual-window';

const items = (n: number) => Array.from({ length: n }, (_, i) => i);

function scroller(height: number) {
  const el = document.createElement('div');
  const scroll = { top: 0 };
  Object.defineProperty(el, 'scrollTop', { get: () => scroll.top, set: (v: number) => { scroll.top = Math.max(0, v); }, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  return el;
}

describe('sliceWindow', () => {
  it('returns every item at 300', () => {
    const list = items(300);
    const slice = sliceWindow(list, 2000, 400, 20);
    expect(slice.start).toBe(0);
    expect(slice.items).toBe(list);
  });

  it('returns the rows in view plus the overscan at 5000', () => {
    const slice = sliceWindow(items(5000), 1000 * 20, 400, 20);
    expect(slice.start).toBe(1000 - OVERSCAN);
    expect(slice.items.length).toBeLessThanOrEqual(400 / 20 + 2 * OVERSCAN);
    expect(slice.items[0]).toBe(1000 - OVERSCAN);
  });
});

describe('scrollRowIntoView', () => {
  it('puts a far row inside the next slice', () => {
    const el = scroller(400);
    scrollRowIntoView(el, 4000, 20, 30, 'nearest');
    expect(sliceWindow(items(5000), el.scrollTop - 30, 400, 20).items).toContain(4000);
    scrollRowIntoView(el, 10, 20, 30, 'center');
    expect(sliceWindow(items(5000), el.scrollTop - 30, 400, 20).items).toContain(10);
  });

  it('leaves a row already in view where it is', () => {
    const el = scroller(400);
    el.scrollTop = 100;
    scrollRowIntoView(el, 10, 20, 0, 'nearest');
    expect(el.scrollTop).toBe(100);
  });
});
