// Search ignores case and accents (T2): "jose" finds "José", "FERNANDEZ" finds "Fernández".

export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** One folded string of everything a row can be found by, built once per row. */
export function haystack(values: Array<string | number | null | undefined>): string {
  return fold(values.filter((v) => v !== null && v !== undefined && v !== "").join(" \u0000 "));
}

/** Rows whose haystack contains every word of the query. */
export function search<T>(rows: T[], query: string, hay: (row: T) => string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter((row) => {
    const text = hay(row);
    return words.every((word) => text.includes(word));
  });
}

/** Builds each row's haystack once per data load, so typing stays quick at 1,000 rows. */
export function makeHaystacks<T extends object>(
  rows: T[],
  fields: (row: T) => Array<string | number | null | undefined>,
): (row: T) => string {
  const cache = new WeakMap<T, string>();
  for (const row of rows) cache.set(row, haystack(fields(row)));
  return (row: T) => cache.get(row) ?? haystack(fields(row));
}
