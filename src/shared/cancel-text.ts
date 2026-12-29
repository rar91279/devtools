const PREFIX = 'guardsResult is ';
/** No guard refused: the router cancels an unknown route and, to restore the old one, a failed navigation with it */
export const NO_ROUTE_OR_ERROR = `${PREFIX}true`;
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

/** by: who sent the navigation elsewhere, "a guard" or "canLoad of invoice-list"; empty when that is not known */
export function redirectText(route: string, by: string): string {
  const path = PATH.test(route) ? [...route.matchAll(/c:'([^']*)'/g)].map(([, part]) => part).filter(Boolean).join('/') || '/'
    : route.startsWith('[') ? ''
    : route.replace(/[?#].*/, '').replace(/^\/+(?=.)/, '');
  return `redirected${path && ` to ${path}`}${by && ` by ${by}`}`;
}

/**
 * What became of a cancelled navigation, from the text @aurelia/router gives.
 * After an error of the same navigation the router cancels it once more to restore the old route, with the text of an unknown route.
 */
export function cancelText(reason: string | undefined, failedBefore: boolean, by = 'a guard'): string {
  if (failedBefore || !reason?.startsWith(PREFIX)) return 'cancelled';
  const result = reason.slice(PREFIX.length);
  return REASONS[result] ?? (ROUTE.test(result) ? redirectText(result, by) : 'cancelled');
}

/** What became of a cancelled navigation of either router; the one of Aurelia 1 gives no reason, only the hook names the guard */
export const cancelledText = ({ reason, guard }: { reason?: string; guard?: string }): string => (guard ? `cancelled by ${guard}` : cancelText(reason, false));
