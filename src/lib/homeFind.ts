// Home's search: the repositories opened before, found by name as you type (the preview's page.js, Home B).

/** the repositories whose name contains q, case ignored, in the given order; all of them when q is blank */
export function findRepos<T extends { name: string }>(list: T[], q: string): T[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return list;
  return list.filter((r) => r.name.toLowerCase().includes(needle));
}

/** the name split around the first case-insensitive match of q: [before, match, after], or null when q is blank or absent */
export function markMatch(name: string, q: string): [string, string, string] | null {
  const needle = q.trim().toLowerCase();
  if (!needle) return null;
  const i = name.toLowerCase().indexOf(needle);
  if (i < 0) return null;
  return [name.slice(0, i), name.slice(i, i + needle.length), name.slice(i + needle.length)];
}
