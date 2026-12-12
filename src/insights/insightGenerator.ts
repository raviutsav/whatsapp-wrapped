import type { ChatStatistics } from '@/stats';
import { formatDurationMinutes, formatNumber, pickVariant } from './templates';
import type { ConversationType, GeneratedInsight, InsightCategory } from './types';

export function detectConversationType(stats: ChatStatistics): ConversationType {
  if (stats.totalMessages === 0) {
    return 'empty';
  }
  if (stats.metadata.isGroup !== undefined) {
    return stats.metadata.isGroup ? 'group' : 'individual';
  }
  if (stats.participantRankings.length > 2) {
    return 'group';
  }
  return 'individual';
}

function computeSeed(stats: ChatStatistics): number {
  return (
    stats.totalMessages * 31 +
    stats.totalWords * 17 +
    stats.activeDays * 13 +
    stats.participantRankings.length * 7
  );
}

export function generateInsights(stats: ChatStatistics): {
  conversationType: ConversationType;
  summaryHeadline: string;
  insights: GeneratedInsight[];
  skippedCategories: InsightCategory[];
} {
  const conversationType = detectConversationType(stats);
  const insights: GeneratedInsight[] = [];
  const skippedCategories: InsightCategory[] = [];

  if (conversationType === 'empty') {
    return {
      conversationType: 'empty',
      summaryHeadline: 'Not enough messages in this date range to build a recap yet.',
      insights: [],
      skippedCategories: [
        'volume',
        'timing',
        'streak',
        'words',
        'emojis',
        'questions',
        'participants',
        'lateNight',
        'responseTime',
        'sessions',
        'inactivity',
      ],
    };
  }

  const seed = computeSeed(stats);
  const isGroup = conversationType === 'group';

  // Summary Headline
  const msgWord = stats.totalMessages === 1 ? 'message' : 'messages';
  const summaryHeadline = isGroup
    ? `${formatNumber(stats.totalMessages)} ${msgWord} shared across ${stats.participantRankings.length} participants.`
    : `${formatNumber(stats.totalMessages)} ${msgWord} exchanged across ${formatNumber(stats.activeDays)} active ${stats.activeDays === 1 ? 'day' : 'days'}.`;

  // 1. Volume & Balance
  if (stats.totalMessages > 0) {
    let description: string;
    if (stats.sentVsReceived && !isGroup) {
      const { selectedUser, sentPercentage, receivedPercentage } = stats.sentVsReceived;
      if (Math.abs(sentPercentage - receivedPercentage) <= 8) {
        description = pickVariant(
          [
            `A nearly even split: ${selectedUser} sent ${sentPercentage}% of the ${formatNumber(stats.totalMessages)} messages.`,
            `Balanced back-and-forth with ${formatNumber(stats.totalMessages)} total messages (${sentPercentage}% sent, ${receivedPercentage}% received).`,
          ],
          seed + 1,
        );
      } else if (sentPercentage > receivedPercentage) {
        description = pickVariant(
          [
            `${selectedUser} kept the conversation moving, sending ${sentPercentage}% of all ${formatNumber(stats.totalMessages)} messages.`,
            `Out of ${formatNumber(stats.totalMessages)} messages, ${selectedUser} accounted for ${sentPercentage}% of the total.`,
          ],
          seed + 1,
        );
      } else {
        description = pickVariant(
          [
            `Out of ${formatNumber(stats.totalMessages)} messages, ${receivedPercentage}% were incoming to ${selectedUser}.`,
            `${selectedUser} received ${receivedPercentage}% of the ${formatNumber(stats.totalMessages)} messages in this chat.`,
          ],
          seed + 1,
        );
      }
    } else if (stats.totalMessages >= 5000) {
      description = pickVariant(
        [
          `${formatNumber(stats.totalMessages)} messages across ${formatNumber(stats.activeDays)} active days—that's ${stats.averageMessagesPerActiveDay} messages on an average active day.`,
          `A high-volume chat with ${formatNumber(stats.totalMessages)} messages and an average of ${stats.averageMessagesPerActiveDay} messages per active day.`,
        ],
        seed + 1,
      );
    } else {
      description = pickVariant(
        [
          `${formatNumber(stats.totalMessages)} messages exchanged over ${formatNumber(stats.activeDays)} active ${stats.activeDays === 1 ? 'day' : 'days'}, averaging ${stats.averageMessagesPerActiveDay} per active day.`,
          `You clocked ${formatNumber(stats.totalMessages)} messages in total—an average of ${stats.averageMessagesPerActiveDay} on every day you chatted.`,
        ],
        seed + 1,
      );
    }

    insights.push({
      id: 'insight-volume',
      category: 'volume',
      headline: stats.totalMessages >= 5000 ? 'Nonstop Chatter' : 'Message Volume',
      description,
      highlightValue: `${formatNumber(stats.totalMessages)} messages`,
    });
  } else {
    skippedCategories.push('volume');
  }

  // 2. Timing (Peak hour, busiest date, weekday vs weekend)
  if (stats.mostActiveHour && stats.busiestDate) {
    const { weekdayPercentage, weekendPercentage } = stats.weekdayVsWeekend;
    const timingDescription =
      weekendPercentage >= 55
        ? pickVariant(
            [
              `Weekends took the lead (${weekendPercentage}% of messages), with peak activity around ${stats.mostActiveHour.label}.`,
              `Weekend catch-ups drove ${weekendPercentage}% of the chat, peaking at ${stats.mostActiveHour.label}.`,
            ],
            seed + 2,
          )
        : weekdayPercentage >= 75
          ? pickVariant(
              [
                `Most of the talking happened on weekdays (${weekdayPercentage}%), peaking during ${stats.mostActiveHour.label}.`,
                `Weekdays carried ${weekdayPercentage}% of the conversation, with ${stats.mostActiveHour.label} as the busiest hour.`,
              ],
              seed + 2,
            )
          : pickVariant(
              [
                `Peak hour was ${stats.mostActiveHour.label} (${formatNumber(stats.mostActiveHour.count)} messages), and ${stats.busiestDate.dateKey} topped the calendar with ${formatNumber(stats.busiestDate.count)} messages.`,
                `${stats.busiestDate.dateKey} was the busiest single day (${formatNumber(stats.busiestDate.count)} messages), while ${stats.mostActiveHour.label} was the prime hour overall.`,
              ],
              seed + 2,
            );

    insights.push({
      id: 'insight-timing',
      category: 'timing',
      headline: weekendPercentage >= 55 ? 'Weekend Rhythm' : 'Prime Chatting Hours',
      description: timingDescription,
      highlightValue: stats.mostActiveHour.label,
    });
  } else {
    skippedCategories.push('timing');
  }

  // 3. Streak
  if (stats.longestStreak.days >= 2 && stats.longestStreak.startDate && stats.longestStreak.endDate) {
    const streakDays = stats.longestStreak.days;
    const description =
      streakDays >= 30
        ? pickVariant(
            [
              `An impressive ${streakDays}-day daily streak from ${stats.longestStreak.startDate} to ${stats.longestStreak.endDate}.`,
              `${streakDays} consecutive days without missing a beat (${stats.longestStreak.startDate} to ${stats.longestStreak.endDate}).`,
            ],
            seed + 3,
          )
        : pickVariant(
            [
              `Your longest uninterrupted run lasted ${streakDays} consecutive days (${stats.longestStreak.startDate} to ${stats.longestStreak.endDate}).`,
              `You kept the streak alive for ${streakDays} days straight between ${stats.longestStreak.startDate} and ${stats.longestStreak.endDate}.`,
            ],
            seed + 3,
          );

    insights.push({
      id: 'insight-streak',
      category: 'streak',
      headline: `${streakDays}-Day Streak`,
      description,
      highlightValue: `${streakDays} days`,
    });
  } else {
    skippedCategories.push('streak');
  }

  // 4. Words & Signature Word
  if (stats.textMessages > 0 && stats.totalWords > 0) {
    const userTopWord = !isGroup ? stats.selectedUserStats?.topWord : null;
    const topWord = userTopWord ?? stats.topWords[0];
    const wordIntro = userTopWord
      ? `Your go-to word was "${userTopWord.word}" (${formatNumber(userTopWord.count)} uses) out of ${formatNumber(stats.selectedUserStats?.wordCount ?? stats.totalWords)} words you wrote.`
      : topWord
        ? `Across ${formatNumber(stats.totalWords)} total words, "${topWord.word}" led the vocabulary (${formatNumber(topWord.count)} uses).`
        : `You wrote ${formatNumber(stats.totalWords)} words, averaging ${stats.averageWordsPerTextMessage} words per text message.`;

    const longestDetail =
      stats.longestMessage && stats.longestMessage.wordCount >= 25
        ? ` The longest single message stretched to ${formatNumber(stats.longestMessage.wordCount)} words by ${stats.longestMessage.sender}.`
        : '';

    insights.push({
      id: 'insight-words',
      category: 'words',
      headline:
        stats.averageWordsPerTextMessage >= 12
          ? 'Storytellers at Heart'
          : 'Short & Snappy',
      description: `${wordIntro}${longestDetail}`,
      highlightValue: topWord ? `“${topWord.word}”` : `${formatNumber(stats.totalWords)} words`,
    });
  } else {
    skippedCategories.push('words');
  }

  // 5. Emoji Usage (uses selected user's signature emoji in Individual mode)
  if (stats.textMessages > 0) {
    const { totalEmojis, uniqueEmojis, topEmojis } = stats.emojiFrequency;
    const userTopEmoji = !isGroup ? stats.selectedUserStats?.topEmoji : null;
    const emojiPerText = totalEmojis / stats.textMessages;
    const topEmoji = userTopEmoji ?? topEmojis[0];

    let description: string;
    if (totalEmojis === 0) {
      description = 'Zero emojis detected in text messages—strictly words and punctuation.';
    } else if (userTopEmoji) {
      description = pickVariant(
        [
          `${userTopEmoji.emoji} was your signature emoji—used ${formatNumber(userTopEmoji.count)} times out of ${formatNumber(stats.selectedUserStats?.emojiCount ?? totalEmojis)} emojis you sent.`,
          `Whenever words needed backup, you reached for ${userTopEmoji.emoji} (${formatNumber(userTopEmoji.count)} times).`,
        ],
        seed + 5,
      );
    } else if (emojiPerText >= 0.5 && topEmoji) {
      description = pickVariant(
        [
          `Words weren't enough—emojis did the heavy lifting with ${formatNumber(totalEmojis)} used (${topEmoji.emoji} led at ${formatNumber(topEmoji.count)}x).`,
          `${formatNumber(totalEmojis)} emojis across ${formatNumber(uniqueEmojis)} unique picks, led by ${topEmoji.emoji} (${formatNumber(topEmoji.count)} times).`,
        ],
        seed + 5,
      );
    } else if (topEmoji) {
      description = pickVariant(
        [
          `${formatNumber(totalEmojis)} emojis appeared in total, with ${topEmoji.emoji} taking the top spot (${formatNumber(topEmoji.count)} times).`,
          `A measured touch of emoji: ${formatNumber(totalEmojis)} used across ${formatNumber(uniqueEmojis)} distinct icons, led by ${topEmoji.emoji}.`,
        ],
        seed + 5,
      );
    } else {
      description = `${formatNumber(totalEmojis)} emojis were used in total.`;
    }

    insights.push({
      id: 'insight-emojis',
      category: 'emojis',
      headline: emojiPerText >= 0.5 ? 'Emoji Expressive' : 'Emoji Snapshot',
      description,
      highlightValue: topEmoji ? `${topEmoji.emoji} × ${formatNumber(topEmoji.count)}` : '0 emojis',
    });
  } else {
    skippedCategories.push('emojis');
  }

  // 6. Questions
  if (stats.textMessages > 0 && stats.questionCount.messagesWithQuestions > 0) {
    const { messagesWithQuestions, percentageOfTextMessages } = stats.questionCount;
    const description =
      percentageOfTextMessages >= 20
        ? pickVariant(
            [
              `Curiosity ran high—${percentageOfTextMessages}% of text messages included a question (${formatNumber(messagesWithQuestions)} in total).`,
              `${formatNumber(messagesWithQuestions)} messages asked a question (${percentageOfTextMessages}% of all text messages).`,
            ],
            seed + 6,
          )
        : `Questions made up ${percentageOfTextMessages}% of text messages (${formatNumber(messagesWithQuestions)} messages).`;

    insights.push({
      id: 'insight-questions',
      category: 'questions',
      headline: percentageOfTextMessages >= 20 ? 'Full of Questions' : 'Question Tracker',
      description,
      highlightValue: `${percentageOfTextMessages}%`,
    });
  } else {
    skippedCategories.push('questions');
  }

  // 7. Participants (especially informative for groups)
  if (isGroup && stats.participantRankings.length >= 2) {
    const leader = stats.participantRankings[0];
    const runnerUp = stats.participantRankings[1];
    if (leader && runnerUp) {
      insights.push({
        id: 'insight-participants',
        category: 'participants',
        headline: 'Group Leaderboard',
        description: `${leader.sender} led the group with ${leader.percentage}% of all messages (${formatNumber(leader.messageCount)}), followed by ${runnerUp.sender} at ${runnerUp.percentage}%.`,
        highlightValue: `${leader.sender} (${leader.percentage}%)`,
      });
    }
  } else {
    skippedCategories.push('participants');
  }

  // 8. Late-Night Activity
  if (stats.lateNightActivity.count > 0) {
    const { count, percentage, windowLabel } = stats.lateNightActivity;
    const description =
      percentage >= 20
        ? pickVariant(
            [
              `Your conversations clearly don't follow office hours—${percentage}% of messages (${formatNumber(count)}) happened between ${windowLabel}.`,
              `After-hours energy: ${formatNumber(count)} messages (${percentage}%) were sent during ${windowLabel}.`,
            ],
            seed + 8,
          )
        : `${formatNumber(count)} messages (${percentage}%) were sent during late-night hours (${windowLabel}).`;

    insights.push({
      id: 'insight-late-night',
      category: 'lateNight',
      headline: percentage >= 20 ? 'Night-Owl Hours' : 'Late-Night Activity',
      description,
      highlightValue: `${percentage}% late-night`,
    });
  } else {
    skippedCategories.push('lateNight');
  }

  // 9. Estimated Response Times
  if (stats.estimatedResponseTimes && stats.estimatedResponseTimes.sampleCount >= 2) {
    const { overallMedianMinutes, overallAverageMinutes, sampleCount } =
      stats.estimatedResponseTimes;
    const medianLabel = formatDurationMinutes(overallMedianMinutes);
    const description =
      overallMedianMinutes <= 5
        ? `Quick back-and-forth: estimated median reply time within active sessions was ${medianLabel} (avg ${formatDurationMinutes(overallAverageMinutes)} across ${formatNumber(sampleCount)} replies).`
        : `Estimated median reply time within active sessions was ${medianLabel} (avg ${formatDurationMinutes(overallAverageMinutes)} across ${formatNumber(sampleCount)} replies).`;

    insights.push({
      id: 'insight-response-time',
      category: 'responseTime',
      headline: overallMedianMinutes <= 5 ? 'Rapid Replies' : 'Reply Pace (Estimated)',
      description,
      highlightValue: medianLabel,
    });
  } else {
    skippedCategories.push('responseTime');
  }

  // 10. Conversation Sessions
  if (stats.conversationSessions && stats.conversationSessions.totalSessions >= 2) {
    const { totalSessions, averageMessagesPerSession, longestSession } =
      stats.conversationSessions;
    const longestNote = longestSession
      ? ` The longest session ran for ${formatDurationMinutes(longestSession.durationMinutes)} (${formatNumber(longestSession.messageCount)} messages).`
      : '';

    insights.push({
      id: 'insight-sessions',
      category: 'sessions',
      headline: 'Conversation Sessions',
      description: `The chat unfolded across ${formatNumber(totalSessions)} distinct sessions, averaging ${averageMessagesPerSession} messages per session.${longestNote}`,
      highlightValue: `${formatNumber(totalSessions)} sessions`,
    });
  } else {
    skippedCategories.push('sessions');
  }

  // 11. Longest Inactivity Period
  if (
    stats.longestInactivityPeriod &&
    stats.longestInactivityPeriod.durationMinutes >= 60
  ) {
    const durationText = formatDurationMinutes(
      stats.longestInactivityPeriod.durationMinutes,
    );
    insights.push({
      id: 'insight-inactivity',
      category: 'inactivity',
      headline: 'Longest Quiet Stretch',
      description: `The longest pause between messages lasted ${durationText}.`,
      highlightValue: durationText,
    });
  } else {
    skippedCategories.push('inactivity');
  }

  return {
    conversationType,
    summaryHeadline,
    insights,
    skippedCategories,
  };
}
