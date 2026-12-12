import type { StorySlide } from '@/features/wrapped/buildStoryDeck';
import type { WrappedComputationResult } from '@/workers/chatProcessorClient';

const PHONE_NUMBER_RE = /\+?\d[\d\s\-()]{6,}\d/g;

export interface ExportPrivacyOptions {
  includeParticipantNames: boolean;
}

export interface ExportMetricItem {
  label: string;
  value: string;
}

export interface ExportCardPayload {
  slideId: StorySlide['id'];
  eyebrow: string;
  headline: string;
  description: string;
  accentTone: StorySlide['accentTone'];
  metrics: ExportMetricItem[];
}

export interface ExportSummaryPayload {
  title: string;
  periodLabel: string;
  headline: string;
  highlights: ExportMetricItem[];
  topAwards: Array<{ title: string; winner: string; metricValue: string }>;
}

export function maskPhoneNumbers(text: string): string {
  return text.replace(PHONE_NUMBER_RE, 'Contact');
}

export function sanitizeParticipantName(
  name: string,
  index: number,
  options: ExportPrivacyOptions,
): string {
  if (!options.includeParticipantNames) {
    return `Participant ${index + 1}`;
  }
  const masked = maskPhoneNumbers(name).trim();
  return masked.length > 0 ? masked : `Participant ${index + 1}`;
}

function redactAllParticipantNames(
  text: string,
  participants: readonly string[],
  options: ExportPrivacyOptions,
): string {
  let output = maskPhoneNumbers(text);
  if (options.includeParticipantNames) {
    return output;
  }

  // Replace known participant names longest-first to avoid partial overlaps
  const sorted = [...participants].sort((a, b) => b.length - a.length);
  sorted.forEach((name, idx) => {
    if (!name.trim()) {
      return;
    }
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    output = output.replace(new RegExp(escaped, 'gi'), `Participant ${idx + 1}`);
  });
  return output;
}

