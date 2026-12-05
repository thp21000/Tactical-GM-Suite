// Keep surviving records in their previous UI order, even when the SDK or
// room metadata returns records in a different order. Newly seen IDs append.
export function preserveRecordOrder<T extends { id: string }>(previous: readonly T[], next: readonly T[]): T[] {
  const byId = new Map(next.map(record => [record.id, record]));
  const result: T[] = [];
  for (const record of previous) {
    const current = byId.get(record.id);
    if (current) { result.push(current); byId.delete(record.id); }
  }
  result.push(...byId.values());
  return result;
}
