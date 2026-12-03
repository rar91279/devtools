/** The match after (step 1) or before (step -1) currentId, wrapping at both ends; the first match when currentId is not one. */
export function nextMatch(ids: string[], currentId: string | null, step: 1 | -1): string | null {
  if (!ids.length) return null;
  const at = currentId ? ids.indexOf(currentId) : -1;
  if (at < 0) return ids[0];
  return ids[(at + step + ids.length) % ids.length];
}
