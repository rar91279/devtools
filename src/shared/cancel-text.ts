const PREFIX = 'guardsResult is ';
const REASONS: Record<string, string> = {
  false: 'cancelled: canLoad or canUnload returned false',
  true: 'cancelled: no route matches',
  '': 'cancelled',
};

/**
 * What became of a cancelled navigation, from the text @aurelia/router gives.
 * After an error of the same navigation the router cancels it once more to restore the old route, with the text of an unknown route.
 */
export function cancelText(reason: string | undefined, failedBefore: boolean): string {
  if (failedBefore || !reason?.startsWith(PREFIX)) return 'cancelled';
  return REASONS[reason.slice(PREFIX.length)] ?? 'redirected by a guard';
}
