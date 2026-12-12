import type { ChatStatistics } from '@/stats';

export function SentReceivedVisual({
  stats,
}: {
  stats: NonNullable<ChatStatistics['sentVsReceived']>;
}) {
  return (
    <div className="mx-auto mt-8 w-full max-w-md rounded-2xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-5">
      <div className="mb-3 flex items-center justify-between text-sm">
        <span className="font-semibold text-[#25D366]">
          {stats.selectedUser}: {stats.sentPercentage}%
        </span>
        <span className="font-medium text-[#8696A0]">
          Incoming: {stats.receivedPercentage}%
        </span>
      </div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#202C33]">
        <div
          className="h-full bg-[#25D366] transition-all duration-500"
          style={{ width: `${stats.sentPercentage}%` }}
        />
      </div>
      <div className="mt-2.5 flex justify-between text-xs text-[#8696A0]">
        <span>{stats.sent.toLocaleString('en-US')} sent</span>
        <span>{stats.received.toLocaleString('en-US')} received</span>
      </div>
    </div>
  );
}

export function MonthlyBarsVisual({
  monthly,
  peakMonthKey,
  skipAnimations,
}: {
  monthly: ChatStatistics['monthlyActivity'];
  peakMonthKey: string;
  skipAnimations: boolean;
}) {
  const maxCount = Math.max(1, ...monthly.map((m) => m.count));
  const visible = monthly.slice(-12);

  return (
    <div
      aria-label="Monthly message activity"
      className="mx-auto mt-8 flex h-36 w-full max-w-lg items-end justify-center gap-1 sm:gap-2 rounded-2xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 px-2.5 pt-6 pb-3 sm:px-4"
    >
      {visible.map((m, idx) => {
        const heightPct = Math.max(12, Math.round((m.count / maxCount) * 100));
        const isPeak = m.monthKey === peakMonthKey;
        return (
          <div key={m.monthKey} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex h-20 w-full items-end justify-center">
              <div
                className={`w-full max-w-[28px] rounded-t-md ${
                  isPeak ? 'bg-[#25D366]' : 'bg-[#2A3942]'
                } ${skipAnimations ? '' : 'animate-bar-grow'}`}
                style={{
                  height: `${heightPct}%`,
                  animationDelay: skipAnimations ? '0ms' : `${idx * 45}ms`,
                }}
              />
            </div>
            <span
              className={`truncate text-[9px] sm:text-[10px] font-medium ${
                isPeak ? 'text-[#25D366]' : 'text-[#8696A0]'
              }`}
            >
              {m.label.split(' ')[0]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function HourlySparkVisual({
  hourly,
  peakHour,
  skipAnimations,
}: {
  hourly: ChatStatistics['hourlyActivity'];
  peakHour: number;
  skipAnimations: boolean;
}) {
  const maxCount = Math.max(1, ...hourly.map((h) => h.count));

  return (
    <div className="mx-auto mt-8 w-full max-w-lg rounded-2xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 px-4 pt-5 pb-3">
      <div className="flex h-24 items-end gap-1">
        {hourly.map((h) => {
          const heightPct = h.count === 0 ? 6 : Math.max(14, Math.round((h.count / maxCount) * 100));
          const isPeak = h.hour === peakHour;
          return (
            <div
              key={h.hour}
              className={`flex-1 rounded-t-sm ${
                isPeak ? 'bg-[#25D366]' : h.count > 0 ? 'bg-[#2A3942]' : 'bg-[#202C33]/50'
              } ${skipAnimations ? '' : 'animate-bar-grow'}`}
              style={{
                height: `${heightPct}%`,
                animationDelay: skipAnimations ? '0ms' : `${h.hour * 18}ms`,
              }}
            />
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-[#8696A0]">
        <span>12 AM</span>
        <span>6 AM</span>
        <span>12 PM</span>
        <span>6 PM</span>
        <span>11 PM</span>
      </div>
    </div>
  );
}

export function EmojiPodiumVisual({
  topEmojis,
  totalEmojis,
}: {
  topEmojis: ChatStatistics['emojiFrequency']['topEmojis'];
  totalEmojis?: number;
}) {
  const items = topEmojis.slice(0, 3);

  return (
    <div className="mx-auto mt-8 flex flex-col items-center">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {items.map((item, idx) => (
          <div
            key={item.emoji}
            className={`flex min-w-[84px] flex-col items-center rounded-2xl border px-4 py-3.5 ${
              idx === 0
                ? 'border-[#25D366]/50 bg-[#25D366]/12'
                : 'border-[rgba(134,150,160,0.18)] bg-[#111B21]/85'
            }`}
          >
            <span className="text-3xl leading-none">{item.emoji}</span>
            <span className="mt-2 text-xs font-semibold text-[#E9EDEF] tabular-nums">
              {item.count.toLocaleString('en-US')}
            </span>
          </div>
        ))}
      </div>
      {totalEmojis !== undefined ? (
        <span className="mt-3 text-xs text-[#8696A0]">
          {totalEmojis.toLocaleString('en-US')} total emojis used
        </span>
      ) : null}
    </div>
  );
}

export function YouVsThemVisual({
  statistics,
}: {
  statistics: ChatStatistics;
}) {
  const rankings = statistics.participantRankings;
  const selectedName = statistics.sentVsReceived?.selectedUser ?? rankings[0]?.sender;
  const you = rankings.find((p) => p.sender === selectedName) ?? rankings[0];
  const them = rankings.find((p) => p.sender !== you?.sender);

  if (!you || !them) {
    return null;
  }

  const initMap = new Map(
    (statistics.conversationSessions?.initiators ?? []).map((i) => [i.sender, i.count]),
  );

  const rows = [
    {
      label: 'Messages',
      youVal: you.messageCount,
      themVal: them.messageCount,
      youText: you.messageCount.toLocaleString('en-US'),
      themText: them.messageCount.toLocaleString('en-US'),
    },
    {
      label: 'Total Words',
      youVal: you.wordCount,
      themVal: them.wordCount,
      youText: you.wordCount.toLocaleString('en-US'),
      themText: them.wordCount.toLocaleString('en-US'),
    },
    {
      label: 'Avg Words / Msg',
      youVal: you.averageWordsPerMessage,
      themVal: them.averageWordsPerMessage,
      youText: String(you.averageWordsPerMessage),
      themText: String(them.averageWordsPerMessage),
    },
    {
      label: 'Started Chats',
      youVal: initMap.get(you.sender) ?? 0,
      themVal: initMap.get(them.sender) ?? 0,
      youText: String(initMap.get(you.sender) ?? 0),
      themText: String(initMap.get(them.sender) ?? 0),
    },
  ];

  return (
    <div className="mx-auto mt-7 w-full max-w-md space-y-3.5 rounded-2xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-5 text-left">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="truncate text-[#25D366]">{you.sender} (You)</span>
        <span className="truncate text-[#8696A0]">{them.sender}</span>
      </div>
      {rows.map((row) => {
        const sum = row.youVal + row.themVal;
        const youPct = sum > 0 ? Math.round((row.youVal / sum) * 100) : 50;
        return (
          <div key={row.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#E9EDEF] tabular-nums">
                {row.youText}
              </span>
              <span className="text-[#8696A0]">{row.label}</span>
              <span className="font-semibold text-[#E9EDEF] tabular-nums">
                {row.themText}
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#202C33]">
              <div
                className="h-full bg-[#25D366]"
                style={{ width: `${youPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function YearEvolutionVisual({
  comparison,
}: {
  comparison: NonNullable<ChatStatistics['periodComparison']>;
}) {
  const rows = [
    {
      label: 'Messages',
      first: comparison.firstPeriodMessages.toLocaleString('en-US'),
      last: comparison.lastPeriodMessages.toLocaleString('en-US'),
    },
    {
      label: 'Avg Words / Msg',
      first: String(comparison.firstPeriodAvgWords),
      last: String(comparison.lastPeriodAvgWords),
    },
    {
      label: 'Emojis',
      first: comparison.firstPeriodEmojis.toLocaleString('en-US'),
      last: comparison.lastPeriodEmojis.toLocaleString('en-US'),
    },
  ];

  return (
    <div className="mx-auto mt-7 w-full max-w-md rounded-2xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-5 text-left">
      <div className="mb-3 grid grid-cols-3 text-center text-[11px] font-semibold text-[#8696A0]">
        <span>First Half</span>
        <span />
        <span className="text-[#25D366]">Second Half</span>
      </div>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-3 items-center rounded-xl bg-[#0B141A]/70 px-3 py-2 text-center"
          >
            <span className="text-sm font-bold text-[#E9EDEF] tabular-nums">
              {r.first}
            </span>
            <span className="text-xs text-[#8696A0]">{r.label}</span>
            <span className="text-sm font-bold text-[#25D366] tabular-nums">
              {r.last}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ParticipantShareVisual({
  rankings,
}: {
  rankings: ChatStatistics['participantRankings'];
}) {
  return (
    <div
      aria-label="Group leaderboard"
      className="mx-auto mt-7 w-full max-w-md rounded-2xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-4 sm:p-5 text-left"
    >
      <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
        {rankings.map((p, idx) => (
          <div key={p.sender}>
            <div className="mb-1 flex items-center justify-between text-xs sm:text-sm">
              <span className="flex min-w-0 items-center gap-2 font-medium text-[#E9EDEF]">
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    idx === 0
                      ? 'bg-[#25D366] text-[#0B141A]'
                      : 'bg-[#202C33] text-[#8696A0]'
                  }`}
                >
                  {p.rank}
                </span>
                <span className="truncate">{p.sender}</span>
              </span>
              <span className="ml-2 shrink-0 text-xs font-semibold text-[#25D366] tabular-nums">
                {p.messageCount.toLocaleString('en-US')} ({p.percentage}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#202C33]">
              <div
                className={`h-full rounded-full ${
                  idx === 0 ? 'bg-[#25D366]' : 'bg-[#00A884]/75'
                }`}
                style={{ width: `${Math.max(4, p.percentage)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GroupMvpRevealVisual({
  mvp,
}: {
  mvp: NonNullable<ChatStatistics['mostActiveParticipant']>;
}) {
  return (
    <div className="mx-auto mt-7 grid w-full max-w-sm grid-cols-3 divide-x divide-[rgba(134,150,160,0.2)] rounded-2xl border border-[#25D366]/40 bg-[#111B21]/90 px-2 py-3.5 shadow-[0_0_32px_rgba(37,211,102,0.14)] sm:px-4 sm:py-4">
      <div className="px-1">
        <div className="text-xl sm:text-2xl font-extrabold text-[#25D366] tabular-nums">
          #1
        </div>
        <div className="text-[11px] sm:text-xs text-[#8696A0]">Rank</div>
      </div>
      <div className="px-1">
        <div className="text-xl sm:text-2xl font-bold text-[#E9EDEF] tabular-nums">
          {mvp.messageCount.toLocaleString('en-US')}
        </div>
        <div className="text-[11px] sm:text-xs text-[#8696A0]">Messages</div>
      </div>
      <div className="px-1">
        <div className="text-xl sm:text-2xl font-bold text-[#25D366] tabular-nums">
          {mvp.percentage}%
        </div>
        <div className="text-[11px] sm:text-xs text-[#8696A0]">Group Share</div>
      </div>
    </div>
  );
}

export function GroupSummaryVisual({
  statistics,
  topAwards,
}: {
  statistics: ChatStatistics;
  topAwards: Array<{ title: string; winner: string }>;
}) {
  const topEmoji = statistics.emojiFrequency.topEmojis[0];
  const mvp = statistics.mostActiveParticipant;

  return (
    <div className="mx-auto mt-6 w-full max-w-md space-y-3 text-left">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-3">
          <div className="text-[11px] text-[#8696A0]">Total Messages</div>
          <div className="mt-0.5 text-lg font-bold text-[#25D366] tabular-nums">
            {statistics.totalMessages.toLocaleString('en-US')}
          </div>
        </div>
        {mvp ? (
          <div className="rounded-xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-3">
            <div className="text-[11px] text-[#8696A0]">Group MVP</div>
            <div className="mt-0.5 truncate text-lg font-bold text-[#E9EDEF]">
              {mvp.sender}
            </div>
          </div>
        ) : null}
        {statistics.busiestDate ? (
          <div className="rounded-xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-3">
            <div className="text-[11px] text-[#8696A0]">Busiest Day</div>
            <div className="mt-0.5 text-sm font-bold text-[#E9EDEF] tabular-nums">
              {statistics.busiestDate.dateKey}
            </div>
          </div>
        ) : null}
        {topEmoji ? (
          <div className="rounded-xl border border-[rgba(134,150,160,0.16)] bg-[#111B21]/85 p-3">
            <div className="text-[11px] text-[#8696A0]">Top Group Emoji</div>
            <div className="mt-0.5 text-lg font-bold text-[#E9EDEF]">
              {topEmoji.emoji}{' '}
              <span className="text-xs font-medium text-[#8696A0]">
                ×{topEmoji.count.toLocaleString('en-US')}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {topAwards.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {topAwards.slice(0, 3).map((a) => (
            <span
              key={a.title}
              className="rounded-full border border-[#25D366]/30 bg-[#111B21]/85 px-3 py-1 text-xs text-[#E9EDEF]"
            >
              <span className="font-semibold text-[#25D366]">{a.title}:</span>{' '}
              {a.winner}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
