/** The Console's group ranges `[first, last]` for the entries `start` to `end - 1`: none up to 100, groups of 100 up to 10 000, else groups of 10 000. */
export function valueGroups(start: number, end: number): Array<[number, number]> | null {
  const count = end - start;
  if (count <= 100) return null;
  const size = count > 10000 ? 10000 : 100;
  const groups: Array<[number, number]> = [];
  for (let first = start; first < end; first += size) groups.push([first, Math.min(first + size, end) - 1]);
  return groups;
}

export const groupName = (first: number, last: number): string => `[${first} … ${last}]`;
