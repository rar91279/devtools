import { describe, expect, it } from 'bun:test';
import { cancelledText, cancelText, redirectText } from '@/shared/cancel-text';

describe('cancelText', () => {
  it.each([
    ['guardsResult is false', 'cancelled: canLoad or canUnload returned false'],
    ['guardsResult is true', 'cancelled: no route matches'],
    ["guardsResult is [VPI(c:'about')]", 'redirected to about by a guard'],
    ["guardsResult is [VPI(c:'a',children:[VPI(c:'b c')])]", 'redirected to a/b c by a guard'],
    ["guardsResult is [VPI(c:'users',children:[VPI(c:'1',children:[VPI(c:'posts')])])]", 'redirected to users/1/posts by a guard'],
    ["guardsResult is [VPI(c:'')]", 'redirected to / by a guard'],
    ["guardsResult is [VPI(c:'a'),VPI(c:'b')]", 'redirected by a guard'],
    ["guardsResult is [VPI(c:'a',viewport:left)]", 'redirected by a guard'],
    ["guardsResult is [VPI(c:'a',children:[VPI(c:'b'),VPI(c:'d')])]", 'redirected by a guard'],
    ["guardsResult is [VPI(c:VM(name:'about'))]", 'redirected by a guard'],
    ['guardsResult is [VPI(c:Promise)]', 'redirected by a guard'],
    ["guardsResult is [VPI(c:CEDef(name:'about'))]", 'redirected by a guard'],
    ['guardsResult is login', 'redirected to login by a guard'],
    ['guardsResult is /users/1?tab=a', 'redirected to users/1 by a guard'],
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

  it('names the guard when it is known, and nobody when nobody is', () => {
    expect(cancelText("guardsResult is [VPI(c:'orders')]", false, 'canLoad of invoice-list')).toBe('redirected to orders by canLoad of invoice-list');
    expect(cancelText('guardsResult is false', false, 'canLoad of invoice-list')).toBe('cancelled: canLoad or canUnload returned false');
    expect(redirectText('/orders', '')).toBe('redirected to orders');
  });

  it('names the guard of Aurelia 1, whose router gives no reason', () => {
    expect(cancelledText({ guard: 'canActivate of UserDetail' })).toBe('cancelled by canActivate of UserDetail');
    expect(cancelledText({ guard: 'canDeactivate of Home' })).toBe('cancelled by canDeactivate of Home');
    expect(cancelledText({})).toBe('cancelled');
    expect(cancelledText({ reason: 'guardsResult is false' })).toBe('cancelled: canLoad or canUnload returned false');
  });

  it.each([['guardsResult is true'], ['guardsResult is false'], ["guardsResult is [VPI(c:'about')]"]])('gives no reason for %p when the navigation failed before', (reason) => {
    expect(cancelText(reason, true)).toBe('cancelled');
  });
});
