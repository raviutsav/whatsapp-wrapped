# Statistics Engine (`src/stats`)

A pure, deterministic, UI-independent TypeScript statistics engine that transforms normalized `ParsedMessage[]` arrays into structured Wrapped metrics.

---

## Calculation Rules & Semantics

### 1. Reporting-Period Boundary Semantics
- `startDate` is normalized to local start of day (`00:00:00.000`, **inclusive**).
- `endDate` is normalized to local end of day (`23:59:59.999`, **inclusive**).
- Messages with `timestamp === null` or outside `[startDate, endDate]` are excluded before any metric is calculated and counted in `period.excludedNullTimestampCount` and `period.filteredOutByDateRange`.

### 2. Message & Sender Classification
- **System messages** (`kind === 'system'`) are excluded from all user metrics and tracked in `period.excludedSystemMessageCount`.
- **Media & deleted placeholders** (`contentType === 'media' | 'deleted'`) count toward message volume, active days, hourly/monthly activity, and participant rankings, but contribute **0 words**, **0 emojis**, **0 questions**, and are excluded from `longestMessage`.
- **Missing/unknown senders** on user messages are normalized to `'Unknown'` and counted in `period.unknownSenderCount`.

### 3. Averages: Active-Day vs Calendar-Day
- `averageMessagesPerActiveDay = totalMessages / activeDays` (days with at least 1 user message).
- `averageMessagesPerCalendarDay = totalMessages / reportingCalendarDays` (total inclusive calendar days between `effectiveStartDate` and `effectiveEndDate`, or `null` if no dates exist).

### 4. Text, Phrases & Emoji Counting
- **Words**: Unicode letter/number tokens (`[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*`) from `contentType === 'text'` messages.
- **Top words**: Lowercased, single-character tokens, pure numbers, and stopwords removed.
- **Top phrases**: Consecutive 2-word bigrams within the same line where neither word is a stopword, filtered by `minPhraseCount` (default `2`).
- **Emojis**: Segmented with `Intl.Segmenter(..., { granularity: 'grapheme' })` and matched with `\p{Extended_Pictographic}` / regional indicator pairs so multi-codepoint ZWJ sequences (e.g. `👨‍👩‍👧‍👦`, `🙏🏽`, `❤️‍🔥`) are counted **once** without double-counting.

### 5. Sessions, Turn Grouping & Estimated Response Times
- **Session boundary**: Consecutive user messages separated by `> sessionGapMinutes` start a new conversation session. Defaults to **60 minutes** for group chats (`metadata.isGroup === true`) and **120 minutes** for individual chats (configurable via `StatisticsOptions.sessionGapMinutes`).
- **Product approximation**: Session initiation (`conversationSessions.isApproximation = true`) is a deterministic, product-defined approximation based on inactivity gaps—it is **not** proof of who initiated a real-life conversation.
- **Turn grouping**: Consecutive messages from the same sender within a session are grouped into a single turn; the turn's end timestamp is the timestamp of that sender's last consecutive message before the other participant replies.
- **Estimated response time**: Calculated only when a different participant replies within the same session (`gap <= sessionGapMinutes`). Long inactivity gaps (`> sessionGapMinutes`) are excluded. Marked explicitly with `isEstimate: true`.
- **Insufficient data**: Returns `null` when there are no cross-sender replies within `sessionGapMinutes`.

### 6. Group Balance, Quietest Participant & Award Rules
- **Quietest Participant**: Identified strictly among participants who sent at least 1 message in the reporting period (`null` if fewer than 2 active participants). Silent readers cannot be detected from WhatsApp TXT exports.
- **Group Conversation Balance**: Reports each participant's share, `activeParticipantCount`, and `topTwoCombinedPercentage`.
- **Group Awards Normalization & Minimums**:
  - `Night Owl`: highest `lateNightPercentage` (`00:00–05:00`), min `5` participant messages and `2` late-night messages.
  - `Emoji Enthusiast`: highest `emojisPer100Messages`, min `5` participant messages and `3` emojis.
  - `Essayist`: highest `averageWordsPerMessage`, min `5` text messages.
  - `Link Sharer`: highest `urlMessageCount`, min `5` participant messages and `2` link-containing messages.
  - `Double Texter`: highest `doubleTextBursts`, min `5` participant messages and `2` bursts.
  - `Conversation Starter`: most session initiations, min `3` sessions and `2` starts.
- **Tie Omission for Awards**: If two or more candidates tie for 1st place on an award metric, the award is omitted rather than broken arbitrarily.

### 6. Tie-Breaking & Empty Datasets
- Counts sort descending (`count desc`), breaking ties deterministically (`key asc` — earliest chronologically for dates/hours, lexicographical for words/phrases/emojis/senders).
- Empty datasets return `null` for peak/session/inactivity/longest-message metrics rather than fabricating values.

---

## Example Output (Synthetic 3-Day Dataset)

Generated from the 10-message hand-calculated fixture in `src/test/stats.test.ts` (`selectedUser: "Alice"`, `2024-05-10` to `2024-05-12`):

```json
{
  "totalMessages": 8,
  "textMessages": 6,
  "mediaMessages": 1,
  "deletedMessages": 1,
  "sentVsReceived": {
    "selectedUser": "Alice",
    "sent": 4,
    "received": 4,
    "sentPercentage": 50,
    "receivedPercentage": 50
  },
  "totalWords": 16,
  "averageWordsPerTextMessage": 2.67,
  "activeDays": 3,
  "averageMessagesPerActiveDay": 2.67,
  "averageMessagesPerCalendarDay": 2.67,
  "mostActiveMonth": { "monthKey": "2024-05", "label": "May 2024", "count": 8 },
  "busiestDate": { "dateKey": "2024-05-10", "count": 4 },
  "mostActiveHour": { "hour": 9, "label": "09:00–09:59", "count": 3 },
  "longestStreak": { "days": 3, "startDate": "2024-05-10", "endDate": "2024-05-12" },
  "topPhrases": [{ "phrase": "coffee tomorrow", "count": 3 }],
  "emojiFrequency": { "totalEmojis": 3, "uniqueEmojis": 3 },
  "questionCount": {
    "totalQuestionMarks": 3,
    "messagesWithQuestions": 2,
    "percentageOfTextMessages": 33.33
  },
  "lateNightActivity": { "windowLabel": "23:00–04:59", "count": 2, "percentage": 25 },
  "estimatedResponseTimes": {
    "isEstimate": true,
    "sessionGapMinutes": 120,
    "overallAverageMinutes": 35,
    "overallMedianMinutes": 10,
    "sampleCount": 3
  },
  "conversationSessions": { "totalSessions": 4, "sessionGapMinutes": 120 },
  "longestInactivityPeriod": { "durationMinutes": 1200, "durationDays": 0.83 }
}
```
