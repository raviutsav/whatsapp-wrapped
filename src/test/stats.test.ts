import { describe, expect, it } from 'vitest';
import type { ParsedMessage } from '@/parser';
import { computeStatistics } from '@/stats';

function makeMsg(
  index: number,
  timestamp: Date | null,
  sender: string | null,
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
    rawTime: '09:00',
    sender,
    kind: 'user',
    contentType: 'text',
    body,
    rawHeader: '',
    ...overrides,
  };
}

function buildHandCalculatedDataset(): ParsedMessage[] {
  return [
    // Filtered out: before reporting start date
    makeMsg(0, new Date(2024, 4, 9, 23, 0, 0), 'Alice', 'Before range'),
    // Excluded: system message
    makeMsg(1, new Date(2024, 4, 10, 9, 0, 0), null, 'Messages are encrypted', {
      kind: 'system',
      contentType: 'system',
    }),
    // Msg 2 (Fri 09:05) - Alice turn start
    makeMsg(2, new Date(2024, 4, 10, 9, 5, 0), 'Alice', 'Coffee tomorrow? ☕'),
    // Msg 3 (Fri 09:07) - Alice same turn
    makeMsg(3, new Date(2024, 4, 10, 9, 7, 0), 'Alice', 'Coffee tomorrow sounds great!'),
    // Msg 4 (Fri 09:17) - Bob replies (10 min after Alice's turn end) + ZWJ emoji
    makeMsg(4, new Date(2024, 4, 10, 9, 17, 0), 'Bob', 'Yes! Coffee tomorrow works 👨‍👩‍👧‍👦'),
    // Msg 5 (Fri 23:30) - Bob media (late night, new session #2)
    makeMsg(5, new Date(2024, 4, 10, 23, 30, 0), 'Bob', '<Media omitted>', {
      contentType: 'media',
      mediaCategory: 'unknown',
    }),
    // Msg 6 (Sat 01:00) - Alice deleted (late night, 90m after Bob -> same session #2)
    makeMsg(6, new Date(2024, 4, 11, 1, 0, 0), 'Alice', 'This message was deleted', {
      contentType: 'deleted',
    }),
    // Msg 7 (Sat 14:00) - Bob text (13h gap -> new session #3)
    makeMsg(7, new Date(2024, 4, 11, 14, 0, 0), 'Bob', 'See you! 🎉'),
    // Msg 8 (Sun 10:00) - Alice text (20h gap -> new session #4, longest inactivity)
    makeMsg(8, new Date(2024, 4, 12, 10, 0, 0), 'Alice', 'On my way??'),
    // Msg 9 (Sun 10:05) - Unknown sender
    makeMsg(9, new Date(2024, 4, 12, 10, 5, 0), null, 'Hey'),
  ];
}

