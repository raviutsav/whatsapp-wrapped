export type InsightCategory =
  | 'volume'
  | 'timing'
  | 'streak'
  | 'words'
  | 'emojis'
  | 'questions'
  | 'participants'
  | 'lateNight'
  | 'responseTime'
  | 'sessions'
  | 'inactivity';

export interface GeneratedInsight {
  id: string;
  category: InsightCategory;
  headline: string;
  description: string;
  highlightValue?: string;
}

export type AwardId =
  | 'double-texter'
  | 'night-owl'
  | 'essayist'
  | 'emoji-enthusiast'
  | 'conversation-starter'
  | 'link-sharer';

export interface GeneratedAward {
  id: AwardId;
  title: string;
  winner: string;
  reason: string;
  metricValue: string;
}

export type ConversationType = 'individual' | 'group' | 'empty';

export interface InsightsResult {
  conversationType: ConversationType;
  summaryHeadline: string;
  insights: GeneratedInsight[];
  awards: GeneratedAward[];
  skippedCategories: InsightCategory[];
}
