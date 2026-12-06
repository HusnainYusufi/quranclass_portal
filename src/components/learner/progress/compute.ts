import type { JuzMeta, SurahMeta, SurahProgress } from '@/lib/api/progress';

export interface JuzFill {
  juz: number;
  total: number;
  memorized: number;
  /** 0 to 1. */
  fraction: number;
}

/**
 * How much of each juz is memorized, from the juz boundaries and the
 * memorized ayah ranges per surah. Works on ayah numbers only: no text.
 */
export function juzFill(surahs: SurahMeta[], juz: JuzMeta[], progress: SurahProgress[]): JuzFill[] {
  const ordered = [...surahs].sort((a, b) => a.number - b.number);
  const offset = new Map<number, number>();
  let total = 0;
  for (const surah of ordered) {
    offset.set(surah.number, total);
    total += surah.ayahCount;
  }
  if (total === 0) return [];

  const memorized = new Uint8Array(total);
  for (const surah of progress) {
    const base = offset.get(surah.surah);
    if (base === undefined) continue;
    for (const range of surah.memorizedRanges) {
      const from = Math.max(1, range.fromAyah);
      const to = Math.min(surah.ayahCount, range.toAyah);
      for (let ayah = from; ayah <= to; ayah += 1) memorized[base + ayah - 1] = 1;
    }
  }

  const starts = [...juz]
    .sort((a, b) => a.number - b.number)
    .map((j) => ({ juz: j.number, start: (offset.get(j.startSurah) ?? 0) + j.startAyah - 1 }));
  return starts.map((current, index) => {
    const end = index + 1 < starts.length ? starts[index + 1]!.start : total;
    let count = 0;
    for (let i = current.start; i < end; i += 1) count += memorized[i] ?? 0;
    const size = Math.max(0, end - current.start);
    return {
      juz: current.juz,
      total: size,
      memorized: count,
      fraction: size > 0 ? count / size : 0,
    };
  });
}