describe('computeStatistics', () => {
  it('matches all hand-calculated metrics and enforces numerical consistency', () => {
    const messages = buildHandCalculatedDataset();
    const stats = computeStatistics({
      messages,
      selectedUser: 'Alice',
      startDate: new Date(2024, 4, 10),
      endDate: new Date(2024, 4, 12),
      metadata: { chatTitle: 'Coffee Chat', isGroup: false, platform: 'android' },
    });

    // Filtering & exclusions
    expect(stats.period.filteredOutByDateRange).toBe(1);
    expect(stats.period.excludedSystemMessageCount).toBe(1);
    expect(stats.period.unknownSenderCount).toBe(1);
    expect(stats.period.reportingCalendarDays).toBe(3);

    // 1. Total messages & breakdown
    expect(stats.totalMessages).toBe(8);
    expect(stats.textMessages).toBe(6);
    expect(stats.mediaMessages).toBe(1);
    expect(stats.deletedMessages).toBe(1);
    expect(stats.textMessages + stats.mediaMessages + stats.deletedMessages).toBe(
      stats.totalMessages,
    );

    // 2. Sent vs received
    expect(stats.sentVsReceived).toEqual({
      selectedUser: 'Alice',
      sent: 4,
      received: 4,
      sentPercentage: 50,
      receivedPercentage: 50,
    });

    // 3. Total words (media & deleted contribute 0)
    expect(stats.totalWords).toBe(16);
    expect(stats.averageWordsPerTextMessage).toBe(2.67);

    // 4 & 5. Active days & averages
    expect(stats.activeDays).toBe(3);
    expect(stats.averageMessagesPerActiveDay).toBe(2.67);
    expect(stats.averageMessagesPerCalendarDay).toBe(2.67);

    // 6, 7, 8. Peak activity
    expect(stats.mostActiveMonth).toEqual({
      monthKey: '2024-05',
      label: 'May 2024',
      count: 8,
    });
    expect(stats.busiestDate).toEqual({ dateKey: '2024-05-10', count: 4 });
    expect(stats.mostActiveHour).toEqual({
      hour: 9,
      label: '09:00–09:59',
      count: 3,
    });

    // 9. Weekday vs weekend
    expect(stats.weekdayVsWeekend).toEqual({
      weekdayCount: 4,
      weekendCount: 4,
      weekdayPercentage: 50,
      weekendPercentage: 50,
      weekdayActiveDays: 1,
      weekendActiveDays: 2,
      weekdayAveragePerActiveDay: 4,
      weekendAveragePerActiveDay: 2,
    });

    // 10, 11, 12, 13. Breakdowns & streak
    expect(stats.monthlyActivity).toEqual([
      { monthKey: '2024-05', label: 'May 2024', count: 8, wordCount: 16 },
    ]);
    expect(stats.hourlyActivity).toHaveLength(24);
    expect(stats.hourlyActivity.reduce((s, h) => s + h.count, 0)).toBe(8);
    expect(stats.dailyHeatmap).toHaveLength(3);
    expect(stats.longestStreak).toEqual({
      days: 3,
      startDate: '2024-05-10',
      endDate: '2024-05-12',
    });

    // 14 & 15. Top words, phrases & emojis (no double counting ZWJ!)
    expect(stats.topWords[0]).toEqual({ word: 'coffee', count: 3 });
    expect(stats.topPhrases[0]).toEqual({ phrase: 'coffee tomorrow', count: 3 });
    expect(stats.emojiFrequency.totalEmojis).toBe(3);
    expect(stats.emojiFrequency.uniqueEmojis).toBe(3);
    expect(stats.emojiFrequency.topEmojis.map((e) => e.emoji)).toContain('👨‍👩‍👧‍👦');

    // 16 & 17. Longest message & questions (Bob's 4-word msg has more chars due to emoji)
    expect(stats.longestMessage?.wordCount).toBe(4);
    expect(stats.longestMessage?.sender).toBe('Bob');
    expect(stats.questionCount).toEqual({
      totalQuestionMarks: 3,
      messagesWithQuestions: 2,
      percentageOfTextMessages: 33.33,
    });

    // 18 & 19. Participant rankings & percentages
    expect(stats.participantRankings.map((p) => [p.sender, p.messageCount])).toEqual([
      ['Alice', 4],
      ['Bob', 3],
      ['Unknown', 1],
    ]);
    const rankingSum = stats.participantRankings.reduce(
      (sum, p) => sum + p.messageCount,
      0,
    );
    expect(rankingSum).toBe(stats.totalMessages);

    // 20. Late-night activity (default 00:00–05:00 -> Msg 6 at 01:00)
    expect(stats.lateNightActivity.windowLabel).toBe('00:00–05:00');
    expect(stats.lateNightActivity.count).toBe(1);
    expect(stats.lateNightActivity.percentage).toBe(12.5);

    // 21. Estimated response times (samples: Bob 10m, Alice 90m, Unknown 5m)
    expect(stats.estimatedResponseTimes).not.toBeNull();
    expect(stats.estimatedResponseTimes?.isEstimate).toBe(true);
    expect(stats.estimatedResponseTimes?.sampleCount).toBe(3);
    expect(stats.estimatedResponseTimes?.overallAverageMinutes).toBe(35);
    expect(stats.estimatedResponseTimes?.overallMedianMinutes).toBe(10);

    // 22. Conversation sessions
    expect(stats.conversationSessions?.totalSessions).toBe(4);

    // 23. Longest inactivity period (20 hours = 1200 min)
    expect(stats.longestInactivityPeriod?.durationMinutes).toBe(1200);
  });

  it('handles empty datasets and insufficient-data metrics safely', () => {
    const stats = computeStatistics({
      messages: [],
      selectedUser: null,
      startDate: null,
      endDate: null,
    });

    expect(stats.totalMessages).toBe(0);
    expect(stats.sentVsReceived).toBeNull();
    expect(stats.mostActiveMonth).toBeNull();
    expect(stats.busiestDate).toBeNull();
    expect(stats.mostActiveHour).toBeNull();
    expect(stats.longestMessage).toBeNull();
    expect(stats.estimatedResponseTimes).toBeNull();
    expect(stats.conversationSessions).toBeNull();
    expect(stats.longestInactivityPeriod).toBeNull();
    expect(stats.longestStreak).toEqual({ days: 0, startDate: null, endDate: null });
    expect(stats.hourlyActivity).toHaveLength(24);
  });

  it('returns null response times for single-participant chats and breaks ties deterministically', () => {
    const singleUserMsgs = [
      makeMsg(0, new Date(2024, 4, 10, 10, 0), 'Alice', 'Hello'),
      makeMsg(1, new Date(2024, 4, 10, 10, 5), 'Alice', 'World'),
      makeMsg(2, new Date(2024, 4, 11, 14, 0), 'Alice', 'Next day'),
    ];

    const stats = computeStatistics({
      messages: singleUserMsgs,
      selectedUser: 'Alice',
      startDate: null,
      endDate: null,
    });

    expect(stats.estimatedResponseTimes).toBeNull();
    expect(stats.conversationSessions?.totalSessions).toBe(2);
    // Earliest hour (10) wins tie with hour 14 if count were tied; here hour 10 has 2
    expect(stats.mostActiveHour?.hour).toBe(10);

    // Tie on top words: "hello", "world", "next", "day" all count 1 -> alphabetical
    expect(stats.topWords.map((w) => w.word)).toEqual([
      'day',
      'hello',
      'next',
      'world',
    ]);
  });

  it('excludes messages with null timestamps and is strictly deterministic', () => {
    const msgs = [
      makeMsg(0, null, 'Alice', 'Broken date'),
      makeMsg(1, new Date(2024, 4, 10, 10, 0), 'Alice', 'Valid 1'),
      makeMsg(2, new Date(2024, 4, 10, 10, 5), 'Bob', 'Valid 2'),
    ];

    const first = computeStatistics({
      messages: msgs,
      selectedUser: 'Alice',
      startDate: null,
      endDate: null,
    });
    const second = computeStatistics({
      messages: msgs,
      selectedUser: 'Alice',
      startDate: null,
      endDate: null,
    });

    expect(first.period.excludedNullTimestampCount).toBe(1);
    expect(first.totalMessages).toBe(2);
    expect(first).toEqual(second);
  });

  it('computes median message length, URL messages, period/monthly comparisons, and data sufficiency', () => {
    const msgs = [
      makeMsg(0, new Date(2026, 0, 5, 1, 15), 'Alice', 'Hi'), // 1 word, late night
      makeMsg(1, new Date(2026, 0, 5, 1, 16), 'Alice', 'Check https://example.com today'), // 4 words, URL, burst
      makeMsg(2, new Date(2026, 0, 6, 14, 0), 'Bob', 'One two three four five six'), // 6 words
      makeMsg(3, new Date(2026, 1, 10, 18, 0), 'Charlie', 'Weekend link www.test.org 🎉'), // 4 words, URL
      makeMsg(4, new Date(2026, 1, 14, 19, 0), 'Alice', 'Hello there friend'), // 3 words, Sat weekend
    ];

    const stats = computeStatistics({
      messages: msgs,
      selectedUser: 'Alice',
      startDate: new Date(2026, 0, 1),
      endDate: new Date(2026, 1, 28),
      metadata: { isGroup: true },
    });

    // Sorted word lengths: [1, 3, 5, 5, 6] -> median = 5
    expect(stats.medianWordsPerTextMessage).toBe(5);
    expect(stats.urlMessageCount).toBe(2);
    expect(stats.monthlyComparison).not.toBeNull();
    expect(stats.monthlyComparison?.firstMonth.monthKey).toBe('2026-01');
    expect(stats.monthlyComparison?.lastMonth.monthKey).toBe('2026-02');
    expect(stats.monthlyComparison?.deltaMessages).toBe(-1);
    expect(stats.periodComparison).not.toBeNull();
    expect(stats.mostActiveParticipant?.sender).toBe('Alice');
    expect(stats.leastActiveParticipant?.sender).toBe('Charlie'); // last in (count desc, sender asc) order
    expect(stats.metrics.quietestParticipant?.sufficientData).toBe(true);
    expect(stats.metrics.monthlyComparison?.sufficientData).toBe(true);
  });

  it('marks single-message chats as insufficient for multi-point comparisons', () => {
    const single = [
      makeMsg(0, new Date(2026, 4, 10, 12, 0), 'Alice', 'Only one message'),
    ];
    const stats = computeStatistics({
      messages: single,
      selectedUser: 'Alice',
      startDate: new Date(2026, 4, 10),
      endDate: new Date(2026, 4, 10),
    });

    expect(stats.totalMessages).toBe(1);
    expect(stats.medianWordsPerTextMessage).toBe(3);
    expect(stats.monthlyComparison).toBeNull();
    expect(stats.periodComparison).toBeNull();
    expect(stats.metrics.monthlyComparison?.sufficientData).toBe(false);
    expect(stats.metrics.periodComparison?.sufficientData).toBe(false);
    expect(stats.metrics.quietestParticipant?.sufficientData).toBe(false);
  });
});
