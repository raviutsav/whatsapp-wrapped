export type MessageKind = 'user' | 'system';

export type MessageContentType = 'text' | 'media' | 'deleted' | 'system';

export type MediaCategory =
  | 'image'
  | 'video'
  | 'audio'
  | 'sticker'
  | 'document'
  | 'gif'
  | 'contact'
  | 'location'
  | 'unknown';

export type DetectedPlatform = 'android' | 'ios' | 'mixed' | 'unknown';

export type DateOrder = 'DMY' | 'MDY' | 'YMD';

export type DateOrderConfidence = 'explicit' | 'certain' | 'inferred' | 'ambiguous';

export interface ParsedMessage {
  /** Deterministic sequential ID (e.g. "msg-0", "msg-1") */
  id: string;
  /** Zero-based sequential index in the parsed conversation */
  index: number;
  /** 1-based starting line number in the source TXT */
  sourceLineStart: number;
  /** 1-based ending line number in the source TXT */
  sourceLineEnd: number;
  /** Validated timestamp; null only if timestamp could not be resolved */
  timestamp: Date | null;
  /** Original raw date string from the export */
  rawDate: string;
  /** Original raw time string from the export */
  rawTime: string;
  /** Sender display name or phone number; null for system messages */
  sender: string | null;
  /** Distinguishes user-authored messages from WhatsApp system events */
  kind: MessageKind;
  /** Semantic classification of the message payload */
  contentType: MessageContentType;
  /** Media category when contentType === 'media' */
  mediaCategory?: MediaCategory;
  /** Normalized message text (preserves multiline newlines, emojis, special chars) */
  body: string;
  /** Raw header prefix before message body */
  rawHeader: string;
}

export type ParserWarningCode =
  | 'EMPTY_INPUT'
  | 'ORPHAN_LINE_BEFORE_FIRST_MESSAGE'
  | 'AMBIGUOUS_DATE_FORMAT'
  | 'INVALID_CALENDAR_DATE'
  | 'MALFORMED_HEADER_CANDIDATE';

export interface ParserWarning {
  code: ParserWarningCode;
  line: number;
  rawLine: string;
  message: string;
}

export interface OrphanLine {
  line: number;
  rawLine: string;
}

export interface ParseDiagnostics {
  totalLines: number;
  parsedMessages: number;
  userMessages: number;
  systemMessages: number;
  mediaMessages: number;
  deletedMessages: number;
  multilineMessages: number;
  detectedPlatform: DetectedPlatform;
  hasGroupSystemEvents: boolean;
  dateOrder: DateOrder;
  dateOrderConfidence: DateOrderConfidence;
  participants: string[];
  orphanLines: OrphanLine[];
  warnings: ParserWarning[];
}

export interface ParseOptions {
  /**
   * Override automatic date-order detection (e.g. 'DMY' vs 'MDY').
   * Defaults to 'auto'.
   */
  dateOrder?: 'auto' | DateOrder;
  /**
   * Fallback date order when all dates in the chat are <= 12 and ambiguous.
   * Defaults to 'DMY'.
   */
  fallbackDateOrder?: DateOrder;
}

export interface ParseResult {
  messages: ParsedMessage[];
  diagnostics: ParseDiagnostics;
}
