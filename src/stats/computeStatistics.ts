import { analyzeSessionsAndResponseTimes } from './sessionAnalysis';
import {
  countLinks,
  countQuestionMarks,
  countWords,
  createStopwordSet,
  extractBigrams,
  extractEmojis,
  extractMeaningfulWords,
} from './textAnalysis';
import {
  computeDailyHeatmap,
  computeLongestStreak,
  countInclusiveCalendarDays,
  formatDateKey,
  formatHourLabel,
  formatMonthKey,
  formatMonthLabel,
  isLateNightHour,
  pad2,
  toEndOfLocalDay,
  toStartOfLocalDay,
} from './timeAnalysis';
import type {
  ChatMessage,
  ChatStatistics,
  HourlyActivityEntry,
  LongestMessageStats,
  MetricResult,
  MonthlyActivityEntry,
  MonthlyComparisonStats,
  ParticipantRankingEntry,
  PeriodComparisonStats,
  SentVsReceivedStats,
  StatisticsInput,
} from './types';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeNumericMedian(values: readonly number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? 0;
  }
  return round2(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2);
}

interface NormalizedUserMessage {
  message: ChatMessage;
  timestamp: Date;
  sender: string;
}

interface ParticipantAccumulator {
  messageCount: number;
  textMessageCount: number;
  wordCount: number;
  emojiCount: number;
  linkCount: number;
  urlMessageCount: number;
  lateNightCount: number;
  weekendCount: number;
  doubleTextBursts: number;
  maxConsecutiveMessages: number;
  mediaCount: number;
  deletedCount: number;
  questionCount: number;
}

