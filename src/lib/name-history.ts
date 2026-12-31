export const NAME_HISTORY_LIMIT = 200;

/**
 * Append a confirmed package name to the naming history.
 *
 * Duplicates move to the end (most recent), blanks are ignored, and the list
 * is capped at the original desktop app's limit of 200 entries.
 */
export function mergeNameHistory(
  existing: string[],
  name: string,
  limit: number = NAME_HISTORY_LIMIT,
): string[] {
  const trimmed = name.trim();
  if (!trimmed) return existing.slice(-limit);
  const next = existing.filter((item) => item !== trimmed);
  next.push(trimmed);
  return next.slice(-limit);
}

/** Normalize names coming from the sidecar `name_history` event. */
export function parseNameHistoryEvent(payload: unknown): string[] | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { event?: unknown; names?: unknown };
  if (record.event !== "name_history" || !Array.isArray(record.names)) return null;
  const names = record.names
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim());
  return names.slice(-NAME_HISTORY_LIMIT);
}

export interface HistoryRecall {
  index: number | null;
  value: string | null;
}

/**
 * Up/Down history recall over oldest-to-newest entries.
 *
 * Up from the draft jumps to the newest name. Going Up past the oldest stays
 * on the oldest. Down past the newest returns to the saved draft.
 */
export function recallHistoryName(
  history: string[],
  index: number | null,
  direction: "up" | "down",
  draft: string,
): HistoryRecall {
  if (history.length === 0) return { index: null, value: direction === "down" ? draft : null };
  if (direction === "up") {
    if (index === null) {
      const next = history.length - 1;
      return { index: next, value: history[next] };
    }
    const next = Math.max(0, index - 1);
    return { index: next, value: history[next] };
  }
  if (index === null) return { index: null, value: null };
  if (index >= history.length - 1) return { index: null, value: draft };
  const next = index + 1;
  return { index: next, value: history[next] };
}

/**
 * Tab prefix completion: the most recent earlier history entry that starts
 * with the typed prefix (case-insensitive). Returns null when nothing matches.
 */
export function findHistoryPrefixMatch(history: string[], prefix: string): string | null {
  const typed = prefix.trim();
  if (!typed) return null;
  const needle = typed.toLowerCase();
  for (let i = history.length - 1; i >= 0; i--) {
    const candidate = history[i];
    if (candidate !== typed && candidate.toLowerCase().startsWith(needle)) return candidate;
  }
  return null;
}
