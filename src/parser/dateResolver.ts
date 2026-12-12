import type { ParsedTimeToken, RawDateToken } from './headerParser';
import type { DateOrder, DateOrderConfidence } from './types';

export interface DateResolution {
  order: DateOrder;
  confidence: DateOrderConfidence;
}

function expandYear(year: number, digits: number): number {
  if (digits === 4) {
    return year;
  }
  return year >= 70 ? 1900 + year : 2000 + year;
}

function toComparableNumber(token: RawDateToken, order: DateOrder): number {
  let year: number;
  let month: number;
  let day: number;

  if (order === 'YMD') {
    year = expandYear(token.part1, token.p1Digits);
    month = token.part2;
    day = token.part3;
  } else if (order === 'DMY') {
    day = token.part1;
    month = token.part2;
    year = expandYear(token.part3, token.p3Digits);
  } else {
    month = token.part1;
    day = token.part2;
    year = expandYear(token.part3, token.p3Digits);
  }

  return year * 10000 + month * 100 + day;
}

function countBackwardJumps(tokens: RawDateToken[], order: DateOrder): number {
  let jumps = 0;
  let prev: number | null = null;
  for (const token of tokens) {
    const current = toComparableNumber(token, order);
    if (prev !== null && current < prev) {
      jumps += 1;
    }
    prev = current;
  }
  return jumps;
}

export function resolveDateOrder(
  tokens: RawDateToken[],
  explicitOrder: 'auto' | DateOrder = 'auto',
  fallbackOrder: DateOrder = 'DMY',
): DateResolution {
  if (explicitOrder !== 'auto') {
    return { order: explicitOrder, confidence: 'explicit' };
  }

  if (tokens.length === 0) {
    return { order: fallbackOrder, confidence: 'ambiguous' };
  }

  // ISO-like YYYY-MM-DD
  if (tokens.some((t) => t.p1Digits === 4)) {
    return { order: 'YMD', confidence: 'certain' };
  }

  const canBeDmy = tokens.every((t) => t.part1 <= 31 && t.part2 <= 12);
  const canBeMdy = tokens.every((t) => t.part1 <= 12 && t.part2 <= 31);

  if (canBeDmy && !canBeMdy) {
    return { order: 'DMY', confidence: 'certain' };
  }

  if (canBeMdy && !canBeDmy) {
    return { order: 'MDY', confidence: 'certain' };
  }

  // Both DMY and MDY are syntactically valid across all tokens:
  // Use chronological monotonicity as a tie-breaker when multiple dates exist.
  if (tokens.length > 1) {
    const dmyJumps = countBackwardJumps(tokens, 'DMY');
    const mdyJumps = countBackwardJumps(tokens, 'MDY');

    if (dmyJumps < mdyJumps) {
      return { order: 'DMY', confidence: 'inferred' };
    }
    if (mdyJumps < dmyJumps) {
      return { order: 'MDY', confidence: 'inferred' };
    }
  }

  return { order: fallbackOrder, confidence: 'ambiguous' };
}

export function buildValidatedDate(
  dateToken: RawDateToken,
  timeToken: ParsedTimeToken,
  order: DateOrder,
): Date | null {
  let year: number;
  let month: number;
  let day: number;

  if (order === 'YMD') {
    year = expandYear(dateToken.part1, dateToken.p1Digits);
    month = dateToken.part2;
    day = dateToken.part3;
  } else if (order === 'DMY') {
    day = dateToken.part1;
    month = dateToken.part2;
    year = expandYear(dateToken.part3, dateToken.p3Digits);
  } else {
    month = dateToken.part1;
    day = dateToken.part2;
    year = expandYear(dateToken.part3, dateToken.p3Digits);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(
    year,
    month - 1,
    day,
    timeToken.hour24,
    timeToken.minute,
    timeToken.second,
    0,
  );

  // Verify JS Date did not roll over (e.g. Feb 30 -> Mar 2)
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
