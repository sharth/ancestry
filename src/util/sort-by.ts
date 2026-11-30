/**
 * A sorted copy of `items`, compared by the first key, then by each later
 * key to break ties. Keys are compared with `localeCompare`.
 */
export function sortBy<T>(
  items: Iterable<T>,
  ...keys: ((item: T) => string)[]
): T[] {
  return [...items].sort((lhs, rhs) => {
    for (const key of keys) {
      const order = key(lhs).localeCompare(key(rhs));
      if (order !== 0) return order;
    }
    return 0;
  });
}
