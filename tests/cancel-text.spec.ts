import { describe, expect, it } from 'bun:test';
import { cancelText } from '@/shared/cancel-text';

describe('cancelText', () => {
  it.each([
    ['guardsResult is false', 'cancelled: canLoad or canUnload returned false'],
    ['guardsResult is true', 'cancelled: no route matches'],
    ["guardsResult is [VPI(c:'about')]", 'redirected by a guard'],
    ['guardsResult is login', 'redirected by a guard'],
    ['guardsResult is ', 'cancelled'],
    ['something else', 'cancelled'],
    [undefined, 'cancelled'],
  ])('turns %p into words', (reason, words) => {
    expect(cancelText(reason, false)).toBe(words);
  });

  it.each([['guardsResult is true'], ['guardsResult is false'], ["guardsResult is [VPI(c:'about')]"]])('gives no reason for %p when the navigation failed before', (reason) => {
    expect(cancelText(reason, true)).toBe('cancelled');
  });
});
