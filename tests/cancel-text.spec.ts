import { describe, expect, it } from 'bun:test';
import { cancelText } from '@/shared/cancel-text';

describe('cancelText', () => {
  it.each([
    ['guardsResult is false', 'cancelled: canLoad or canUnload returned false'],
    ['guardsResult is true', 'cancelled: no route matches'],
    ["guardsResult is [VPI(c:'about')]", 'redirected by a guard'],
    ["guardsResult is [VPI(c:'a',children:[VPI(c:'b c')])]", 'redirected by a guard'],
    ["guardsResult is [VPI(c:CEDef(name:'about'))]", 'redirected by a guard'],
    ['guardsResult is login', 'redirected by a guard'],
    ['guardsResult is /users/1?tab=a', 'redirected by a guard'],
    ['guardsResult is [object Object]', 'cancelled'],
    ['guardsResult is []', 'cancelled'],
    ['guardsResult is not allowed here', 'cancelled'],
    ['guardsResult is null', 'cancelled'],
    ['guardsResult is undefined', 'cancelled'],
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
