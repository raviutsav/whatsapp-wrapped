import { isLikelySystemMessage, stripInvisibleDirectional } from './classifiers';
import type { MessageKind } from './types';

export interface RawDateToken {
  part1: number;
  part2: number;
  part3: number;
  p1Digits: number;
  p3Digits: number;
  rawDate: string;
}

export interface ParsedTimeToken {
  hour24: number;
  minute: number;
  second: number;
  rawTime: string;
}

export interface RawHeaderMatch {
  platform: 'android' | 'ios';
  dateToken: RawDateToken;
  timeToken: ParsedTimeToken;
  kind: MessageKind;
  sender: string | null;
  body: string;
  rawHeader: string;
}

function parseDateToken(rawDate: string): RawDateToken | null {
  const trimmed = rawDate.trim();
  const match = /^(\d{1,4})([./-])(\d{1,2})\2(\d{2,4})$/.exec(trimmed);
  if (!match) {
    return null;
  }

  const p1Str = match[1];
  const p2Str = match[3];
  const p3Str = match[4];
  if (!p1Str || !p2Str || !p3Str) {
    return null;
  }

  const part1 = Number(p1Str);
  const part2 = Number(p2Str);
  const part3 = Number(p3Str);

  if (!Number.isInteger(part1) || !Number.isInteger(part2) || !Number.isInteger(part3)) {
    return null;
  }

  // Basic structural bounds check
  if (part1 <= 0 || part2 <= 0 || part3 < 0) {
    return null;
  }

  if (p1Str.length === 4) {
    // YYYY-MM-DD
    if (part2 > 12 || part3 > 31) {
      return null;
    }
  } else {
    // DD/MM/YY(YY) or MM/DD/YY(YY)
    if (part1 > 31 || part2 > 31) {
      return null;
    }
  }

  return {
    part1,
    part2,
    part3,
    p1Digits: p1Str.length,
    p3Digits: p3Str.length,
    rawDate: trimmed,
  };
}

function parseTimeToken(rawTime: string): ParsedTimeToken | null {
  // Normalize narrow no-break space (\u202F) and non-breaking space (\u00A0)
  const normalized = rawTime.replace(/[\u202F\u00A0]/g, ' ').trim();
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(am|pm|a\.m\.|p\.m\.))?$/i.exec(
    normalized,
  );
  if (!match) {
    return null;
  }

  const hourRaw = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] ? Number(match[3]) : 0;
  const meridiem = match[4]?.toLowerCase().replace(/\./g, '');

  if (minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }

  let hour24 = hourRaw;
  if (meridiem) {
    if (hourRaw < 1 || hourRaw > 12) {
      return null;
    }
    if (meridiem === 'am') {
      hour24 = hourRaw === 12 ? 0 : hourRaw;
    } else if (meridiem === 'pm') {
      hour24 = hourRaw === 12 ? 12 : hourRaw + 12;
    }
  } else if (hourRaw < 0 || hourRaw > 23) {
    return null;
  }

  return {
    hour24,
    minute,
    second,
    rawTime: rawTime.trim(),
  };
}

function splitPayload(payload: string): {
  kind: MessageKind;
  sender: string | null;
  body: string;
} {
  const cleanedPayload = stripInvisibleDirectional(payload);

  if (isLikelySystemMessage(cleanedPayload)) {
    return {
      kind: 'system',
      sender: null,
      body: cleanedPayload.trim(),
    };
  }

  const colonIdx = cleanedPayload.indexOf(': ');
  if (colonIdx > 0) {
    const senderCandidate = stripInvisibleDirectional(
      cleanedPayload.slice(0, colonIdx),
    ).trim();

    if (senderCandidate.length > 0) {
      return {
        kind: 'user',
        sender: senderCandidate,
        body: cleanedPayload.slice(colonIdx + 2),
      };
    }
  }

  return {
    kind: 'system',
    sender: null,
    body: cleanedPayload.trim(),
  };
}

