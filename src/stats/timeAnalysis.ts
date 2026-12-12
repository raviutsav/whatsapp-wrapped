import type { ActiveDayStreak, DailyHeatmapEntry } from './types';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  const monthName = MONTH_NAMES[monthIdx] ?? monthStr ?? '';
  return `${monthName} ${yearStr ?? ''}`.trim();
}

export function formatHourLabel(hour: number): string {
  return `${pad2(hour)}:00–${pad2(hour)}:59`;
}

export function toStartOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

export function toEndOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export function countInclusiveCalendarDays(start: Date, end: Date): number {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  if (endUtc < startUtc) {
    return 0;
  }
  return Math.floor((endUtc - startUtc) / 86_400_000) + 1;
}

function dateKeyToUtcDayNumber(dateKey: string): number {
  const [yStr, mStr, dStr] = dateKey.split('-');
  return Math.floor(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)) / 86_400_000,
  );
}

export function computeLongestStreak(sortedDateKeys: readonly string[]): ActiveDayStreak {
  if (sortedDateKeys.length === 0) {
    return { days: 0, startDate: null, endDate: null };
  }

  let bestDays = 1;
  let bestStart = sortedDateKeys[0] ?? null;
  let bestEnd = sortedDateKeys[0] ?? null;

  let curDays = 1;
  let curStart = sortedDateKeys[0] ?? null;
  let prevDayNum = sortedDateKeys[0] ? dateKeyToUtcDayNumber(sortedDateKeys[0]) : 0;

  for (let i = 1; i < sortedDateKeys.length; i += 1) {
    const key = sortedDateKeys[i];
    if (!key) {
      continue;
    }
    const dayNum = dateKeyToUtcDayNumber(key);
    if (dayNum === prevDayNum + 1) {
      curDays += 1;
    } else {
      curDays = 1;
      curStart = key;
    }

    if (curDays > bestDays) {
      bestDays = curDays;
      bestStart = curStart;
      bestEnd = key;
    }

    prevDayNum = dayNum;
  }

  return {
    days: bestDays,
    startDate: bestStart,
    endDate: bestEnd,
  };
}

export function computeDailyHeatmap(
  dateCounts: ReadonlyMap<string, number>,
): DailyHeatmapEntry[] {
  const sortedKeys = Array.from(dateCounts.keys()).sort();
  if (sortedKeys.length === 0) {
    return [];
  }

  let maxCount = 0;
  for (const count of dateCounts.values()) {
    if (count > maxCount) {
      maxCount = count;
    }
  }

  return sortedKeys.map((dateKey) => {
    const count = dateCounts.get(dateKey) ?? 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (count > 0 && maxCount > 0) {
      const ratio = count / maxCount;
      if (ratio >= 0.75) {
        level = 4;
      } else if (ratio >= 0.5) {
        level = 3;
      } else if (ratio >= 0.25) {
        level = 2;
      } else {
        level = 1;
      }
    }
    return { dateKey, count, level };
  });
}

export function isLateNightHour(
  hour: number,
  startHour: number,
  endHour: number,
): boolean {
  if (startHour <= endHour) {
    return hour >= startHour && hour <= endHour;
  }
  // Wraps past midnight (e.g. 23..4)
  return hour >= startHour || hour <= endHour;
}
