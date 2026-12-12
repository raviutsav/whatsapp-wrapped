import { describe, expect, it } from 'vitest';
import { parseWhatsAppChat } from '@/parser';
import androidStandard from './fixtures/android-standard.txt?raw';
import emojiUnicode from './fixtures/emoji-unicode.txt?raw';
import iosStandard from './fixtures/ios-standard.txt?raw';
import malformed from './fixtures/malformed.txt?raw';
import multiline from './fixtures/multiline.txt?raw';
import specialCharacters from './fixtures/special-characters.txt?raw';
import systemAndMedia from './fixtures/system-and-media.txt?raw';
import timestampsAndDates from './fixtures/timestamps-and-dates.txt?raw';

const fixtures = {
  'android-standard.txt': androidStandard,
  'ios-standard.txt': iosStandard,
  'multiline.txt': multiline,
  'emoji-unicode.txt': emojiUnicode,
  'system-and-media.txt': systemAndMedia,
  'timestamps-and-dates.txt': timestampsAndDates,
  'special-characters.txt': specialCharacters,
  'malformed.txt': malformed,
} as const;

function loadFixture(name: keyof typeof fixtures): string {
  return fixtures[name];
}

describe('parseWhatsAppChat', () => {
  it('parses a standard Android export with user, system, media, and deleted messages', () => {
    const result = parseWhatsAppChat(loadFixture('android-standard.txt'));

    expect(result.diagnostics.detectedPlatform).toBe('android');
    expect(result.diagnostics.dateOrder).toBe('DMY');
    expect(result.diagnostics.dateOrderConfidence).toBe('certain');
    expect(result.diagnostics.parsedMessages).toBe(6);
    expect(result.diagnostics.systemMessages).toBe(1);
    expect(result.diagnostics.userMessages).toBe(5);
    expect(result.diagnostics.mediaMessages).toBe(1);
    expect(result.diagnostics.deletedMessages).toBe(1);
    expect(result.diagnostics.participants).toEqual(['Alice', 'Bob']);

    expect(result.messages[0]).toMatchObject({
      kind: 'system',
      contentType: 'system',
      sender: null,
    });
    expect(result.messages[1]).toMatchObject({
      kind: 'user',
      contentType: 'text',
      sender: 'Alice',
      body: 'Hey! Are we still on for coffee today?',
    });
    expect(result.messages[3]).toMatchObject({
      kind: 'user',
      contentType: 'media',
      mediaCategory: 'unknown',
      sender: 'Alice',
    });
    expect(result.messages[4]).toMatchObject({
      kind: 'user',
      contentType: 'deleted',
      sender: 'Bob',
    });
  });

  it('parses an iOS export with directional marks and narrow no-break spaces', () => {
    const result = parseWhatsAppChat(loadFixture('ios-standard.txt'));

    expect(result.diagnostics.detectedPlatform).toBe('ios');
    expect(result.diagnostics.parsedMessages).toBe(5);
    expect(result.diagnostics.systemMessages).toBe(1);
    expect(result.diagnostics.mediaMessages).toBe(2);
    expect(result.diagnostics.deletedMessages).toBe(1);

    expect(result.messages[1]?.timestamp).toEqual(new Date(2024, 4, 14, 9, 16, 45));
    expect(result.messages[2]).toMatchObject({
      contentType: 'media',
      mediaCategory: 'image',
      sender: 'Bob',
    });
    expect(result.messages[3]).toMatchObject({
      contentType: 'media',
      mediaCategory: 'sticker',
      sender: 'Alice',
    });
    expect(result.messages[3]?.timestamp).toEqual(new Date(2024, 4, 14, 21, 18, 22));
    expect(result.messages[4]).toMatchObject({
      contentType: 'deleted',
      sender: 'Bob',
    });
  });

  it('preserves multiline messages including blank lines and non-header colons', () => {
    const result = parseWhatsAppChat(loadFixture('multiline.txt'));

    expect(result.diagnostics.parsedMessages).toBe(3);
    expect(result.diagnostics.multilineMessages).toBe(2);

    expect(result.messages[0]?.body).toBe(
      "Here is the packing list:\n- Passport\n- Charger\n\nAlso don't forget:\n1. Snacks\n2. Water bottle",
    );
    expect(result.messages[0]?.sourceLineStart).toBe(1);
    expect(result.messages[0]?.sourceLineEnd).toBe(7);

    expect(result.messages[1]?.body).toBe(
      'Got it!\nNote: I will bring the camera too.',
    );
  });

  it('handles emojis, ZWJ sequences, non-Latin scripts, and phone/emoji senders', () => {
    const result = parseWhatsAppChat(loadFixture('emoji-unicode.txt'));

    expect(result.diagnostics.parsedMessages).toBe(3);
    expect(result.diagnostics.participants).toEqual([
      '🚀 Priya ✨',
      '+91 98765 43210',
    ]);
    expect(result.messages[1]?.body).toContain('🙏🏽❤️‍🔥👨‍👩‍👧‍👦🇮🇳');
    expect(result.messages[2]?.body).toBe('नमस्ते! こんにちは! مرحبا 🌟');
  });

  it('separates system events (even with colons) and classifies media & deleted placeholders', () => {
    const result = parseWhatsAppChat(loadFixture('system-and-media.txt'));

    expect(result.diagnostics.systemMessages).toBe(4);
    expect(result.diagnostics.mediaMessages).toBe(5);
    expect(result.diagnostics.deletedMessages).toBe(1);

    // System message containing ": " in the new group subject
    expect(result.messages[1]).toMatchObject({
      kind: 'system',
      contentType: 'system',
      sender: null,
      body: 'Alice changed the subject from "Trip 2024" to "Goa: Plan 2024"',
    });

    expect(result.messages[4]).toMatchObject({
      contentType: 'media',
      mediaCategory: 'image',
    });
    expect(result.messages[5]).toMatchObject({
      contentType: 'media',
      mediaCategory: 'video',
    });
    expect(result.messages[6]).toMatchObject({
      contentType: 'media',
      mediaCategory: 'audio',
    });
    expect(result.messages[7]).toMatchObject({
      contentType: 'media',
      mediaCategory: 'document',
    });
    expect(result.messages[9]).toMatchObject({
      kind: 'system',
      contentType: 'system',
      sender: null,
    });
  });

  it('handles 12h/24h timestamps, 2-digit years, and MDY date order detection', () => {
    const result = parseWhatsAppChat(loadFixture('timestamps-and-dates.txt'));

    expect(result.diagnostics.dateOrder).toBe('MDY');
    expect(result.diagnostics.dateOrderConfidence).toBe('certain');
    expect(result.messages[0]?.timestamp).toEqual(new Date(2024, 4, 21, 0, 0, 0));
    expect(result.messages[1]?.timestamp).toEqual(new Date(2024, 4, 21, 12, 5, 0));
    expect(result.messages[2]?.timestamp).toEqual(new Date(2024, 4, 21, 23, 59, 0));
    expect(result.messages[3]?.timestamp).toEqual(new Date(2024, 4, 22, 0, 5, 30));
  });

  it('supports ISO YYYY-MM-DD and dot-separated DD.MM.YYYY formats', () => {
    const isoChat = parseWhatsAppChat(
      '2024-05-14, 08:30 - Alice: ISO date test\n2024-05-14, 08:31 - Bob: Works!',
    );
    expect(isoChat.diagnostics.dateOrder).toBe('YMD');
    expect(isoChat.messages[0]?.timestamp).toEqual(new Date(2024, 4, 14, 8, 30, 0));

    const dotChat = parseWhatsAppChat(
      '23.05.2024, 19:45 - Alice: European dot format',
    );
    expect(dotChat.diagnostics.dateOrder).toBe('DMY');
    expect(dotChat.messages[0]?.timestamp).toEqual(new Date(2024, 4, 23, 19, 45, 0));
  });

  it('flags ambiguous DMY/MDY dates and respects explicit dateOrder override', () => {
    const ambiguousInput = [
      '01/05/2024, 10:00 - Alice: First',
      '02/06/2024, 11:00 - Bob: Second',
    ].join('\n');

    const autoResult = parseWhatsAppChat(ambiguousInput);
    expect(autoResult.diagnostics.dateOrderConfidence).toBe('ambiguous');
    expect(
      autoResult.diagnostics.warnings.some((w) => w.code === 'AMBIGUOUS_DATE_FORMAT'),
    ).toBe(true);

    const mdyResult = parseWhatsAppChat(ambiguousInput, { dateOrder: 'MDY' });
    expect(mdyResult.diagnostics.dateOrder).toBe('MDY');
    expect(mdyResult.diagnostics.dateOrderConfidence).toBe('explicit');
    expect(mdyResult.messages[0]?.timestamp).toEqual(new Date(2024, 0, 5, 10, 0, 0));
  });

  it('handles commas, colons, URLs, JSON, and quotes in sender names and bodies', () => {
    const result = parseWhatsAppChat(loadFixture('special-characters.txt'));

    expect(result.diagnostics.parsedMessages).toBe(3);
    expect(result.diagnostics.participants).toEqual(['Alice, Jr.', 'Bob']);
    expect(result.messages[0]?.body).toBe(
      'Check this URL: https://example.com/a:b?x=1,2&y=3',
    );
    expect(result.messages[1]?.body).toBe(
      'JSON sample: {"key": "value", "time": "14:31 - fake"}',
    );
    expect(result.messages[2]?.body).toBe(
      'Ratio is 3:1, and quotes "hello: world" work fine!',
    );
  });

  it('records orphan lines, malformed header candidates, and invalid calendar dates without discarding content', () => {
    const result = parseWhatsAppChat(loadFixture('malformed.txt'));

    expect(result.diagnostics.orphanLines).toEqual([
      { line: 1, rawLine: 'This orphan line sits before any valid message header' },
      { line: 2, rawLine: 'Another stray headerless line' },
    ]);

    const warningCodes = result.diagnostics.warnings.map((w) => w.code);
    expect(warningCodes).toContain('ORPHAN_LINE_BEFORE_FIRST_MESSAGE');
    expect(warningCodes).toContain('MALFORMED_HEADER_CANDIDATE');
    expect(warningCodes).toContain('INVALID_CALENDAR_DATE');

    // Malformed 25:99 line was preserved inside message 0 rather than dropped
    expect(result.messages[0]?.body).toContain(
      '21/09/2024, 25:99 - Bob: Malformed hour/minute line preserved as continuation',
    );

    // 30/02/2024 has a valid header structure but impossible calendar date -> timestamp is null
    const invalidDateMsg = result.messages.find((m) => m.rawDate === '30/02/2024');
    expect(invalidDateMsg).toBeDefined();
    expect(invalidDateMsg?.timestamp).toBeNull();
  });

  it('handles empty input and UTF-8 BOM deterministically', () => {
    const emptyResult = parseWhatsAppChat('   \n  ');
    expect(emptyResult.messages).toEqual([]);
    expect(emptyResult.diagnostics.warnings[0]?.code).toBe('EMPTY_INPUT');

    const bomInput = '\uFEFF14/05/2024, 09:16 - Alice: Hello with BOM';
    const first = parseWhatsAppChat(bomInput);
    const second = parseWhatsAppChat(bomInput);

    expect(first.messages[0]?.sender).toBe('Alice');
    expect(first).toEqual(second);
  });
});
