import {
  classifyMediaPlaceholder,
  isDeletedMessagePlaceholder,
  isGroupSystemMessage,
} from './classifiers';
import { buildValidatedDate, resolveDateOrder } from './dateResolver';
import {
  looksLikeMalformedHeader,
  tryParseHeader,
  type RawHeaderMatch,
} from './headerParser';
import type {
  DetectedPlatform,
  OrphanLine,
  ParsedMessage,
  ParseOptions,
  ParseResult,
  ParserWarning,
} from './types';

interface DraftMessage {
  header: RawHeaderMatch;
  sourceLineStart: number;
  sourceLineEnd: number;
  bodyLines: string[];
}

function resolveDetectedPlatform(platforms: Set<'android' | 'ios'>): DetectedPlatform {
  if (platforms.size === 0) {
    return 'unknown';
  }
  if (platforms.size === 1) {
    return platforms.has('ios') ? 'ios' : 'android';
  }
  return 'mixed';
}

export function parseWhatsAppChat(
  rawInput: string,
  options: ParseOptions = {},
): ParseResult {
  const normalizedInput = rawInput.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  if (normalizedInput.trim().length === 0) {
    return {
      messages: [],
      diagnostics: {
        totalLines: normalizedInput.length === 0 ? 0 : normalizedInput.split('\n').length,
        parsedMessages: 0,
        userMessages: 0,
        systemMessages: 0,
        mediaMessages: 0,
        deletedMessages: 0,
        multilineMessages: 0,
        detectedPlatform: 'unknown',
        hasGroupSystemEvents: false,
        dateOrder: options.dateOrder && options.dateOrder !== 'auto'
          ? options.dateOrder
          : (options.fallbackDateOrder ?? 'DMY'),
        dateOrderConfidence:
          options.dateOrder && options.dateOrder !== 'auto' ? 'explicit' : 'ambiguous',
        participants: [],
        orphanLines: [],
        warnings: [
          {
            code: 'EMPTY_INPUT',
            line: 1,
            rawLine: '',
            message: 'Input chat export is empty.',
          },
        ],
      },
    };
  }

  const lines = normalizedInput.split('\n');
  const drafts: DraftMessage[] = [];
  const orphanLines: OrphanLine[] = [];
  const warnings: ParserWarning[] = [];
  const platformsSeen = new Set<'android' | 'ios'>();

  let currentDraft: DraftMessage | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? '';
    const lineNumber = i + 1;

    // Ignore trailing empty line produced by a final newline at EOF
    if (i === lines.length - 1 && rawLine === '' && currentDraft !== null) {
      continue;
    }

    const header = tryParseHeader(rawLine);

    if (header) {
      platformsSeen.add(header.platform);
      currentDraft = {
        header,
        sourceLineStart: lineNumber,
        sourceLineEnd: lineNumber,
        bodyLines: [header.body],
      };
      drafts.push(currentDraft);
      continue;
    }

    if (currentDraft) {
      if (looksLikeMalformedHeader(rawLine)) {
        warnings.push({
          code: 'MALFORMED_HEADER_CANDIDATE',
          line: lineNumber,
          rawLine,
          message:
            'Line resembles a message header with an invalid date/time; preserved as continuation of the preceding message.',
        });
      }
      currentDraft.bodyLines.push(rawLine);
      currentDraft.sourceLineEnd = lineNumber;
    } else if (rawLine.trim().length > 0) {
      orphanLines.push({ line: lineNumber, rawLine });
      warnings.push({
        code: 'ORPHAN_LINE_BEFORE_FIRST_MESSAGE',
        line: lineNumber,
        rawLine,
        message: 'Non-empty line appeared before any recognized message header.',
      });
    }
  }

  const dateTokens = drafts.map((draft) => draft.header.dateToken);
  const dateResolution = resolveDateOrder(
    dateTokens,
    options.dateOrder ?? 'auto',
    options.fallbackDateOrder ?? 'DMY',
  );

  if (drafts.length > 0 && dateResolution.confidence === 'ambiguous') {
    const firstDraft = drafts[0];
    warnings.push({
      code: 'AMBIGUOUS_DATE_FORMAT',
      line: firstDraft?.sourceLineStart ?? 1,
      rawLine: firstDraft?.header.rawHeader ?? '',
      message: `All dates are <= 12, so DMY vs MDY could not be proven; defaulted to ${dateResolution.order}.`,
    });
  }

  const participantsSet = new Set<string>();
  const messages: ParsedMessage[] = [];

  let userMessages = 0;
  let systemMessages = 0;
  let mediaMessages = 0;
  let deletedMessages = 0;
  let multilineMessages = 0;
  let hasGroupSystemEvents = false;

  for (let idx = 0; idx < drafts.length; idx += 1) {
    const draft = drafts[idx];
    if (!draft) {
      continue;
    }

    const { header, sourceLineStart, sourceLineEnd, bodyLines } = draft;
    const body = bodyLines.join('\n');

    const timestamp = buildValidatedDate(
      header.dateToken,
      header.timeToken,
      dateResolution.order,
    );

    if (timestamp === null) {
      warnings.push({
        code: 'INVALID_CALENDAR_DATE',
        line: sourceLineStart,
        rawLine: header.rawHeader,
        message: `Invalid calendar date "${header.dateToken.rawDate}" under ${dateResolution.order} order.`,
      });
    }

    if (bodyLines.length > 1) {
      multilineMessages += 1;
    }

    if (header.kind === 'system') {
      systemMessages += 1;
      if (isGroupSystemMessage(body)) {
        hasGroupSystemEvents = true;
      }
      messages.push({
        id: `msg-${idx}`,
        index: idx,
        sourceLineStart,
        sourceLineEnd,
        timestamp,
        rawDate: header.dateToken.rawDate,
        rawTime: header.timeToken.rawTime,
        sender: null,
        kind: 'system',
        contentType: 'system',
        body,
        rawHeader: header.rawHeader,
      });
      continue;
    }

    userMessages += 1;
    if (header.sender) {
      participantsSet.add(header.sender);
    }

    if (isDeletedMessagePlaceholder(body)) {
      deletedMessages += 1;
      messages.push({
        id: `msg-${idx}`,
        index: idx,
        sourceLineStart,
        sourceLineEnd,
        timestamp,
        rawDate: header.dateToken.rawDate,
        rawTime: header.timeToken.rawTime,
        sender: header.sender,
        kind: 'user',
        contentType: 'deleted',
        body,
        rawHeader: header.rawHeader,
      });
      continue;
    }

    const mediaCategory = classifyMediaPlaceholder(body);
    if (mediaCategory !== null) {
      mediaMessages += 1;
      messages.push({
        id: `msg-${idx}`,
        index: idx,
        sourceLineStart,
        sourceLineEnd,
        timestamp,
        rawDate: header.dateToken.rawDate,
        rawTime: header.timeToken.rawTime,
        sender: header.sender,
        kind: 'user',
        contentType: 'media',
        mediaCategory,
        body,
        rawHeader: header.rawHeader,
      });
      continue;
    }

    messages.push({
      id: `msg-${idx}`,
      index: idx,
      sourceLineStart,
      sourceLineEnd,
      timestamp,
      rawDate: header.dateToken.rawDate,
      rawTime: header.timeToken.rawTime,
      sender: header.sender,
      kind: 'user',
      contentType: 'text',
      body,
      rawHeader: header.rawHeader,
    });
  }

  return {
    messages,
    diagnostics: {
      totalLines: lines.length,
      parsedMessages: messages.length,
      userMessages,
      systemMessages,
      mediaMessages,
      deletedMessages,
      multilineMessages,
      detectedPlatform: resolveDetectedPlatform(platformsSeen),
      hasGroupSystemEvents,
      dateOrder: dateResolution.order,
      dateOrderConfidence: dateResolution.confidence,
      participants: Array.from(participantsSet),
      orphanLines,
      warnings,
    },
  };
}
