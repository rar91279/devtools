const PREFIX = 'guardsResult is ';
const REASONS: Record<string, string> = {
  false: 'cancelled: canLoad or canUnload returned false',
  true: 'cancelled: no route matches',
  '': 'cancelled',
  null: 'cancelled',
  undefined: 'cancelled',
};
/** The router writes a route as [VPI(c:'about')]; a plain path stands for one too */
const ROUTE = /^(\[VPI\(|[^\s[\]]+$)/;
/** One route and its first child routes, all by path: [VPI(c:'users',children:[VPI(c:'1')])]; components, siblings and named viewports have no path to read */
const PATH = /^\[VPI\(c:'[^']*'(,children:\[VPI\(c:'[^']*')*(\)\])+$/;

function redirectText(route: string): string {
  const path = PATH.test(route) ? [...route.matchAll(/c:'([^']*)'/g)].map(([, part]) => part).filter(Boolean).join('/') || '/'
    : route.startsWith('[') ? ''
    : route.replace(/[?#].*/, '').replace(/^\/+(?=.)/, '');
  return path ? `redirected to ${path} by a guard` : 'redirected by a guard';
}

/**
 * What became of a cancelled navigation, from the text @aurelia/router gives.
 * After an error of the same navigation the router cancels it once more to restore the old route, with the text of an unknown route.
 */
export function cancelText(reason: string | undefined, failedBefore: boolean): string {
  if (failedBefore || !reason?.startsWith(PREFIX)) return 'cancelled';
  const result = reason.slice(PREFIX.length);
  return REASONS[result] ?? (ROUTE.test(result) ? redirectText(result) : 'cancelled');
}
