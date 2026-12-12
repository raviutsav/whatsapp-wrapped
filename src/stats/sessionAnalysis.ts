import type {
  ConversationSessionStats,
  EstimatedResponseTimeStats,
  InactivityPeriodStats,
  SessionSummary,
} from './types';

export interface TimestampedUserMessage {
  sender: string;
  timestamp: Date;
}

export interface SessionAndResponseAnalysis {
  estimatedResponseTimes: EstimatedResponseTimeStats | null;
  conversationSessions: ConversationSessionStats | null;
  longestInactivityPeriod: InactivityPeriodStats | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeMedian(sortedValues: readonly number[]): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const mid = Math.floor(sortedValues.length / 2);
  if (sortedValues.length % 2 === 1) {
    return sortedValues[mid] ?? 0;
  }
  const left = sortedValues[mid - 1] ?? 0;
  const right = sortedValues[mid] ?? 0;
  return (left + right) / 2;
}

export function analyzeSessionsAndResponseTimes(
  sortedMessages: readonly TimestampedUserMessage[],
  sessionGapMinutes: number,
): SessionAndResponseAnalysis {
  if (sortedMessages.length === 0) {
    return {
      estimatedResponseTimes: null,
      conversationSessions: null,
      longestInactivityPeriod: null,
    };
  }

  const first = sortedMessages[0];
  if (!first) {
    return {
      estimatedResponseTimes: null,
      conversationSessions: null,
      longestInactivityPeriod: null,
    };
  }

  // 1. Longest inactivity period (requires >= 2 messages)
  let longestInactivityPeriod: InactivityPeriodStats | null = null;
  if (sortedMessages.length >= 2) {
    let maxGapMs = -1;
    let gapStart = first.timestamp;
    let gapEnd = first.timestamp;

    for (let i = 1; i < sortedMessages.length; i += 1) {
      const prev = sortedMessages[i - 1];
      const curr = sortedMessages[i];
      if (!prev || !curr) {
        continue;
      }
      const gapMs = curr.timestamp.getTime() - prev.timestamp.getTime();
      if (gapMs > maxGapMs) {
        maxGapMs = gapMs;
        gapStart = prev.timestamp;
        gapEnd = curr.timestamp;
      }
    }

    if (maxGapMs >= 0) {
      const durationMinutes = round2(maxGapMs / 60_000);
      longestInactivityPeriod = {
        durationMinutes,
        durationDays: round2(maxGapMs / 86_400_000),
        startTimestamp: gapStart,
        endTimestamp: gapEnd,
      };
    }
  }

  // 2. Group into sessions and turns
  const sessionGapMs = sessionGapMinutes * 60_000;
  const sessions: SessionSummary[] = [];
  const initiatorCounts = new Map<string, number>();

  const allResponseMinutes: number[] = [];
  const responseByParticipant = new Map<string, number[]>();

  let sessionStart = first.timestamp;
  let sessionEnd = first.timestamp;
  let sessionMsgCount = 1;
  let sessionInitiator = first.sender;

  // Turn tracking within current session
  let currentTurnSender = first.sender;
  let currentTurnEnd = first.timestamp;

  for (let i = 1; i < sortedMessages.length; i += 1) {
    const prev = sortedMessages[i - 1];
    const curr = sortedMessages[i];
    if (!prev || !curr) {
      continue;
    }

    const gapFromPrevMs = curr.timestamp.getTime() - prev.timestamp.getTime();

    if (gapFromPrevMs > sessionGapMs) {
      // Close previous session
      sessions.push({
        start: sessionStart,
        end: sessionEnd,
        durationMinutes: round2((sessionEnd.getTime() - sessionStart.getTime()) / 60_000),
        messageCount: sessionMsgCount,
        initiator: sessionInitiator,
      });
      initiatorCounts.set(
        sessionInitiator,
        (initiatorCounts.get(sessionInitiator) ?? 0) + 1,
      );

      // Start new session
      sessionStart = curr.timestamp;
      sessionEnd = curr.timestamp;
      sessionMsgCount = 1;
      sessionInitiator = curr.sender;

      currentTurnSender = curr.sender;
      currentTurnEnd = curr.timestamp;
      continue;
    }

    // Same session
    sessionEnd = curr.timestamp;
    sessionMsgCount += 1;

    if (curr.sender === currentTurnSender) {
      // Same sender turn continues
      currentTurnEnd = curr.timestamp;
    } else {
      // Cross-sender response within session
      const responseMin =
        (curr.timestamp.getTime() - currentTurnEnd.getTime()) / 60_000;
      allResponseMinutes.push(responseMin);

      const list = responseByParticipant.get(curr.sender) ?? [];
      list.push(responseMin);
      responseByParticipant.set(curr.sender, list);

      currentTurnSender = curr.sender;
      currentTurnEnd = curr.timestamp;
    }
  }

  // Finalize last session
  sessions.push({
    start: sessionStart,
    end: sessionEnd,
    durationMinutes: round2((sessionEnd.getTime() - sessionStart.getTime()) / 60_000),
    messageCount: sessionMsgCount,
    initiator: sessionInitiator,
  });
  initiatorCounts.set(
    sessionInitiator,
    (initiatorCounts.get(sessionInitiator) ?? 0) + 1,
  );

  // Build session stats
  const totalSessions = sessions.length;
  const totalSessionMsgs = sessions.reduce((sum, s) => sum + s.messageCount, 0);
  const totalSessionDuration = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  let longestSession: SessionSummary | null = null;
  for (const session of sessions) {
    if (
      !longestSession ||
      session.durationMinutes > longestSession.durationMinutes ||
      (session.durationMinutes === longestSession.durationMinutes &&
        session.messageCount > longestSession.messageCount)
    ) {
      longestSession = session;
    }
  }

  const initiators = Array.from(initiatorCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sender, count]) => ({
      sender,
      count,
      percentage: round2((count / totalSessions) * 100),
    }));

  const conversationSessions: ConversationSessionStats = {
    isApproximation: true,
    totalSessions,
    sessionGapMinutes,
    averageMessagesPerSession: round2(totalSessionMsgs / totalSessions),
    averageDurationMinutes: round2(totalSessionDuration / totalSessions),
    longestSession,
    initiators,
  };

  // Build estimated response times (only if at least 1 cross-sender sample exists)
  let estimatedResponseTimes: EstimatedResponseTimeStats | null = null;
  if (allResponseMinutes.length > 0) {
    const sortedOverall = [...allResponseMinutes].sort((a, b) => a - b);
    const overallAvg =
      allResponseMinutes.reduce((sum, v) => sum + v, 0) / allResponseMinutes.length;

    const byParticipant = Array.from(responseByParticipant.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([sender, samples]) => {
        const sorted = [...samples].sort((a, b) => a - b);
        const avg = samples.reduce((sum, v) => sum + v, 0) / samples.length;
        return {
          sender,
          averageMinutes: round2(avg),
          medianMinutes: round2(computeMedian(sorted)),
          sampleCount: samples.length,
        };
      });

    estimatedResponseTimes = {
      isEstimate: true,
      sessionGapMinutes,
      overallAverageMinutes: round2(overallAvg),
      overallMedianMinutes: round2(computeMedian(sortedOverall)),
      sampleCount: allResponseMinutes.length,
      byParticipant,
    };
  }

  return {
    estimatedResponseTimes,
    conversationSessions,
    longestInactivityPeriod,
  };
}
