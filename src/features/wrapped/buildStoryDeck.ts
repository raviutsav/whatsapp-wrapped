import type { GeneratedAward, GeneratedInsight, InsightsResult } from '@/insights';
import type { WrappedComputationResult } from '@/workers/chatProcessorClient';

export type StorySlideType =
  | 'year-in-messages'
  | 'busiest-day'
  | 'prime-time'
  | 'signature-emoji'
  | 'signature-word'
  | 'you-vs-everyone'
  | 'awards'
  | 'year-in-evolution'
  | 'summary'
  | 'group-intro'
  | 'group-mvp'
  | 'quietest-participant'
  | 'group-alive'
  | 'group-balance'
  | 'group-summary';

export interface StorySlide {
  id: StorySlideType;
  eyebrow: string;
  title: string;
  subtitle?: string;
  accentTone: 'green' | 'teal' | 'amber' | 'violet';
}

function findInsight(
  insights: InsightsResult,
  category: GeneratedInsight['category'],
): GeneratedInsight | undefined {
  return insights.insights.find((item) => item.category === category);
}

function formatDateDisplay(date: Date | null): string {
  if (!date) {
    return '';
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function buildGroupDeck(
  result: WrappedComputationResult,
  periodLabel: string,
): StorySlide[] {
  const { statistics, insights } = result;
  const slides: StorySlide[] = [];
  const rankings = statistics.participantRankings;
  const chatTitle = statistics.metadata.chatTitle || 'Your Group Chat';

  // 1. Meet your group
  slides.push({
    id: 'group-intro',
    eyebrow: `${periodLabel} · Meet Your Group`,
    title: chatTitle,
    subtitle: `${statistics.totalMessages.toLocaleString('en-US')} messages and ${statistics.totalWords.toLocaleString('en-US')} words shared across ${rankings.length} active ${
      rankings.length === 1 ? 'participant' : 'participants'
    }.`,
    accentTone: 'green',
  });

  // 2. The Group MVP
  const mvp = statistics.mostActiveParticipant ?? rankings[0];
  if (mvp) {
    slides.push({
      id: 'group-mvp',
      eyebrow: 'The Group MVP',
      title: mvp.sender,
      subtitle: `Led the conversation with ${mvp.messageCount.toLocaleString('en-US')} messages (${mvp.percentage}% of all group activity).`,
      accentTone: 'green',
    });
  }

  // 3. The Quietest Participant (only when >= 2 active senders; never implies silent reading)
  if (rankings.length >= 2 && statistics.leastActiveParticipant) {
    const quietest = statistics.leastActiveParticipant;
    slides.push({
      id: 'quietest-participant',
      eyebrow: 'The Quietest Participant',
      title: quietest.sender,
      subtitle: `Every group has a voice of few words—among active senders, ${quietest.sender} sent ${quietest.messageCount.toLocaleString('en-US')} ${
        quietest.messageCount === 1 ? 'message' : 'messages'
      } (${quietest.percentage}%).`,
      accentTone: 'teal',
    });
  }

  // 4. When the group comes alive
  if (statistics.mostActiveHour) {
    slides.push({
      id: 'group-alive',
      eyebrow: 'When the Group Comes Alive',
      title: statistics.mostActiveHour.label,
      subtitle: `${statistics.mostActiveHour.count.toLocaleString('en-US')} messages during peak hour${
        statistics.busiestDate
          ? `, peaking on ${statistics.busiestDate.dateKey}`
          : ''
      }.`,
      accentTone: 'amber',
    });
  }

  // 5. The group leaderboard
  if (rankings.length >= 2) {
    const topTwoText = statistics.groupBalance
      ? `The top two participants accounted for ${statistics.groupBalance.topTwoCombinedPercentage}% of all messages.`
      : insights.summaryHeadline;
    slides.push({
      id: 'group-balance',
      eyebrow: 'The Group Leaderboard',
      title: `${rankings.length} Active Voices`,
      subtitle: topTwoText,
      accentTone: 'violet',
    });
  }

  // 6. The group awards
  if (insights.awards.length > 0) {
    slides.push({
      id: 'awards',
      eyebrow: 'The Group Awards',
      title: `${insights.awards.length} ${
        insights.awards.length === 1 ? 'Award' : 'Awards'
      } Unlocked`,
      subtitle: 'Celebratory titles earned strictly from your group’s numbers.',
      accentTone: 'amber',
    });
  }

  // 7. The final group card
  slides.push({
    id: 'group-summary',
    eyebrow: `${periodLabel} · Group Wrapped`,
    title: chatTitle,
    subtitle: insights.summaryHeadline,
    accentTone: 'green',
  });

  return slides;
}

function getTimeOfDayPeriod(hour: number): string {
  if (hour >= 5 && hour < 12) {
    return 'Morning';
  }
  if (hour >= 12 && hour < 17) {
    return 'Afternoon';
  }
  if (hour >= 17 && hour < 22) {
    return 'Evening';
  }
  return 'Late Night';
}

function buildIndividualDeck(
  result: WrappedComputationResult,
  periodLabel: string,
): StorySlide[] {
  const { statistics, insights } = result;
  const slides: StorySlide[] = [];

  // 1. Your year in messages
  slides.push({
    id: 'year-in-messages',
    eyebrow: `${periodLabel} · Your Year in Messages`,
    title: statistics.totalMessages.toLocaleString('en-US'),
    subtitle: `${statistics.totalWords.toLocaleString('en-US')} total words exchanged across ${statistics.activeDays.toLocaleString('en-US')} active ${
      statistics.activeDays === 1 ? 'day' : 'days'
    }.`,
    accentTone: 'green',
  });

  // 2. Your busiest day
  if (statistics.busiestDate) {
    slides.push({
      id: 'busiest-day',
      eyebrow: 'Your Busiest Day',
      title: statistics.busiestDate.dateKey,
      subtitle: `${statistics.busiestDate.count.toLocaleString('en-US')} messages in a single day—the chat barely caught its breath.`,
      accentTone: 'amber',
    });
  }

  // 3. Your prime time
  if (statistics.mostActiveHour) {
    const periodName = getTimeOfDayPeriod(statistics.mostActiveHour.hour);
    slides.push({
      id: 'prime-time',
      eyebrow: `Your Prime Time · ${periodName}`,
      title: statistics.mostActiveHour.label,
      subtitle: `Your ${periodName.toLowerCase()} window led the clock with ${statistics.mostActiveHour.count.toLocaleString('en-US')} messages during ${statistics.mostActiveHour.label}.`,
      accentTone: 'teal',
    });
  }

  // 4. Your signature emoji
  if (statistics.emojiFrequency.totalEmojis > 0) {
    const emojiInsight = findInsight(insights, 'emojis');
    const sigEmoji =
      statistics.selectedUserStats?.topEmoji ?? statistics.emojiFrequency.topEmojis[0];
    if (sigEmoji) {
      slides.push({
        id: 'signature-emoji',
        eyebrow: 'Your Signature Emoji',
        title: sigEmoji.emoji,
        subtitle:
          emojiInsight?.description ??
          `Used ${sigEmoji.count.toLocaleString('en-US')} times.`,
        accentTone: 'amber',
      });
    }
  }

  // 5. Your signature word
  const sigWord = statistics.selectedUserStats?.topWord ?? statistics.topWords[0];
  if (sigWord) {
    slides.push({
      id: 'signature-word',
      eyebrow: 'Your Signature Word',
      title: `“${sigWord.word}”`,
      subtitle: `Your most-used meaningful word—appearing ${sigWord.count.toLocaleString('en-US')} ${
        sigWord.count === 1 ? 'time' : 'times'
      }.`,
      accentTone: 'violet',
    });
  }

  // 6. You vs. them
  if (statistics.sentVsReceived && statistics.participantRankings.length >= 2) {
    const volumeInsight = findInsight(insights, 'volume');
    slides.push({
      id: 'you-vs-everyone',
      eyebrow: 'You vs. Them',
      title: `${statistics.sentVsReceived.sentPercentage}% vs ${statistics.sentVsReceived.receivedPercentage}%`,
      subtitle: volumeInsight?.description ?? insights.summaryHeadline,
      accentTone: 'green',
    });
  }

  // 7. The awards
  if (insights.awards.length > 0) {
    slides.push({
      id: 'awards',
      eyebrow: 'The Awards',
      title: `${insights.awards.length} ${
        insights.awards.length === 1 ? 'Award' : 'Awards'
      } Unlocked`,
      subtitle: 'Recognitions earned strictly from your chat numbers.',
      accentTone: 'amber',
    });
  }

  // 8. Your year in evolution (requires >= 2 calendar days and data in both halves)
  if (
    statistics.periodComparison &&
    statistics.periodComparison.firstPeriodMessages > 0 &&
    statistics.periodComparison.lastPeriodMessages > 0
  ) {
    const delta = statistics.periodComparison.deltaMessages;
    const trendLabel =
      delta > 0
        ? `+${delta.toLocaleString('en-US')} more messages`
        : delta < 0
          ? `${Math.abs(delta).toLocaleString('en-US')} fewer messages`
          : 'Exact same pace';
    slides.push({
      id: 'year-in-evolution',
      eyebrow: 'Your Year in Evolution',
      title: trendLabel,
      subtitle: `Comparing ${statistics.periodComparison.firstPeriodStart}–${statistics.periodComparison.firstPeriodEnd} against ${statistics.periodComparison.lastPeriodStart}–${statistics.periodComparison.lastPeriodEnd}.`,
      accentTone: 'violet',
    });
  }

  // 9. Final shareable Wrapped card
  slides.push({
    id: 'summary',
    eyebrow: periodLabel,
    title: 'That’s a Wrap',
    subtitle: insights.summaryHeadline,
    accentTone: 'green',
  });

  return slides;
}

export function buildStoryDeck(result: WrappedComputationResult): StorySlide[] {
  const { statistics, insights } = result;

  if (statistics.totalMessages === 0) {
    return [
      {
        id: 'summary',
        eyebrow: 'No Messages',
        title: 'Nothing in this window',
        subtitle: insights.summaryHeadline,
        accentTone: 'green',
      },
    ];
  }

  const startLabel = formatDateDisplay(statistics.period.effectiveStartDate);
  const endLabel = formatDateDisplay(statistics.period.effectiveEndDate);
  const periodLabel =
    startLabel && endLabel ? `${startLabel} – ${endLabel}` : 'Selected Period';

  if (insights.conversationType === 'group') {
    return buildGroupDeck(result, periodLabel);
  }

  return buildIndividualDeck(result, periodLabel);
}

export function getFeaturedAwards(awards: readonly GeneratedAward[]): GeneratedAward[] {
  return awards.slice(0, 6);
}
