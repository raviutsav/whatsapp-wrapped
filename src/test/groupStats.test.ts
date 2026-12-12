import { describe, expect, it } from 'vitest';
import { generateAwards, generateWrappedInsights } from '@/insights';
import type { ParsedMessage } from '@/parser';
import { computeStatistics } from '@/stats';

function makeMsg(
  index: number,
  timestamp: Date,
  sender: string,
  body: string,
): ParsedMessage {
  return {
    id: `msg-${index}`,
    index,
    sourceLineStart: index + 1,
    sourceLineEnd: index + 1,
    timestamp,
    rawDate: '2026-04-01',
    rawTime: '10:00',
    sender,
    kind: 'user',
    contentType: 'text',
    body,
    rawHeader: '',
  };
}

function buildSyntheticGroupChat(): ParsedMessage[] {
  // 4 participants:
  // - Alice (MVP, 8 msgs, 2 double-text bursts, 3 session starts)
  // - Bob (Essayist + Link Sharer, 5 msgs, long texts + 2 URL messages)
  // - Charlie (Night Owl + Emoji Enthusiast, 5 msgs, 4 in 00:00-05:00 = 80%, 6 emojis = 120/100 msgs)
  // - Diana (Quietest Participant, 2 msgs)
  return [
    // Session 1: Apr 10, 20:00 (Alice initiates)
    makeMsg(0, new Date(2026, 3, 10, 20, 0), 'Alice', 'Hey group!'),
    makeMsg(1, new Date(2026, 3, 10, 20, 1), 'Alice', 'Anyone free tonight?'), // burst 1
    makeMsg(2, new Date(2026, 3, 10, 20, 5), 'Bob', 'Here is the agenda for our weekend trip https://example.com/plan'),
    makeMsg(3, new Date(2026, 3, 10, 20, 10), 'Diana', 'Maybe later'),

    // Session 2: Apr 10, 22:00 (> 60m gap -> Alice initiates)
    makeMsg(4, new Date(2026, 3, 10, 22, 0), 'Alice', 'Update time'),
    makeMsg(5, new Date(2026, 3, 10, 22, 1), 'Alice', 'Check the times'), // burst 2
    makeMsg(6, new Date(2026, 3, 10, 22, 5), 'Bob', 'Also check this second resource https://example.com/map for parking'),
    makeMsg(7, new Date(2026, 3, 10, 22, 10), 'Bob', 'Let me know if everyone agrees with the detailed route and timing'),
    makeMsg(8, new Date(2026, 3, 10, 22, 12), 'Bob', 'We should leave early so we avoid traffic along the highway'),
    makeMsg(9, new Date(2026, 3, 10, 22, 15), 'Bob', 'I will bring extra snacks and water bottles for everyone in the car'),

    // Session 3: Apr 11, 01:30 (> 60m gap -> Charlie initiates, late night 00:00-05:00)
    makeMsg(10, new Date(2026, 3, 11, 1, 30), 'Charlie', 'Late check-in! 🎉🔥'),
    makeMsg(11, new Date(2026, 3, 11, 1, 35), 'Charlie', 'Still awake 😂'),
    makeMsg(12, new Date(2026, 3, 11, 1, 40), 'Charlie', 'Packing now 🚀'),
    makeMsg(13, new Date(2026, 3, 11, 1, 45), 'Charlie', 'See you all 🥳✨'),

    // Session 4: May 02, 14:00 (Saturday -> Alice initiates)
    makeMsg(14, new Date(2026, 4, 2, 14, 0), 'Alice', 'May meetup?'),
    makeMsg(15, new Date(2026, 4, 2, 14, 5), 'Charlie', 'Yes!'),
    makeMsg(16, new Date(2026, 4, 2, 14, 10), 'Diana', 'Count me in'),
    makeMsg(17, new Date(2026, 4, 2, 14, 15), 'Alice', 'Great'),
    makeMsg(18, new Date(2026, 4, 2, 14, 20), 'Alice', 'Saturday works'),
    makeMsg(19, new Date(2026, 4, 2, 14, 25), 'Alice', 'See you at 5'),
  ];
}