function tryParseIosHeader(cleanedLine: string): RawHeaderMatch | null {
  if (!cleanedLine.startsWith('[')) {
    return null;
  }

  const closeBracketIdx = cleanedLine.indexOf(']');
  if (closeBracketIdx <= 1) {
    return null;
  }

  const insideBrackets = cleanedLine.slice(1, closeBracketIdx).trim();
  // Support "[date, time]" and "[date time]"
  const commaIdx = insideBrackets.indexOf(',');
  let rawDatePart: string;
  let rawTimePart: string;

  if (commaIdx !== -1) {
    rawDatePart = insideBrackets.slice(0, commaIdx).trim();
    rawTimePart = insideBrackets.slice(commaIdx + 1).trim();
  } else {
    const firstSpaceIdx = insideBrackets.indexOf(' ');
    if (firstSpaceIdx === -1) {
      return null;
    }
    rawDatePart = insideBrackets.slice(0, firstSpaceIdx).trim();
    rawTimePart = insideBrackets.slice(firstSpaceIdx + 1).trim();
  }

  const dateToken = parseDateToken(rawDatePart);
  const timeToken = parseTimeToken(rawTimePart);
  if (!dateToken || !timeToken) {
    return null;
  }

  const afterBracket = cleanedLine.slice(closeBracketIdx + 1);
  if (!afterBracket.startsWith(' ')) {
    return null;
  }

  const payload = afterBracket.slice(1);
  const { kind, sender, body } = splitPayload(payload);

  return {
    platform: 'ios',
    dateToken,
    timeToken,
    kind,
    sender,
    body,
    rawHeader: cleanedLine.slice(0, closeBracketIdx + 2),
  };
}

function tryParseAndroidHeader(cleanedLine: string): RawHeaderMatch | null {
  const separatorIdx = cleanedLine.indexOf(' - ');
  if (separatorIdx <= 0) {
    return null;
  }

  const timestampPart = cleanedLine.slice(0, separatorIdx).trim();
  const commaIdx = timestampPart.indexOf(',');
  let rawDatePart: string;
  let rawTimePart: string;

  if (commaIdx !== -1) {
    rawDatePart = timestampPart.slice(0, commaIdx).trim();
    rawTimePart = timestampPart.slice(commaIdx + 1).trim();
  } else {
    const firstSpaceIdx = timestampPart.indexOf(' ');
    if (firstSpaceIdx === -1) {
      return null;
    }
    rawDatePart = timestampPart.slice(0, firstSpaceIdx).trim();
    rawTimePart = timestampPart.slice(firstSpaceIdx + 1).trim();
  }

  const dateToken = parseDateToken(rawDatePart);
  const timeToken = parseTimeToken(rawTimePart);
  if (!dateToken || !timeToken) {
    return null;
  }

  const payload = cleanedLine.slice(separatorIdx + 3);
  const { kind, sender, body } = splitPayload(payload);

  return {
    platform: 'android',
    dateToken,
    timeToken,
    kind,
    sender,
    body,
    rawHeader: cleanedLine.slice(0, separatorIdx + 3),
  };
}

/**
 * Attempts to parse a single line as a WhatsApp message header.
 * Returns null if the line is a continuation of a multiline message or unrecognized.
 */
export function tryParseHeader(rawLine: string): RawHeaderMatch | null {
  const cleanedLine = stripInvisibleDirectional(rawLine);
  if (!cleanedLine.trim()) {
    return null;
  }

  if (cleanedLine.startsWith('[')) {
    return tryParseIosHeader(cleanedLine);
  }

  return tryParseAndroidHeader(cleanedLine);
}

/**
 * Heuristic check for lines that look like a corrupted timestamp header
 * (e.g. "[12/05/2024, 99:99] Alice: hi" or "12/05/2024, 25:61 - Alice: hi")
 * so diagnostics can surface them.
 */
export function looksLikeMalformedHeader(rawLine: string): boolean {
  const cleaned = stripInvisibleDirectional(rawLine).trim();
  if (!cleaned) {
    return false;
  }
  const iosLike = /^\[\d{1,4}[./-]\d{1,2}[./-]\d{2,4}[,\s]+\d{1,2}:\d{2}/.test(cleaned);
  const androidLike = /^\d{1,4}[./-]\d{1,2}[./-]\d{2,4}[,\s]+\d{1,2}:\d{2}.*\s-\s/.test(
    cleaned,
  );
  return iosLike || androidLike;
}
