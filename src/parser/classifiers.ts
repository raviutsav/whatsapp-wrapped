import type { MediaCategory } from './types';

const INVISIBLE_DIRECTIONAL_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function stripInvisibleDirectional(value: string): string {
  return value.replace(INVISIBLE_DIRECTIONAL_RE, '');
}

const SYSTEM_MESSAGE_PATTERNS: RegExp[] = [
  /^Messages and calls are end-to-end encrypted/i,
  /^.+ created group "/i,
  /^.+ changed the subject (?:from ".+" )?to "/i,
  /^.+ changed this group's icon$/i,
  /^.+ deleted this group's icon$/i,
  /^.+ changed the group description$/i,
  /^.+ added .+$/i,
  /^.+ removed .+$/i,
  /^.+ left$/i,
  /^.+ joined using this group's invite link$/i,
  /^You joined using this group's invite link$/i,
  /^You were added$/i,
  /^You created group "/i,
  /^You changed the subject (?:from ".+" )?to "/i,
  /^.+ turned on disappearing messages/i,
  /^.+ turned off disappearing messages/i,
  /^.+ updated the message timer/i,
  /^Your security code with .+ changed/i,
  /^Missed (?:voice|video|group voice|group video) call$/i,
  /^Waiting for this message\. This may take a while\.$/i,
  /^.+ pinned a message$/i,
];

const GROUP_SYSTEM_MESSAGE_PATTERNS: RegExp[] = [
  /^.+ created group "/i,
  /^.+ changed the subject (?:from ".+" )?to "/i,
  /^.+ changed this group's icon$/i,
  /^.+ deleted this group's icon$/i,
  /^.+ changed the group description$/i,
  /^.+ added .+$/i,
  /^.+ removed .+$/i,
  /^.+ left$/i,
  /^.+ joined using this group's invite link$/i,
  /^You joined using this group's invite link$/i,
  /^You were added$/i,
  /^You created group "/i,
  /^You changed the subject (?:from ".+" )?to "/i,
  /^.+ pinned a message$/i,
];

export function isGroupSystemMessage(payload: string): boolean {
  const cleaned = stripInvisibleDirectional(payload).trim();
  if (!cleaned) {
    return false;
  }
  return GROUP_SYSTEM_MESSAGE_PATTERNS.some((pattern) => pattern.test(cleaned));
}

export function isLikelySystemMessage(payload: string): boolean {
  const cleaned = stripInvisibleDirectional(payload).trim();
  if (!cleaned) {
    return false;
  }
  return SYSTEM_MESSAGE_PATTERNS.some((pattern) => pattern.test(cleaned));
}

const DELETED_PLACEHOLDERS = new Set([
  'this message was deleted',
  'this message was deleted.',
  'you deleted this message',
  'you deleted this message.',
]);

export function isDeletedMessagePlaceholder(body: string): boolean {
  const cleaned = stripInvisibleDirectional(body).trim().toLowerCase();
  return DELETED_PLACEHOLDERS.has(cleaned);
}

const OMITTED_MEDIA_MAP: Array<{ pattern: RegExp; category: MediaCategory }> = [
  { pattern: /^<media omitted>$/i, category: 'unknown' },
  { pattern: /^image omitted$/i, category: 'image' },
  { pattern: /^video omitted$/i, category: 'video' },
  { pattern: /^audio omitted$/i, category: 'audio' },
  { pattern: /^sticker omitted$/i, category: 'sticker' },
  { pattern: /^gif omitted$/i, category: 'gif' },
  { pattern: /^document omitted$/i, category: 'document' },
  { pattern: /^contact card omitted$/i, category: 'contact' },
  { pattern: /^location omitted$/i, category: 'location' },
];

const ATTACHED_FILE_RE =
  /^(?:<attached:\s*(.+?)>|(.+?)\s*\(file attached\))$/i;

function inferCategoryFromFilename(filename: string): MediaCategory {
  const lower = filename.toLowerCase();
  if (lower.startsWith('img-') || /\.(jpe?g|png|webp|heic)$/i.test(lower)) {
    return 'image';
  }
  if (lower.startsWith('vid-') || /\.(mp4|mov|mkv|avi|3gp)$/i.test(lower)) {
    return 'video';
  }
  if (
    lower.startsWith('ptt-') ||
    lower.startsWith('aud-') ||
    /\.(opus|ogg|mp3|m4a|aac|wav)$/i.test(lower)
  ) {
    return 'audio';
  }
  if (lower.startsWith('stk-') || /\.webp$/i.test(lower)) {
    return 'sticker';
  }
  if (lower.endsWith('.gif')) {
    return 'gif';
  }
  if (lower.endsWith('.vcf')) {
    return 'contact';
  }
  if (
    lower.startsWith('doc-') ||
    /\.(pdf|docx?|xlsx?|pptx?|txt|csv|zip)$/i.test(lower)
  ) {
    return 'document';
  }
  return 'unknown';
}

export function classifyMediaPlaceholder(body: string): MediaCategory | null {
  const cleaned = stripInvisibleDirectional(body).trim();
  if (!cleaned) {
    return null;
  }

  for (const entry of OMITTED_MEDIA_MAP) {
    if (entry.pattern.test(cleaned)) {
      return entry.category;
    }
  }

  // Handle single-line or first-line attachment markers (e.g., "<attached: IMG-1.jpg>\nCaption")
  const firstLine = cleaned.split('\n')[0]?.trim() ?? '';
  const attachedMatch = ATTACHED_FILE_RE.exec(firstLine);
  if (attachedMatch) {
    const filename = attachedMatch[1] ?? attachedMatch[2] ?? '';
    return inferCategoryFromFilename(filename);
  }

  return null;
}