function formatShortDate(date: Date | null): string {
  if (!date) {
    return '';
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildExportCardPayload(
  slide: StorySlide,
  result: WrappedComputationResult,
  options: ExportPrivacyOptions,
): ExportCardPayload {
  const { statistics } = result;
  const participantNames = statistics.participantRankings.map((p) => p.sender);

  const headline = redactAllParticipantNames(
    slide.title,
    participantNames,
    options,
  );
  const description = redactAllParticipantNames(
    slide.subtitle ?? '',
    participantNames,
    options,
  );

  const metrics: ExportMetricItem[] = [];

  if (slide.id === 'year-in-messages') {
    metrics.push(
      { label: 'Active Days', value: statistics.activeDays.toLocaleString('en-US') },
      { label: 'Longest Streak', value: `${statistics.longestStreak.days} days` },
      {
        label: 'Msgs / Active Day',
        value: String(statistics.averageMessagesPerActiveDay),
      },
    );
  } else if (slide.id === 'you-vs-everyone' && statistics.sentVsReceived) {
    const userLabel = options.includeParticipantNames
      ? maskPhoneNumbers(statistics.sentVsReceived.selectedUser)
      : 'Selected User';
    metrics.push(
      { label: userLabel, value: `${statistics.sentVsReceived.sentPercentage}%` },
      { label: 'Incoming', value: `${statistics.sentVsReceived.receivedPercentage}%` },
    );
  } else if (slide.id === 'year-in-evolution' && statistics.mostActiveMonth) {
    metrics.push(
      { label: 'Peak Month', value: statistics.mostActiveMonth.label },
      {
        label: 'Messages',
        value: statistics.mostActiveMonth.count.toLocaleString('en-US'),
      },
    );
  } else if (slide.id === 'busiest-day' && statistics.busiestDate) {
    metrics.push(
      { label: 'Busiest Date', value: statistics.busiestDate.dateKey },
      {
        label: 'Messages',
        value: statistics.busiestDate.count.toLocaleString('en-US'),
      },
    );
  } else if (
    (slide.id === 'prime-time' || slide.id === 'group-alive') &&
    statistics.mostActiveHour
  ) {
    metrics.push(
      { label: 'Prime Hour', value: statistics.mostActiveHour.label },
      { label: 'Late-Night Share', value: `${statistics.lateNightActivity.percentage}%` },
    );
  } else if (slide.id === 'signature-emoji') {
    for (const item of statistics.emojiFrequency.topEmojis.slice(0, 4)) {
      metrics.push({ label: item.emoji, value: `${item.count.toLocaleString('en-US')}×` });
    }
  } else if (
    slide.id === 'group-balance' ||
    slide.id === 'group-mvp' ||
    slide.id === 'quietest-participant' ||
    slide.id === 'group-summary'
  ) {
    statistics.participantRankings.slice(0, 5).forEach((p, idx) => {
      metrics.push({
        label: sanitizeParticipantName(p.sender, idx, options),
        value: `${p.percentage}%`,
      });
    });
  } else if (slide.id === 'group-intro') {
    metrics.push(
      { label: 'Total Messages', value: statistics.totalMessages.toLocaleString('en-US') },
      { label: 'Active Members', value: String(statistics.participantRankings.length) },
      { label: 'Total Words', value: statistics.totalWords.toLocaleString('en-US') },
    );
  } else if (slide.id === 'awards') {
    result.insights.awards.slice(0, 4).forEach((award, idx) => {
      const winnerIdx = statistics.participantRankings.findIndex(
        (p) => p.sender === award.winner,
      );
      metrics.push({
        label: award.title,
        value: sanitizeParticipantName(
          award.winner,
          winnerIdx >= 0 ? winnerIdx : idx,
          options,
        ),
      });
    });
  }

  return {
    slideId: slide.id,
    eyebrow: slide.eyebrow,
    headline,
    description,
    accentTone: slide.accentTone,
    metrics,
  };
}

export function buildExportSummaryPayload(
  result: WrappedComputationResult,
  options: ExportPrivacyOptions,
): ExportSummaryPayload {
  const { statistics, insights } = result;
  const participantNames = statistics.participantRankings.map((p) => p.sender);

  const start = formatShortDate(statistics.period.effectiveStartDate);
  const end = formatShortDate(statistics.period.effectiveEndDate);
  const periodLabel = start && end ? `${start} – ${end}` : 'Selected Period';

  const rawTitle = statistics.metadata.chatTitle || 'WhatsApp Wrapped';
  const title = options.includeParticipantNames
    ? maskPhoneNumbers(rawTitle)
    : 'WhatsApp Wrapped';

  const isGroup = insights.conversationType === 'group';
  const highlights: ExportMetricItem[] = [
    {
      label: 'Total Messages',
      value: statistics.totalMessages.toLocaleString('en-US'),
    },
    isGroup && statistics.mostActiveParticipant
      ? {
          label: 'Group MVP',
          value: sanitizeParticipantName(
            statistics.mostActiveParticipant.sender,
            0,
            options,
          ),
        }
      : statistics.sentVsReceived
        ? {
            label: 'Sent / Received',
            value: `${statistics.sentVsReceived.sentPercentage}% / ${statistics.sentVsReceived.receivedPercentage}%`,
          }
        : {
            label: 'Total Words',
            value: statistics.totalWords.toLocaleString('en-US'),
          },
    {
      label: 'Active Days',
      value: statistics.activeDays.toLocaleString('en-US'),
    },
    statistics.busiestDate
      ? {
          label: 'Busiest Day',
          value: statistics.busiestDate.dateKey,
        }
      : {
          label: 'Longest Streak',
          value: `${statistics.longestStreak.days} days`,
        },
  ];

  if (statistics.mostActiveHour) {
    highlights.push({
      label: 'Peak Hour',
      value: statistics.mostActiveHour.label,
    });
  }

  const topEmoji = statistics.emojiFrequency.topEmojis[0];
  if (topEmoji) {
    highlights.push({
      label: 'Top Emoji',
      value: `${topEmoji.emoji} (${topEmoji.count.toLocaleString('en-US')})`,
    });
  } else {
    highlights.push({
      label: 'Total Words',
      value: statistics.totalWords.toLocaleString('en-US'),
    });
  }

  const topAwards = insights.awards.slice(0, 4).map((award, idx) => {
    const winnerIdx = statistics.participantRankings.findIndex(
      (p) => p.sender === award.winner,
    );
    return {
      title: award.title,
      winner: sanitizeParticipantName(
        award.winner,
        winnerIdx >= 0 ? winnerIdx : idx,
        options,
      ),
      metricValue: award.metricValue,
    };
  });

  return {
    title,
    periodLabel,
    headline: redactAllParticipantNames(
      insights.summaryHeadline,
      participantNames,
      options,
    ),
    highlights,
    topAwards,
  };
}
