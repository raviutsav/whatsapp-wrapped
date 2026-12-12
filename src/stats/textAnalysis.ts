const WORD_TOKEN_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const EXTENDED_PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const REGIONAL_INDICATOR_PAIR_RE = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;

export const DEFAULT_STOPWORDS: ReadonlySet<string> = new Set([
  'a', 'about', 'after', 'all', 'also', 'am', 'an', 'and', 'any', 'are', 'as', 'at',
  'be', 'because', 'been', 'being', 'but', 'by',
  'can', 'could',
  'did', 'do', 'does', 'doing', 'done', 'dont', "don't",
  'for', 'from',
  'get', 'got',
  'had', 'has', 'have', 'he', 'her', 'here', 'hers', 'him', 'his', 'how',
  'i', 'if', 'im', "i'm", 'in', 'into', 'is', 'it', 'its', "it's",
  'just',
  'like',
  'me', 'more', 'my',
  'no', 'not', 'now',
  'of', 'ok', 'okay', 'on', 'only', 'or', 'our', 'out', 'over',
  'she', 'so', 'some',
  'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'to', 'too',
  'up', 'us',
  'very',
  'was', 'we', 'were', 'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would',
  'yeah', 'yes', 'you', 'your',
]);

export function createStopwordSet(extraStopwords?: readonly string[]): Set<string> {
  const set = new Set(DEFAULT_STOPWORDS);
  if (extraStopwords) {
    for (const word of extraStopwords) {
      const normalized = word.trim().toLowerCase();
      if (normalized) {
        set.add(normalized);
      }
    }
  }
  return set;
}

export function tokenizeWords(text: string): string[] {
  const matches = text.match(WORD_TOKEN_RE);
  return matches ?? [];
}

export function countWords(text: string): number {
  return tokenizeWords(text).length;
}

export function extractMeaningfulWords(
  text: string,
  stopwords: ReadonlySet<string>,
): string[] {
  const withoutUrls = text.replace(URL_RE, ' ');
  const tokens = tokenizeWords(withoutUrls);
  const result: string[] = [];

  for (const raw of tokens) {
    const lower = raw.toLowerCase();
    if (lower.length <= 1) {
      continue;
    }
    if (/^\d+$/.test(lower)) {
      continue;
    }
    if (stopwords.has(lower)) {
      continue;
    }
    result.push(lower);
  }

  return result;
}

export function extractBigrams(
  text: string,
  stopwords: ReadonlySet<string>,
): string[] {
  const bigrams: string[] = [];
  const lines = text.split('\n');

  for (const line of lines) {
    const tokens = tokenizeWords(line).map((t) => t.toLowerCase());
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const w1 = tokens[i];
      const w2 = tokens[i + 1];
      if (!w1 || !w2) {
        continue;
      }
      if (
        w1.length <= 1 ||
        w2.length <= 1 ||
        /^\d+$/.test(w1) ||
        /^\d+$/.test(w2) ||
        stopwords.has(w1) ||
        stopwords.has(w2)
      ) {
        continue;
      }
      bigrams.push(`${w1} ${w2}`);
    }
  }

  return bigrams;
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null;

/**
 * Extracts emoji grapheme clusters without double-counting multi-codepoint
 * ZWJ sequences, skin-tone modifiers, or flag pairs.
 */
export function extractEmojis(text: string): string[] {
  const emojis: string[] = [];

  if (graphemeSegmenter) {
    for (const { segment } of graphemeSegmenter.segment(text)) {
      if (
        EXTENDED_PICTOGRAPHIC_RE.test(segment) ||
        REGIONAL_INDICATOR_PAIR_RE.test(segment)
      ) {
        emojis.push(segment);
      }
    }
    return emojis;
  }

  // Fallback if Intl.Segmenter is unavailable
  const fallbackMatches = text.match(/\p{Extended_Pictographic}/gu);
  return fallbackMatches ?? [];
}

export function countQuestionMarks(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '?') {
      count += 1;
    }
  }
  return count;
}

const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;

export function countLinks(text: string): number {
  const matches = text.match(URL_RE);
  return matches ? matches.length : 0;
}
