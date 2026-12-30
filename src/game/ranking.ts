import type { RankingEntry, ShiftDuration } from './types';

const STORAGE_KEY = 'cabina_critica_ranking_v1';
const MAX_TOTAL_ENTRIES = 30;

export function loadRankings(): RankingEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RankingEntry =>
          item &&
          typeof item.id === 'string' &&
          typeof item.score === 'number' &&
          typeof item.durationSec === 'number',
      )
      .sort((a, b) => b.score - a.score);
  } catch {
    return [];
  }
}

export function saveRankingEntry(
  entry: Omit<RankingEntry, 'id' | 'createdAt'>,
): { entries: RankingEntry[]; saved: RankingEntry; isNewRecord: boolean } {
  const existing = loadRankings();
  const prevBestForDuration = existing
    .filter((e) => e.durationSec === entry.durationSec)
    .reduce((max, e) => Math.max(max, e.score), 0);

  const saved: RankingEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  const merged = [...existing, saved].sort((a, b) => b.score - a.score);
  // Keep top 10 per duration so filtering always shows meaningful history
  const byDuration = new Map<ShiftDuration, RankingEntry[]>();
  for (const item of merged) {
    const list = byDuration.get(item.durationSec) ?? [];
    if (list.length < 10) {
      list.push(item);
      byDuration.set(item.durationSec, list);
    }
  }
  const trimmed = Array.from(byDuration.values())
    .flat()
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_TOTAL_ENTRIES);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // localStorage quota exceeded or unavailable
  }

  return {
    entries: trimmed,
    saved,
    isNewRecord: saved.score > 0 && saved.score > prevBestForDuration,
  };
}

export function clearRankings(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
