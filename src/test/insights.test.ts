import { describe, expect, it } from 'vitest';
import { generateWrappedInsights } from '@/insights';
import type { ParsedMessage } from '@/parser';
import { computeStatistics, type ChatStatistics } from '@/stats';

function makeMsg(
  index: number,
  timestamp: Date,
  sender: string,
  body: string,
  overrides: Partial<ParsedMessage> = {},
): ParsedMessage {
  return {
    id: `msg-${index}`,
    index,
    sourceLineStart: index + 1,
    sourceLineEnd: index + 1,
    timestamp,
    rawDate: '2024-05-10',
    rawTime: '10:00',
    sender,
    kind: 'user',
    contentType: 'text',
    body,
    rawHeader: '',
    ...overrides,
  };
}

function buildGroupStats(): ChatStatistics {
  const messages: ParsedMessage[] = [
    makeMsg(0, new Date(2024, 4, 10, 1, 30), 'Alice', 'Weekend plans? 🎉🔥'),
    makeMsg(1, new Date(2024, 4, 10, 1, 32), 'Bob', 'Count me in! What time?? 🚀'),
    makeMsg(2, new Date(2024, 4, 10, 1, 35), 'Alice', 'Around 10am?'),
    makeMsg(3, new Date(2024, 4, 10, 1, 37), 'Bob', 'Works for me!'),
    makeMsg(4, new Date(2024, 4, 11, 10, 0), 'Charlie', '<Media omitted>', {
      contentType: 'media',
      mediaCategory: 'unknown',
    }),
    makeMsg(5, new Date(2024, 4, 11, 10, 5), 'Alice', 'Nice photo! 😂'),
    makeMsg(6, new Date(2024, 4, 12, 11, 0), 'Bob', 'Coffee spot? https://maps.example.com/cafe'),
    makeMsg(7, new Date(2024, 4, 12, 11, 2), 'Alice', 'The usual place works great for everyone today.'),
    makeMsg(8, new Date(2024, 4, 12, 11, 3), 'Alice', 'See you there!'),
    makeMsg(9, new Date(2024, 4, 13, 9, 0), 'Bob', 'Morning! https://example.com/route'),
    makeMsg(10, new Date(2024, 4, 13, 9, 5), 'Alice', 'On my way!'),
    makeMsg(11, new Date(2024, 4, 13, 9, 6), 'Alice', 'Grabbing coffee too'),
    makeMsg(12, new Date(2024, 4, 13, 9, 8), 'Bob', 'See you at the cafe!'),
  ];

  return computeStatistics({
    messages,
    selectedUser: 'Alice',
    startDate: new Date(2024, 4, 10),
    endDate: new Date(2024, 4, 13),
    metadata: { chatTitle: 'Weekend Crew', isGroup: true },
  });
}

describe('generateWrappedInsights', () => {
  it('generates group insights and awards deterministically from ChatStatistics', () => {
    const stats = buildGroupStats();
    const first = generateWrappedInsights(stats);
    const second = generateWrappedInsights(stats);

    expect(first).toEqual(second);
    expect(first.conversationType).toBe('group');
    expect(first.summaryHeadline).toContain('13 messages');
    expect(first.summaryHeadline).toContain('3 participants');

    const categories = first.insights.map((i) => i.category);
    expect(categories).toContain('volume');
    expect(categories).toContain('timing');
    expect(categories).toContain('streak');
    expect(categories).toContain('words');
    expect(categories).toContain('emojis');
    expect(categories).toContain('questions');
    expect(categories).toContain('participants');
    expect(categories).toContain('lateNight');
    expect(categories).toContain('sessions');

    const awardIds = first.awards.map((a) => a.id);
    expect(awardIds).toContain('double-texter');
    expect(awardIds).toContain('essayist');
    expect(awardIds).toContain('emoji-enthusiast');
    expect(awardIds).toContain('link-sharer');
    expect(awardIds).toContain('night-owl');

    const emojiAward = first.awards.find((a) => a.id === 'emoji-enthusiast');
    expect(emojiAward?.winner).toBe('Alice');
  });

  it('adapts copy for individual (1-on-1) conversations and value-dependent thresholds', () => {
    const messages: ParsedMessage[] = [
      makeMsg(0, new Date(2024, 4, 10, 14, 0), 'Alice', 'Hello there'),
      makeMsg(1, new Date(2024, 4, 10, 14, 2), 'Bob', 'Hi Alice'),
      makeMsg(2, new Date(2024, 4, 10, 14, 4), 'Alice', 'Quick sync today'),
      makeMsg(3, new Date(2024, 4, 10, 14, 6), 'Bob', 'Sure thing'),
    ];

    const stats = computeStatistics({
      messages,
      selectedUser: 'Alice',
      startDate: null,
      endDate: null,
      metadata: { isGroup: false },
    });

    const result = generateWrappedInsights(stats);
    expect(result.conversationType).toBe('individual');
    expect(result.skippedCategories).toContain('participants');
    expect(result.skippedCategories).toContain('lateNight');
    expect(result.skippedCategories).toContain('questions');

    const emojiInsight = result.insights.find((i) => i.category === 'emojis');
    expect(emojiInsight?.description).toContain('Zero emojis');
  });

  it('handles empty datasets gracefully without fabricating insights or awards', () => {
    const emptyStats = computeStatistics({
      messages: [],
      selectedUser: null,
      startDate: null,
      endDate: null,
    });

    const result = generateWrappedInsights(emptyStats);
    expect(result.conversationType).toBe('empty');
    expect(result.insights).toEqual([]);
    expect(result.awards).toEqual([]);
    expect(result.skippedCategories.length).toBeGreaterThan(0);
  });
});
