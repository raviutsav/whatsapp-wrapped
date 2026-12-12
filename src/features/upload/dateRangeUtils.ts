import type { ParsedMessage } from '@/parser';

export const DEFAULT_REPORTING_START_KEY = '2026-01-01';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export interface AvailableDateBounds {
  minDateKey: string;
  maxDateKey: string;
  minDate: Date;
  maxDate: Date;
}

export function extractAvailableDateBounds(
  messages: readonly ParsedMessage[],
): AvailableDateBounds | null {
  let minDate: Date | null = null;
  let maxDate: Date | null = null;

  for (const msg of messages) {
    if (!msg.timestamp) {
      continue;
    }
    if (!minDate || msg.timestamp < minDate) {
      minDate = msg.timestamp;
    }
    if (!maxDate || msg.timestamp > maxDate) {
      maxDate = msg.timestamp;
    }
  }

  if (!minDate || !maxDate) {
    return null;
  }

  return {
    minDateKey: toDateKey(minDate),
    maxDateKey: toDateKey(maxDate),
    minDate,
    maxDate,
  };
}

export function getDefaultDateRange(bounds: AvailableDateBounds): {
  startDateKey: string;
  endDateKey: string;
  usedJan2026Default: boolean;
} {
  const { minDateKey, maxDateKey } = bounds;

  if (maxDateKey < DEFAULT_REPORTING_START_KEY) {
    return {
      startDateKey: minDateKey,
      endDateKey: maxDateKey,
      usedJan2026Default: false,
    };
  }

  const startDateKey =
    minDateKey > DEFAULT_REPORTING_START_KEY
      ? minDateKey
      : DEFAULT_REPORTING_START_KEY;

  return {
    startDateKey,
    endDateKey: maxDateKey,
    usedJan2026Default: startDateKey === DEFAULT_REPORTING_START_KEY,
  };
}

export function countUserMessagesInRange(
  messages: readonly ParsedMessage[],
  startDateKey: string,
  endDateKey: string,
): number {
  const start = parseDateKey(startDateKey);
  const end = parseDateKey(endDateKey);
  if (!start || !end) {
    return 0;
  }
  const startMs = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const endMs = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();

  let count = 0;
  for (const msg of messages) {
    if (msg.kind !== 'user' || !msg.timestamp) {
      continue;
    }
    const ts = msg.timestamp.getTime();
    if (ts >= startMs && ts <= endMs) {
      count += 1;
    }
  }
  return count;
}

export function validateChatFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();

  const hasSupportedExtension =
    lowerName.endsWith('.txt') || lowerName.endsWith('.zip');
  const hasSupportedMime =
    file.type === '' ||
    file.type === 'text/plain' ||
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed';

  if (!hasSupportedExtension && !hasSupportedMime) {
    return `Unsupported file "${file.name}". Please upload an exported WhatsApp .txt or .zip file.`;
  }

  if (file.size === 0) {
    return `"${file.name}" is empty. Please select a non-empty WhatsApp export.`;
  }

  return null;
}
