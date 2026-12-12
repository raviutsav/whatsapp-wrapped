import type { ChatStatistics } from '@/stats';
import { generateAwards } from './awardGenerator';
import { generateInsights } from './insightGenerator';
import type { InsightsResult } from './types';

export function generateWrappedInsights(stats: ChatStatistics): InsightsResult {
  const { conversationType, summaryHeadline, insights, skippedCategories } =
    generateInsights(stats);
  const awards = generateAwards(stats);

  return {
    conversationType,
    summaryHeadline,
    insights,
    awards,
    skippedCategories,
  };
}
