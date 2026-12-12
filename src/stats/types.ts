import type { DetectedPlatform, ParsedMessage } from '@/parser';

export type ChatMessage = ParsedMessage;

export interface ConversationMetadata {
  chatTitle?: string;
  isGroup?: boolean;
  platform?: DetectedPlatform;
}

export interface StatisticsOptions {
  /**
   * Gap in minutes that separates two distinct conversation sessions.
   * Also serves as the maximum gap included in response-time estimates.
   * Defaults to 120 (2 hours).
   */
  sessionGapMinutes?: number;
  /** Inclusive start hour (0..23) for late-night activity. Defaults to 23. */
  lateNightStartHour?: number;
  /** Inclusive end hour (0..23) for late-night activity. Defaults to 4. */
  lateNightEndHour?: number;
  /** Maximum number of top words returned. Defaults to 15. */
  topWordsLimit?: number;
  /** Maximum number of top 2-word phrases returned. Defaults to 10. */
  topPhrasesLimit?: number;
  /** Maximum number of top emojis returned. Defaults to 15. */
  topEmojisLimit?: number;
  /** Minimum phrase occurrences required to include in topPhrases. Defaults to 2. */
  minPhraseCount?: number;
  /** Optional custom stopword set; merges with default English stopwords if provided. */
  extraStopwords?: readonly string[];
}

export interface StatisticsInput {
  messages: readonly ChatMessage[];
  selectedUser: string | null;
  /** Inclusive reporting start date (normalized to local start of day 00:00:00.000). */
  startDate: Date | null;
  /** Inclusive reporting end date (normalized to local end of day 23:59:59.999). */
  endDate: Date | null;
  metadata?: ConversationMetadata;
  options?: StatisticsOptions;
}

export interface MetricResult<T = unknown> {
  id: string;
  value: T | null;
  methodology: string;
  sufficientData: boolean;
  limitations?: string;
}

export interface MonthlyComparisonStats {
  firstMonth: MonthlyActivityEntry;
  lastMonth: MonthlyActivityEntry;
  peakMonth: MonthlyActivityEntry;
  quietestMonth: MonthlyActivityEntry;
  deltaMessages: number;
  deltaPercentage: number | null;
}

export interface PeriodComparisonStats {
  firstPeriodStart: string;
  firstPeriodEnd: string;
  firstPeriodMessages: number;
  firstPeriodAvgWords: number;
  firstPeriodEmojis: number;
  lastPeriodStart: string;
  lastPeriodEnd: string;
  lastPeriodMessages: number;
  lastPeriodAvgWords: number;
  lastPeriodEmojis: number;
  deltaMessages: number;
  deltaPercentage: number | null;
}

export interface SentVsReceivedStats {
  selectedUser: string;
  sent: number;
  received: number;
  sentPercentage: number;
  receivedPercentage: number;
}

export interface MonthlyActivityEntry {
  monthKey: string; // YYYY-MM
  label: string;
  count: number;
  wordCount: number;
}

export interface HourlyActivityEntry {
  hour: number; // 0..23
  label: string;
  count: number;
  percentage: number;
}

