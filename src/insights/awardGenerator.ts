import type { ChatStatistics } from '@/stats';
import { formatNumber } from './templates';
import type { GeneratedAward } from './types';

export const AWARD_MIN_SAMPLE_SIZES = {
  minParticipantMessages: 5,
  minTextMessagesForEssayist: 5,
  minLateNightMessages: 2,
  minEmojis: 3,
  minUrlMessages: 2,
  minDoubleTextBursts: 2,
  minSessions: 3,
  minSessionStarts: 2,
} as const;

/**
 * Selects a unique first-place winner sorted descending by `getScore`.
 * Returns null if no candidates exist or if 1st and 2nd place are tied.
 */
function pickUniqueWinner<T>(
  candidates: readonly T[],
  getScore: (item: T) => number,
): T | null {
  if (candidates.length === 0) {
    return null;
  }
  const sorted = [...candidates].sort((a, b) => getScore(b) - getScore(a));
  const first = sorted[0];
  const second = sorted[1];
  if (!first) {
    return null;
  }
  if (second && getScore(first) === getScore(second)) {
    return null;
  }
  return first;
}

export function generateAwards(stats: ChatStatistics): GeneratedAward[] {
  if (stats.totalMessages === 0 || stats.participantRankings.length === 0) {
    return [];
  }

  const awards: GeneratedAward[] = [];
  const rankings = stats.participantRankings;
  const isGroup =
    stats.metadata.isGroup !== undefined
      ? stats.metadata.isGroup
      : rankings.length > 2;

  const eligiblePool = rankings.filter(
    (p) => p.messageCount >= AWARD_MIN_SAMPLE_SIZES.minParticipantMessages,
  );
  const participantPool = eligiblePool.length > 0 ? eligiblePool : rankings;

  // 1. Double Texter (highest consecutive multi-message bursts)
  const doubleTexter = pickUniqueWinner(
    participantPool.filter(
      (p) => p.doubleTextBursts >= AWARD_MIN_SAMPLE_SIZES.minDoubleTextBursts,
    ),
    (p) => p.doubleTextBursts,
  );
  if (doubleTexter) {
    awards.push({
      id: 'double-texter',
      title: 'Double Texter',
      winner: doubleTexter.sender,
      reason: `Sent ${formatNumber(doubleTexter.doubleTextBursts)} multi-message bursts (up to ${doubleTexter.maxConsecutiveMessages} in a row).`,
      metricValue: `${formatNumber(doubleTexter.doubleTextBursts)} bursts`,
    });
  }

  // 2. Night Owl (highest percentage of messages sent in 00:00–05:00)
  const nightOwl = pickUniqueWinner(
    participantPool.filter(
      (p) => p.lateNightCount >= AWARD_MIN_SAMPLE_SIZES.minLateNightMessages,
    ),
    (p) => p.lateNightPercentage,
  );
  if (nightOwl) {
    awards.push({
      id: 'night-owl',
      title: 'Night Owl',
      winner: nightOwl.sender,
      reason: `Sent ${nightOwl.lateNightPercentage}% of their messages (${formatNumber(nightOwl.lateNightCount)}) between ${stats.lateNightActivity.windowLabel}.`,
      metricValue: `${nightOwl.lateNightPercentage}% late-night`,
    });
  }

  // 3. Essayist (highest average words per text message, min 5 text messages)
  const essayist = pickUniqueWinner(
    participantPool.filter(
      (p) =>
        p.textMessageCount >= AWARD_MIN_SAMPLE_SIZES.minTextMessagesForEssayist &&
        p.wordCount > 0,
    ),
    (p) => p.averageWordsPerMessage,
  );
  if (essayist) {
    awards.push({
      id: 'essayist',
      title: 'Essayist',
      winner: essayist.sender,
      reason: `Averaged ${essayist.averageWordsPerMessage} words per text message across ${formatNumber(essayist.wordCount)} total words.`,
      metricValue: `${essayist.averageWordsPerMessage} words/msg`,
    });
  }

  // 4. Emoji Enthusiast (highest emoji usage per 100 messages)
  const emojiLeader = pickUniqueWinner(
    participantPool.filter(
      (p) => p.emojiCount >= AWARD_MIN_SAMPLE_SIZES.minEmojis,
    ),
    (p) => p.emojisPer100Messages,
  );
  if (emojiLeader) {
    awards.push({
      id: 'emoji-enthusiast',
      title: 'Emoji Enthusiast',
      winner: emojiLeader.sender,
      reason: `Used ${emojiLeader.emojisPer100Messages} emojis per 100 messages (${formatNumber(emojiLeader.emojiCount)} total).`,
      metricValue: `${emojiLeader.emojisPer100Messages} / 100 msgs`,
    });
  }

  // 5. Link Sharer (highest number of URL-containing messages; Group Wrapped)
  if (isGroup) {
    const linkSharer = pickUniqueWinner(
      participantPool.filter(
        (p) => p.urlMessageCount >= AWARD_MIN_SAMPLE_SIZES.minUrlMessages,
      ),
      (p) => p.urlMessageCount,
    );
    if (linkSharer) {
      awards.push({
        id: 'link-sharer',
        title: 'Link Sharer',
        winner: linkSharer.sender,
        reason: `Shared ${formatNumber(linkSharer.urlMessageCount)} messages containing links with the group.`,
        metricValue: `${formatNumber(linkSharer.urlMessageCount)} link msgs`,
      });
    }
  }

  // 6. Conversation Starter (most frequent initiator of a new session)
  if (
    stats.conversationSessions &&
    stats.conversationSessions.totalSessions >= AWARD_MIN_SAMPLE_SIZES.minSessions
  ) {
    const eligibleNames = new Set(participantPool.map((p) => p.sender));
    const starter = pickUniqueWinner(
      stats.conversationSessions.initiators.filter(
        (i) =>
          eligibleNames.has(i.sender) &&
          i.count >= AWARD_MIN_SAMPLE_SIZES.minSessionStarts,
      ),
      (i) => i.count,
    );
    if (starter) {
      awards.push({
        id: 'conversation-starter',
        title: 'Conversation Starter',
        winner: starter.sender,
        reason: `Kicked off ${formatNumber(starter.count)} of ${formatNumber(stats.conversationSessions.totalSessions)} sessions (${starter.percentage}%).`,
        metricValue: `${formatNumber(starter.count)} starts`,
      });
    }
  }

  return awards;
}