export function computeStatistics(input: StatisticsInput): ChatStatistics {
  const {
    messages,
    selectedUser,
    startDate,
    endDate,
    metadata = {},
    options = {},
  } = input;

  const sessionGapMinutes =
    options.sessionGapMinutes ?? (metadata.isGroup ? 60 : 120);
  const lateNightStartHour = options.lateNightStartHour ?? 0;
  const lateNightEndHour = options.lateNightEndHour ?? 4;
  const topWordsLimit = options.topWordsLimit ?? 15;
  const topPhrasesLimit = options.topPhrasesLimit ?? 10;
  const topEmojisLimit = options.topEmojisLimit ?? 15;
  const minPhraseCount = options.minPhraseCount ?? 2;
  const stopwords = createStopwordSet(options.extraStopwords);

  const normStart = startDate ? toStartOfLocalDay(startDate) : null;
  const normEnd = endDate ? toEndOfLocalDay(endDate) : null;

  let excludedNullTimestampCount = 0;
  let filteredOutByDateRange = 0;
  let excludedSystemMessageCount = 0;
  let unknownSenderCount = 0;

  const filteredMessages: NormalizedUserMessage[] = [];

  for (const msg of messages) {
    if (msg.timestamp === null || Number.isNaN(msg.timestamp.getTime())) {
      excludedNullTimestampCount += 1;
      continue;
    }

    if (normStart && msg.timestamp < normStart) {
      filteredOutByDateRange += 1;
      continue;
    }
    if (normEnd && msg.timestamp > normEnd) {
      filteredOutByDateRange += 1;
      continue;
    }

    if (msg.kind === 'system') {
      excludedSystemMessageCount += 1;
      continue;
    }

    const trimmedSender = msg.sender?.trim() ?? '';
    const sender = trimmedSender.length > 0 ? trimmedSender : 'Unknown';
    if (sender === 'Unknown') {
      unknownSenderCount += 1;
    }

    filteredMessages.push({
      message: msg,
      timestamp: msg.timestamp,
      sender,
    });
  }

  // Sort chronologically for deterministic session/response/streak analysis
  filteredMessages.sort(
    (a, b) =>
      a.timestamp.getTime() - b.timestamp.getTime() ||
      a.message.index - b.message.index,
  );

  const effectiveStartDate =
    normStart ?? filteredMessages[0]?.timestamp ?? null;
  const effectiveEndDate =
    normEnd ?? filteredMessages[filteredMessages.length - 1]?.timestamp ?? null;

  const reportingCalendarDays =
    effectiveStartDate && effectiveEndDate
      ? countInclusiveCalendarDays(effectiveStartDate, effectiveEndDate)
      : null;

  const totalMessages = filteredMessages.length;
  let textMessages = 0;
  let mediaMessages = 0;
  let deletedMessages = 0;
  let totalWords = 0;
  let urlMessageCount = 0;
  const textWordLengths: number[] = [];

  let sentCount = 0;
  let receivedCount = 0;

  let weekdayCount = 0;
  let weekendCount = 0;
  const weekdayDateSet = new Set<string>();
  const weekendDateSet = new Set<string>();

  const dateCounts = new Map<string, number>();
  const monthStats = new Map<string, { count: number; wordCount: number }>();
  const hourCounts = new Array<number>(24).fill(0);

  const wordCounts = new Map<string, number>();
  const phraseCounts = new Map<string, number>();
  const emojiCounts = new Map<string, number>();
  const selectedUserWordCounts = new Map<string, number>();
  const selectedUserEmojiCounts = new Map<string, number>();
  let totalEmojis = 0;

  let longestMessage: LongestMessageStats | null = null;
  let totalQuestionMarks = 0;
  let messagesWithQuestions = 0;

  const participantMap = new Map<string, ParticipantAccumulator>();

  let lateNightCount = 0;
  const lateNightByParticipant = new Map<string, number>();

  const normalizedSelectedUser = selectedUser?.trim() || null;

  // Consecutive-message burst tracking for Double Texter
  let activeBurstSender: string | null = null;
  let activeBurstLength = 0;

  const flushBurst = () => {
    if (activeBurstSender && activeBurstLength >= 2) {
      const burstAcc = participantMap.get(activeBurstSender);
      if (burstAcc) {
        burstAcc.doubleTextBursts += 1;
        if (activeBurstLength > burstAcc.maxConsecutiveMessages) {
          burstAcc.maxConsecutiveMessages = activeBurstLength;
        }
      }
    }
  };

  for (const item of filteredMessages) {
    const { message, timestamp, sender } = item;

    // Sent vs Received
    if (normalizedSelectedUser !== null) {
      if (sender === normalizedSelectedUser) {
        sentCount += 1;
      } else {
        receivedCount += 1;
      }
    }

    // Participant accumulator
    let pAcc = participantMap.get(sender);
    if (!pAcc) {
      pAcc = {
        messageCount: 0,
        textMessageCount: 0,
        wordCount: 0,
        emojiCount: 0,
        linkCount: 0,
        urlMessageCount: 0,
        lateNightCount: 0,
        weekendCount: 0,
        doubleTextBursts: 0,
        maxConsecutiveMessages: 0,
        mediaCount: 0,
        deletedCount: 0,
        questionCount: 0,
      };
      participantMap.set(sender, pAcc);
    }
    pAcc.messageCount += 1;

    if (activeBurstSender === sender) {
      activeBurstLength += 1;
    } else {
      flushBurst();
      activeBurstSender = sender;
      activeBurstLength = 1;
    }

    // Date, Month, Hour, Weekday/Weekend
    const dateKey = formatDateKey(timestamp);
    const monthKey = formatMonthKey(timestamp);
    const hour = timestamp.getHours();
    const dayOfWeek = timestamp.getDay(); // 0 = Sun, 6 = Sat

    dateCounts.set(dateKey, (dateCounts.get(dateKey) ?? 0) + 1);
    hourCounts[hour] = (hourCounts[hour] ?? 0) + 1;

    const mEntry = monthStats.get(monthKey) ?? { count: 0, wordCount: 0 };
    mEntry.count += 1;
    monthStats.set(monthKey, mEntry);

    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendCount += 1;
      weekendDateSet.add(dateKey);
      pAcc.weekendCount += 1;
    } else {
      weekdayCount += 1;
      weekdayDateSet.add(dateKey);
    }

    if (isLateNightHour(hour, lateNightStartHour, lateNightEndHour)) {
      lateNightCount += 1;
      pAcc.lateNightCount += 1;
      lateNightByParticipant.set(
        sender,
        (lateNightByParticipant.get(sender) ?? 0) + 1,
      );
    }

    // Content-type specific stats
    if (message.contentType === 'media') {
      mediaMessages += 1;
      pAcc.mediaCount += 1;
      continue;
    }

    if (message.contentType === 'deleted') {
      deletedMessages += 1;
      pAcc.deletedCount += 1;
      continue;
    }

    // Text message analysis
    textMessages += 1;
    pAcc.textMessageCount += 1;
    const wordsInMsg = countWords(message.body);
    textWordLengths.push(wordsInMsg);
    totalWords += wordsInMsg;
    pAcc.wordCount += wordsInMsg;
    mEntry.wordCount += wordsInMsg;

    const linksInMsg = countLinks(message.body);
    if (linksInMsg > 0) {
      urlMessageCount += 1;
      pAcc.linkCount += linksInMsg;
      pAcc.urlMessageCount += 1;
    }

    // Longest message (by word count, tie-break by char count, then earliest)
    const charCount = message.body.length;
    if (
      !longestMessage ||
      wordsInMsg > longestMessage.wordCount ||
      (wordsInMsg === longestMessage.wordCount &&
        charCount > longestMessage.charCount)
    ) {
      longestMessage = {
        messageId: message.id,
        sender,
        timestamp,
        wordCount: wordsInMsg,
        charCount,
        preview:
          charCount > 160 ? `${message.body.slice(0, 157)}...` : message.body,
      };
    }

    // Questions
    const qMarks = countQuestionMarks(message.body);
    if (qMarks > 0) {
      totalQuestionMarks += qMarks;
      messagesWithQuestions += 1;
      pAcc.questionCount += qMarks;
    }

    // Top words
    const isSelectedSender =
      normalizedSelectedUser !== null && sender === normalizedSelectedUser;

    for (const word of extractMeaningfulWords(message.body, stopwords)) {
      wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1);
      if (isSelectedSender) {
        selectedUserWordCounts.set(
          word,
          (selectedUserWordCounts.get(word) ?? 0) + 1,
        );
      }
    }

    // Top phrases (2-word bigrams)
    for (const phrase of extractBigrams(message.body, stopwords)) {
      phraseCounts.set(phrase, (phraseCounts.get(phrase) ?? 0) + 1);
    }

    // Emoji frequency (grapheme-segmented)
    for (const emoji of extractEmojis(message.body)) {
      totalEmojis += 1;
      pAcc.emojiCount += 1;
      emojiCounts.set(emoji, (emojiCounts.get(emoji) ?? 0) + 1);
      if (isSelectedSender) {
        selectedUserEmojiCounts.set(
          emoji,
          (selectedUserEmojiCounts.get(emoji) ?? 0) + 1,
        );
      }
    }
  }

  flushBurst();

  // Sent vs Received summary
  const sentVsReceived: SentVsReceivedStats | null =
    normalizedSelectedUser !== null
      ? {
          selectedUser: normalizedSelectedUser,
          sent: sentCount,
          received: receivedCount,
          sentPercentage:
            totalMessages > 0 ? round2((sentCount / totalMessages) * 100) : 0,
          receivedPercentage:
            totalMessages > 0 ? round2((receivedCount / totalMessages) * 100) : 0,
        }
      : null;

  // Active days & averages
  const sortedDateKeys = Array.from(dateCounts.keys()).sort();
  const activeDays = sortedDateKeys.length;
  const averageMessagesPerActiveDay =
    activeDays > 0 ? round2(totalMessages / activeDays) : 0;
  const averageMessagesPerCalendarDay =
    reportingCalendarDays !== null && reportingCalendarDays > 0
      ? round2(totalMessages / reportingCalendarDays)
      : null;

  // Monthly activity & most active month
  const monthlyActivity: MonthlyActivityEntry[] = Array.from(monthStats.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, stats]) => ({
      monthKey,
      label: formatMonthLabel(monthKey),
      count: stats.count,
      wordCount: stats.wordCount,
    }));

  let mostActiveMonth: { monthKey: string; label: string; count: number } | null =
    null;
  let quietestMonthEntry: MonthlyActivityEntry | null = null;
  let peakMonthEntry: MonthlyActivityEntry | null = null;
  for (const m of monthlyActivity) {
    if (!mostActiveMonth || m.count > mostActiveMonth.count) {
      mostActiveMonth = { monthKey: m.monthKey, label: m.label, count: m.count };
    }
    if (!peakMonthEntry || m.count > peakMonthEntry.count) {
      peakMonthEntry = m;
    }
    if (!quietestMonthEntry || m.count < quietestMonthEntry.count) {
      quietestMonthEntry = m;
    }
  }

  let monthlyComparison: MonthlyComparisonStats | null = null;
  if (monthlyActivity.length >= 2 && peakMonthEntry && quietestMonthEntry) {
    const firstMonth = monthlyActivity[0]!;
    const lastMonth = monthlyActivity[monthlyActivity.length - 1]!;
    const deltaMessages = lastMonth.count - firstMonth.count;
    monthlyComparison = {
      firstMonth,
      lastMonth,
      peakMonth: peakMonthEntry,
      quietestMonth: quietestMonthEntry,
      deltaMessages,
      deltaPercentage:
        firstMonth.count > 0
          ? round2((deltaMessages / firstMonth.count) * 100)
          : null,
    };
  }

  let periodComparison: PeriodComparisonStats | null = null;
  if (
    effectiveStartDate &&
    effectiveEndDate &&
    reportingCalendarDays !== null &&
    reportingCalendarDays >= 2 &&
    totalMessages > 0
  ) {
    const startDay = toStartOfLocalDay(effectiveStartDate).getTime();
    const endDay = toEndOfLocalDay(effectiveEndDate).getTime();
    const midpointMs = Math.floor((startDay + endDay) / 2);
    const midpointDate = new Date(midpointMs);
    const nextDayAfterMid = new Date(
      midpointDate.getFullYear(),
      midpointDate.getMonth(),
      midpointDate.getDate() + 1,
    );

    let firstPeriodMessages = 0;
    let firstPeriodTextMessages = 0;
    let firstPeriodWords = 0;
    let firstPeriodEmojis = 0;
    let lastPeriodMessages = 0;
    let lastPeriodTextMessages = 0;
    let lastPeriodWords = 0;
    let lastPeriodEmojis = 0;

    for (const item of filteredMessages) {
      const isFirst = item.timestamp.getTime() <= midpointMs;
      const msgWords =
        item.message.contentType === 'text' ? countWords(item.message.body) : 0;
      const msgEmojis =
        item.message.contentType === 'text'
          ? extractEmojis(item.message.body).length
          : 0;
      const isText = item.message.contentType === 'text';

      if (isFirst) {
        firstPeriodMessages += 1;
        if (isText) {
          firstPeriodTextMessages += 1;
        }
        firstPeriodWords += msgWords;
        firstPeriodEmojis += msgEmojis;
      } else {
        lastPeriodMessages += 1;
        if (isText) {
          lastPeriodTextMessages += 1;
        }
        lastPeriodWords += msgWords;
        lastPeriodEmojis += msgEmojis;
      }
    }

    const deltaMessages = lastPeriodMessages - firstPeriodMessages;
    periodComparison = {
      firstPeriodStart: formatDateKey(effectiveStartDate),
      firstPeriodEnd: formatDateKey(midpointDate),
      firstPeriodMessages,
      firstPeriodAvgWords:
        firstPeriodTextMessages > 0
          ? round2(firstPeriodWords / firstPeriodTextMessages)
          : 0,
      firstPeriodEmojis,
      lastPeriodStart: formatDateKey(nextDayAfterMid),
      lastPeriodEnd: formatDateKey(effectiveEndDate),
      lastPeriodMessages,
      lastPeriodAvgWords:
        lastPeriodTextMessages > 0
          ? round2(lastPeriodWords / lastPeriodTextMessages)
          : 0,
      lastPeriodEmojis,
      deltaMessages,
      deltaPercentage:
        firstPeriodMessages > 0
          ? round2((deltaMessages / firstPeriodMessages) * 100)
          : null,
    };
  }

  // Busiest date
  let busiestDate: { dateKey: string; count: number } | null = null;
  for (const dateKey of sortedDateKeys) {
    const count = dateCounts.get(dateKey) ?? 0;
    if (!busiestDate || count > busiestDate.count) {
      busiestDate = { dateKey, count };
    }
  }

  // Hourly activity & most active hour
  const hourlyActivity: HourlyActivityEntry[] = hourCounts.map((count, hour) => ({
    hour,
    label: formatHourLabel(hour),
    count,
    percentage: totalMessages > 0 ? round2((count / totalMessages) * 100) : 0,
  }));

  let mostActiveHour: { hour: number; label: string; count: number } | null = null;
  if (totalMessages > 0) {
    for (const h of hourlyActivity) {
      if (!mostActiveHour || h.count > mostActiveHour.count) {
        mostActiveHour = { hour: h.hour, label: h.label, count: h.count };
      }
    }
  }

  // Daily heatmap & longest streak
  const dailyHeatmap = computeDailyHeatmap(dateCounts);
  const longestStreak = computeLongestStreak(sortedDateKeys);

  // Top words, phrases, emojis (deterministic: count desc, value asc)
  const topWords = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, topWordsLimit)
    .map(([word, count]) => ({ word, count }));

  const topPhrases = Array.from(phraseCounts.entries())
    .filter(([, count]) => count >= minPhraseCount)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, topPhrasesLimit)
    .map(([phrase, count]) => ({ phrase, count }));

  const topEmojis = Array.from(emojiCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, topEmojisLimit)
    .map(([emoji, count]) => ({ emoji, count }));

  // Participant rankings
  const participantRankings: ParticipantRankingEntry[] = Array.from(
    participantMap.entries(),
  )
    .sort(
      (a, b) =>
        b[1].messageCount - a[1].messageCount || a[0].localeCompare(b[0]),
    )
    .map(([sender, acc], idx) => ({
      rank: idx + 1,
      sender,
      messageCount: acc.messageCount,
      textMessageCount: acc.textMessageCount,
      wordCount: acc.wordCount,
      averageWordsPerMessage:
        acc.textMessageCount > 0 ? round2(acc.wordCount / acc.textMessageCount) : 0,
      emojiCount: acc.emojiCount,
      emojisPer100Messages:
        acc.messageCount > 0 ? round2((acc.emojiCount / acc.messageCount) * 100) : 0,
      linkCount: acc.linkCount,
      urlMessageCount: acc.urlMessageCount,
      lateNightCount: acc.lateNightCount,
      lateNightPercentage:
        acc.messageCount > 0 ? round2((acc.lateNightCount / acc.messageCount) * 100) : 0,
      weekendCount: acc.weekendCount,
      weekendPercentage:
        acc.messageCount > 0 ? round2((acc.weekendCount / acc.messageCount) * 100) : 0,
      doubleTextBursts: acc.doubleTextBursts,
      maxConsecutiveMessages: acc.maxConsecutiveMessages,
      mediaCount: acc.mediaCount,
      deletedCount: acc.deletedCount,
      questionCount: acc.questionCount,
      percentage:
        totalMessages > 0 ? round2((acc.messageCount / totalMessages) * 100) : 0,
    }));

  // Selected-user profile
  let selectedUserStats: ChatStatistics['selectedUserStats'] = null;
  if (normalizedSelectedUser !== null) {
    const userAcc = participantMap.get(normalizedSelectedUser);
    const topUserWordEntry = Array.from(selectedUserWordCounts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0];
    const topUserEmojiEntry = Array.from(selectedUserEmojiCounts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0];

    selectedUserStats = {
      sender: normalizedSelectedUser,
      messageCount: userAcc?.messageCount ?? 0,
      textMessageCount: userAcc?.textMessageCount ?? 0,
      wordCount: userAcc?.wordCount ?? 0,
      averageWordsPerMessage:
        userAcc && userAcc.textMessageCount > 0
          ? round2(userAcc.wordCount / userAcc.textMessageCount)
          : 0,
      emojiCount: userAcc?.emojiCount ?? 0,
      linkCount: userAcc?.linkCount ?? 0,
      topWord: topUserWordEntry
        ? { word: topUserWordEntry[0], count: topUserWordEntry[1] }
        : null,
      topEmoji: topUserEmojiEntry
        ? { emoji: topUserEmojiEntry[0], count: topUserEmojiEntry[1] }
        : null,
    };
  }

  const mostActiveParticipant = participantRankings[0] ?? null;
  const leastActiveParticipant =
    participantRankings.length >= 2
      ? (participantRankings[participantRankings.length - 1] ?? null)
      : null;

  let groupBalance: ChatStatistics['groupBalance'] = null;
  if (participantRankings.length >= 2) {
    const first = participantRankings[0]!;
    const second = participantRankings[1]!;
    const topTwoCombinedCount = first.messageCount + second.messageCount;
    groupBalance = {
      activeParticipantCount: participantRankings.length,
      topTwoCombinedCount,
      topTwoCombinedPercentage:
        totalMessages > 0 ? round2((topTwoCombinedCount / totalMessages) * 100) : 0,
      participants: participantRankings,
    };
  }

  // Late-night activity
  const lateNightWindowLabel =
    lateNightStartHour === 0 && lateNightEndHour === 4
      ? '00:00–05:00'
      : `${pad2(lateNightStartHour)}:00–${pad2(lateNightEndHour)}:59`;
  const lateNightParticipants = Array.from(lateNightByParticipant.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sender, count]) => ({
      sender,
      count,
      percentageOfLateNight:
        lateNightCount > 0 ? round2((count / lateNightCount) * 100) : 0,
    }));

  // Sessions, response times & inactivity
  const sessionAnalysis = analyzeSessionsAndResponseTimes(
    filteredMessages.map((item) => ({
      sender: item.sender,
      timestamp: item.timestamp,
    })),
    sessionGapMinutes,
  );

  const medianWordsPerTextMessage = computeNumericMedian(textWordLengths);
  const averageWordsPerTextMessage =
    textMessages > 0 ? round2(totalWords / textMessages) : 0;

  const metrics: Record<string, MetricResult> = {
    totalMessages: {
      id: 'totalMessages',
      value: totalMessages,
      methodology: 'Count of non-system user messages within the inclusive reporting period.',
      sufficientData: totalMessages > 0,
      limitations: 'Excludes WhatsApp system notifications and messages with unparseable timestamps.',
    },
    averageMessageLength: {
      id: 'averageMessageLength',
      value: textMessages > 0 ? averageWordsPerTextMessage : null,
      methodology: 'Total words divided by text-only messages (excluding media and deleted placeholders).',
      sufficientData: textMessages > 0,
      limitations: 'Media captions are omitted in standard media-free exports.',
    },
    medianMessageLength: {
      id: 'medianMessageLength',
      value: textMessages > 0 ? medianWordsPerTextMessage : null,
      methodology: 'Median word count across text-only messages.',
      sufficientData: textMessages > 0,
    },
    busiestDay: {
      id: 'busiestDay',
      value: busiestDate,
      methodology: 'Calendar date with the highest user message count (earliest date wins ties).',
      sufficientData: busiestDate !== null,
    },
    busiestHour: {
      id: 'busiestHour',
      value: mostActiveHour,
      methodology: 'Local 1-hour bucket (00:00–23:59) with the highest user message count.',
      sufficientData: mostActiveHour !== null,
      limitations: 'Uses the local timezone of the browser evaluating the export.',
    },
    emojiFrequency: {
      id: 'emojiFrequency',
      value: totalEmojis > 0 ? { totalEmojis, uniqueEmojis: emojiCounts.size, topEmojis } : null,
      methodology: 'Grapheme-segmented Extended_Pictographic count across text messages.',
      sufficientData: totalEmojis > 0,
    },
    wordFrequency: {
      id: 'wordFrequency',
      value: topWords.length > 0 ? topWords : null,
      methodology: 'Lowercased non-stopword tokens (length >= 2) across text messages.',
      sufficientData: topWords.length > 0,
    },
    urlMessages: {
      id: 'urlMessages',
      value: urlMessageCount,
      methodology: 'Count of text messages containing one or more http(s):// or www. URLs.',
      sufficientData: textMessages > 0,
      limitations: 'Bare domains without a scheme or www prefix are not counted.',
    },
    monthlyComparison: {
      id: 'monthlyComparison',
      value: monthlyComparison,
      methodology: 'Compares first active month vs. last active month and peak vs. quietest month.',
      sufficientData: monthlyComparison !== null,
      limitations: 'Requires at least 2 distinct active months in the reporting period.',
    },
    periodComparison: {
      id: 'periodComparison',
      value: periodComparison,
      methodology: 'Splits the reporting date span at its midpoint and compares first-half vs. second-half volume.',
      sufficientData: periodComparison !== null,
      limitations: 'Requires at least 2 calendar days in the reporting period.',
    },
    lateNightActivity: {
      id: 'lateNightActivity',
      value: totalMessages > 0 ? { count: lateNightCount, percentage: round2((lateNightCount / totalMessages) * 100) } : null,
      methodology: `Percentage of user messages sent during ${lateNightWindowLabel}.`,
      sufficientData: totalMessages > 0,
    },
    quietestParticipant: {
      id: 'quietestParticipant',
      value: leastActiveParticipant,
      methodology: 'Participant with the fewest messages among senders who sent at least 1 message.',
      sufficientData: participantRankings.length >= 2,
      limitations: 'Silent readers who never sent a message cannot be detected from WhatsApp TXT exports.',
    },
  };

  return {
    metadata,
    period: {
      startDate: normStart,
      endDate: normEnd,
      effectiveStartDate,
      effectiveEndDate,
      reportingCalendarDays,
      filteredOutByDateRange,
      excludedNullTimestampCount,
      excludedSystemMessageCount,
      unknownSenderCount,
    },
    totalMessages,
    textMessages,
    mediaMessages,
    deletedMessages,
    sentVsReceived,
    selectedUserStats,
    totalWords,
    averageWordsPerTextMessage,
    medianWordsPerTextMessage,
    urlMessageCount,
    activeDays,
    averageMessagesPerActiveDay,
    averageMessagesPerCalendarDay,
    mostActiveMonth,
    busiestDate,
    mostActiveHour,
    weekdayVsWeekend: {
      weekdayCount,
      weekendCount,
      weekdayPercentage:
        totalMessages > 0 ? round2((weekdayCount / totalMessages) * 100) : 0,
      weekendPercentage:
        totalMessages > 0 ? round2((weekendCount / totalMessages) * 100) : 0,
      weekdayActiveDays: weekdayDateSet.size,
      weekendActiveDays: weekendDateSet.size,
      weekdayAveragePerActiveDay:
        weekdayDateSet.size > 0
          ? round2(weekdayCount / weekdayDateSet.size)
          : 0,
      weekendAveragePerActiveDay:
        weekendDateSet.size > 0
          ? round2(weekendCount / weekendDateSet.size)
          : 0,
    },
    monthlyActivity,
    monthlyComparison,
    periodComparison,
    hourlyActivity,
    dailyHeatmap,
    longestStreak,
    topWords,
    topPhrases,
    emojiFrequency: {
      totalEmojis,
      uniqueEmojis: emojiCounts.size,
      topEmojis,
    },
    longestMessage,
    questionCount: {
      totalQuestionMarks,
      messagesWithQuestions,
      percentageOfTextMessages:
        textMessages > 0 ? round2((messagesWithQuestions / textMessages) * 100) : 0,
    },
    participantRankings,
    mostActiveParticipant,
    leastActiveParticipant,
    groupBalance,
    lateNightActivity: {
      windowLabel: lateNightWindowLabel,
      count: lateNightCount,
      percentage:
        totalMessages > 0 ? round2((lateNightCount / totalMessages) * 100) : 0,
      byParticipant: lateNightParticipants,
    },
    estimatedResponseTimes: sessionAnalysis.estimatedResponseTimes,
    conversationSessions: sessionAnalysis.conversationSessions,
    longestInactivityPeriod: sessionAnalysis.longestInactivityPeriod,
    metrics,
  };
}