export interface DailyHeatmapEntry {
  dateKey: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface WeekdayVsWeekendStats {
  weekdayCount: number;
  weekendCount: number;
  weekdayPercentage: number;
  weekendPercentage: number;
  weekdayActiveDays: number;
  weekendActiveDays: number;
  weekdayAveragePerActiveDay: number;
  weekendAveragePerActiveDay: number;
}

export interface ActiveDayStreak {
  days: number;
  startDate: string | null;
  endDate: string | null;
}

export interface WordFrequencyEntry {
  word: string;
  count: number;
}

export interface PhraseFrequencyEntry {
  phrase: string;
  count: number;
}

export interface EmojiFrequencyEntry {
  emoji: string;
  count: number;
}

export interface EmojiStats {
  totalEmojis: number;
  uniqueEmojis: number;
  topEmojis: EmojiFrequencyEntry[];
}

export interface LongestMessageStats {
  messageId: string;
  sender: string;
  timestamp: Date;
  wordCount: number;
  charCount: number;
  preview: string;
}

export interface QuestionStats {
  totalQuestionMarks: number;
  messagesWithQuestions: number;
  percentageOfTextMessages: number;
}

export interface ParticipantRankingEntry {
  rank: number;
  sender: string;
  messageCount: number;
  textMessageCount: number;
  wordCount: number;
  averageWordsPerMessage: number;
  emojiCount: number;
  emojisPer100Messages: number;
  linkCount: number;
  urlMessageCount: number;
  lateNightCount: number;
  lateNightPercentage: number;
  weekendCount: number;
  weekendPercentage: number;
  doubleTextBursts: number;
  maxConsecutiveMessages: number;
  mediaCount: number;
  deletedCount: number;
  questionCount: number;
  percentage: number;
}

export interface SelectedUserStats {
  sender: string;
  messageCount: number;
  textMessageCount: number;
  wordCount: number;
  averageWordsPerMessage: number;
  emojiCount: number;
  linkCount: number;
  topWord: WordFrequencyEntry | null;
  topEmoji: EmojiFrequencyEntry | null;
}

export interface LateNightParticipantEntry {
  sender: string;
  count: number;
  percentageOfLateNight: number;
}

export interface LateNightStats {
  windowLabel: string;
  count: number;
  percentage: number;
  byParticipant: LateNightParticipantEntry[];
}

export interface ParticipantResponseTimeStats {
  sender: string;
  averageMinutes: number;
  medianMinutes: number;
  sampleCount: number;
}

export interface EstimatedResponseTimeStats {
  isEstimate: true;
  sessionGapMinutes: number;
  overallAverageMinutes: number;
  overallMedianMinutes: number;
  sampleCount: number;
  byParticipant: ParticipantResponseTimeStats[];
}

export interface SessionSummary {
  start: Date;
  end: Date;
  durationMinutes: number;
  messageCount: number;
  initiator: string;
}

export interface SessionInitiatorEntry {
  sender: string;
  count: number;
  percentage: number;
}

export interface GroupConversationBalanceStats {
  activeParticipantCount: number;
  topTwoCombinedCount: number;
  topTwoCombinedPercentage: number;
  participants: ParticipantRankingEntry[];
}

export interface ConversationSessionStats {
  isApproximation?: boolean;
  totalSessions: number;
  sessionGapMinutes: number;
  averageMessagesPerSession: number;
  averageDurationMinutes: number;
  longestSession: SessionSummary | null;
  initiators: SessionInitiatorEntry[];
}

export interface InactivityPeriodStats {
  durationMinutes: number;
  durationDays: number;
  startTimestamp: Date;
  endTimestamp: Date;
}

export interface ReportingPeriodInfo {
  startDate: Date | null;
  endDate: Date | null;
  effectiveStartDate: Date | null;
  effectiveEndDate: Date | null;
  reportingCalendarDays: number | null;
  filteredOutByDateRange: number;
  excludedNullTimestampCount: number;
  excludedSystemMessageCount: number;
  unknownSenderCount: number;
}

export interface ChatStatistics {
  metadata: ConversationMetadata;
  period: ReportingPeriodInfo;

  // 1. Total messages (user messages in reporting period; excludes system messages)
  totalMessages: number;
  textMessages: number;
  mediaMessages: number;
  deletedMessages: number;

  // 2. Sent vs received & selected-user profile
  sentVsReceived: SentVsReceivedStats | null;
  selectedUserStats: SelectedUserStats | null;

  // 3. Total words (from text messages only; media/deleted contribute 0)
  totalWords: number;
  averageWordsPerTextMessage: number;
  medianWordsPerTextMessage: number;
  urlMessageCount: number;

  // 4 & 5. Active days & averages
  activeDays: number;
  averageMessagesPerActiveDay: number;
  averageMessagesPerCalendarDay: number | null;

  // 6, 7, 8. Peak activity
  mostActiveMonth: { monthKey: string; label: string; count: number } | null;
  busiestDate: { dateKey: string; count: number } | null;
  mostActiveHour: { hour: number; label: string; count: number } | null;

  // 9, 10, 11, 12, 13. Activity breakdowns & streak
  weekdayVsWeekend: WeekdayVsWeekendStats;
  monthlyActivity: MonthlyActivityEntry[];
  monthlyComparison: MonthlyComparisonStats | null;
  periodComparison: PeriodComparisonStats | null;
  hourlyActivity: HourlyActivityEntry[];
  dailyHeatmap: DailyHeatmapEntry[];
  longestStreak: ActiveDayStreak;

  // 14, 15, 16, 17. Content & linguistic stats
  topWords: WordFrequencyEntry[];
  topPhrases: PhraseFrequencyEntry[];
  emojiFrequency: EmojiStats;
  longestMessage: LongestMessageStats | null;
  questionCount: QuestionStats;

  // 18 & 19. Participant rankings, percentages & group balance
  participantRankings: ParticipantRankingEntry[];
  mostActiveParticipant: ParticipantRankingEntry | null;
  leastActiveParticipant: ParticipantRankingEntry | null;
  groupBalance: GroupConversationBalanceStats | null;

  // 20, 21, 22, 23. Behavioral & temporal stats
  lateNightActivity: LateNightStats;
  estimatedResponseTimes: EstimatedResponseTimeStats | null;
  conversationSessions: ConversationSessionStats | null;
  longestInactivityPeriod: InactivityPeriodStats | null;

  // Data-sufficiency & methodology catalog for every MVP statistic
  metrics: Record<string, MetricResult>;
}
