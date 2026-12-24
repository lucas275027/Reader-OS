/** Reading history owns order; the library owns which records are still available. */
export function selectRecentKeys(history: readonly string[], available: readonly string[]): string[] {
  const library = new Set(available);
  return Array.from(new Set(history)).filter(key => library.has(key)).slice(0, 4);
}

export function readingProgress(value: unknown): number | null {
  if ((typeof value !== 'number' && typeof value !== 'string') || (typeof value === 'string' && !value.trim())) return null;
  const percentage = Number(value);
  return Number.isFinite(percentage) && percentage >= 0 && percentage <= 1 ? Math.round(percentage * 100) : null;
}