describe('Group Chat Statistics & Group Awards', () => {
  it('computes Group MVP, Quietest Participant, Group Balance, and 60-minute sessions', () => {
    const messages = buildSyntheticGroupChat();
    const stats = computeStatistics({
      messages,
      selectedUser: null,
      startDate: new Date(2026, 3, 1),
      endDate: new Date(2026, 4, 31),
      metadata: { chatTitle: 'Roadtrip Crew', isGroup: true },
    });

    expect(stats.totalMessages).toBe(20);
    expect(stats.mostActiveParticipant?.sender).toBe('Alice');
    expect(stats.mostActiveParticipant?.messageCount).toBe(8);
    expect(stats.mostActiveParticipant?.percentage).toBe(40);

    expect(stats.leastActiveParticipant?.sender).toBe('Diana');
    expect(stats.leastActiveParticipant?.messageCount).toBe(2);
    expect(stats.leastActiveParticipant?.percentage).toBe(10);

    expect(stats.groupBalance).toEqual({
      activeParticipantCount: 4,
      topTwoCombinedCount: 13, // Alice (8) + Bob/Charlie (5) = 13
      topTwoCombinedPercentage: 65,
      participants: stats.participantRankings,
    });

    // When the Group Comes Alive
    expect(stats.busiestDate).toEqual({ dateKey: '2026-04-10', count: 10 });
    expect(stats.mostActiveMonth?.monthKey).toBe('2026-04');
    expect(stats.mostActiveMonth?.count).toBe(14);
    // Tied at 6 msgs between hour 14 and hour 22 -> earliest hour (14) wins tie
    expect(stats.mostActiveHour?.hour).toBe(14);

    // 60-minute group session approximation
    expect(stats.conversationSessions?.isApproximation).toBe(true);
    expect(stats.conversationSessions?.sessionGapMinutes).toBe(60);
    expect(stats.conversationSessions?.totalSessions).toBe(4);
    expect(stats.conversationSessions?.initiators[0]?.sender).toBe('Alice');
    expect(stats.conversationSessions?.initiators[0]?.count).toBe(3);

    // Normalized group awards
    const awards = generateAwards(stats);
    const byId = new Map(awards.map((a) => [a.id, a]));

    expect(byId.get('double-texter')?.winner).toBe('Alice');
    expect(byId.get('night-owl')?.winner).toBe('Charlie');
    expect(byId.get('essayist')?.winner).toBe('Bob');
    expect(byId.get('emoji-enthusiast')?.winner).toBe('Charlie');
    expect(byId.get('link-sharer')?.winner).toBe('Bob');
    expect(byId.get('conversation-starter')?.winner).toBe('Alice');
  });

  it('omits Quietest Participant when only one sender exists', () => {
    const soloMsgs = [
      makeMsg(0, new Date(2026, 3, 10, 10, 0), 'Alice', 'Hello'),
      makeMsg(1, new Date(2026, 3, 10, 10, 5), 'Alice', 'Anyone here?'),
    ];
    const stats = computeStatistics({
      messages: soloMsgs,
      selectedUser: null,
      startDate: null,
      endDate: null,
      metadata: { isGroup: true },
    });

    expect(stats.mostActiveParticipant?.sender).toBe('Alice');
    expect(stats.leastActiveParticipant).toBeNull();
    expect(stats.groupBalance).toBeNull();
    expect(stats.metrics.quietestParticipant?.sufficientData).toBe(false);
  });

  it('omits tied first-place Group Awards instead of breaking ties arbitrarily', () => {
    // Alice and Bob each have 5 messages, 2 link messages, 3 emojis (exact tie!)
    const tiedMsgs: ParsedMessage[] = [];
    for (let i = 0; i < 5; i += 1) {
      tiedMsgs.push(
        makeMsg(
          i * 2,
          new Date(2026, 3, 10, 12, i),
          'Alice',
          i < 2 ? 'Link https://a.com 🎉' : i === 2 ? 'Emoji 🎉' : 'Plain text',
        ),
        makeMsg(
          i * 2 + 1,
          new Date(2026, 3, 10, 13, i),
          'Bob',
          i < 2 ? 'Link https://b.com 🔥' : i === 2 ? 'Emoji 🔥' : 'Plain text',
        ),
      );
    }

    const stats = computeStatistics({
      messages: tiedMsgs,
      selectedUser: null,
      startDate: null,
      endDate: null,
      metadata: { isGroup: true },
    });

    const awards = generateAwards(stats);
    const awardIds = awards.map((a) => a.id);

    // Tied on Link Sharer (2 vs 2) and Emoji Enthusiast (60/100 vs 60/100) -> both omitted!
    expect(awardIds).not.toContain('link-sharer');
    expect(awardIds).not.toContain('emoji-enthusiast');

    const insights = generateWrappedInsights(stats);
    expect(insights.conversationType).toBe('group');
  });
});
