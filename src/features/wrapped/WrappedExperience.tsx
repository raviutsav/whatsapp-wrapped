import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { Award, ChevronLeft, ChevronRight, RotateCcw, Share2, SlidersHorizontal, Upload } from 'lucide-react';
import { Button, Text } from '@/components/ui';
import { ExportPreviewModal, type ExportMode } from '@/features/export/ExportPreviewModal';
import type { WrappedComputationResult } from '@/workers/chatProcessorClient';
import { buildStoryDeck, getFeaturedAwards, type StorySlide } from './buildStoryDeck';
import { StoryProgressBar } from './components/StoryProgressBar';
import {
  EmojiPodiumVisual,
  GroupMvpRevealVisual,
  GroupSummaryVisual,
  HourlySparkVisual,
  ParticipantShareVisual,
  YearEvolutionVisual,
  YouVsThemVisual,
} from './components/StoryVisuals';

export interface WrappedExperienceProps {
  result: WrappedComputationResult;
  onExit: () => void;
  onUploadAnother: () => void;
}

const ACCENT_GLOWS: Record<StorySlide['accentTone'], string> = {
  green: 'bg-[radial-gradient(ellipse_at_top,rgba(37,211,102,0.18),transparent_65%)]',
  teal: 'bg-[radial-gradient(ellipse_at_top,rgba(0,168,132,0.18),transparent_65%)]',
  amber: 'bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.15),transparent_65%)]',
  violet: 'bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.16),transparent_65%)]',
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function WrappedExperience({
  result,
  onExit,
  onUploadAnother,
}: WrappedExperienceProps) {
  const slides = useMemo(() => buildStoryDeck(result), [result]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [skipAnimations, setSkipAnimations] = useState<boolean>(prefersReducedMotion);
  const [exportModalMode, setExportModalMode] = useState<ExportMode | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const totalSlides = slides.length;
  const activeSlide = slides[currentIndex] ?? slides[0];

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => Math.min(totalSlides - 1, prev + 1));
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, onExit]);

  const handleStageClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.35) {
      goPrev();
    } else {
      goNext();
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) {
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;

    if (Math.abs(deltaX) < 40) {
      return;
    }
    if (deltaX < 0) {
      goNext();
    } else {
      goPrev();
    }
  };

  if (!activeSlide) {
    return null;
  }

  const { statistics, insights } = result;
  const featuredAwards = getFeaturedAwards(insights.awards);
  const isFinalSlide =
    activeSlide.id === 'summary' || activeSlide.id === 'group-summary';

  return (
    <div
      role="region"
      aria-label="WhatsApp Wrapped Story"
      data-testid="wrapped-stage"
      onClick={handleStageClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0B141A] text-[#E9EDEF] select-none"
    >
      {/* Dynamic ambient glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          skipAnimations ? '' : 'transition-opacity duration-500'
        } ${ACCENT_GLOWS[activeSlide.accentTone]}`}
      />

      {/* Top progress indicator & controls */}
      <StoryProgressBar
        totalSlides={totalSlides}
        currentIndex={currentIndex}
        skipAnimations={skipAnimations}
        onToggleSkipAnimations={() => setSkipAnimations((prev) => !prev)}
        onSelectSlide={(idx) => setCurrentIndex(idx)}
        onExit={onExit}
      />

      {/* Main Story Card */}
      <div className="relative z-20 mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center overflow-x-hidden overflow-y-auto px-4 py-4 text-center sm:px-6">
        <div
          key={`${activeSlide.id}-${currentIndex}`}
          className={`w-full min-w-0 ${skipAnimations ? '' : 'animate-story-enter'}`}
        >
          <Text variant="overline" tone="accent" className="mb-3 sm:mb-4 block break-words">
            {activeSlide.eyebrow}
          </Text>

          <Text
            variant="display"
            className={`mb-4 sm:mb-5 break-words ${
              activeSlide.id === 'year-in-messages'
                ? 'text-5xl sm:text-7xl text-[#25D366]'
                : activeSlide.id === 'signature-emoji'
                  ? 'text-6xl sm:text-7xl'
                  : 'text-3xl sm:text-5xl md:text-6xl'
            }`}
          >
            {activeSlide.title}
          </Text>

          {activeSlide.subtitle ? (
            <Text
              variant="body"
              tone="secondary"
              className="mx-auto max-w-lg text-base sm:text-lg"
            >
              {activeSlide.subtitle}
            </Text>
          ) : null}

          {/* Slide-specific minimalist visuals */}
          {activeSlide.id === 'year-in-messages' && statistics.sentVsReceived ? (
            <div className="mx-auto mt-7 grid w-full max-w-sm grid-cols-3 divide-x divide-[rgba(134,150,160,0.2)] rounded-2xl border border-[rgba(134,150,160,0.18)] bg-[#111B21]/85 px-2 py-3.5 sm:px-4 sm:py-4">
              <div className="px-1">
                <div className="text-xl sm:text-2xl font-bold text-[#25D366] tabular-nums">
                  {statistics.sentVsReceived.sent.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Sent</div>
              </div>
              <div className="px-1">
                <div className="text-xl sm:text-2xl font-bold text-[#E9EDEF] tabular-nums">
                  {statistics.sentVsReceived.received.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Received</div>
              </div>
              <div className="px-1">
                <div className="text-xl sm:text-2xl font-bold text-[#E9EDEF] tabular-nums">
                  {statistics.totalWords.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Words</div>
              </div>
            </div>
          ) : null}

          {activeSlide.id === 'busiest-day' ? (
            <div className="mx-auto mt-7 grid w-full max-w-xs grid-cols-2 divide-x divide-[rgba(134,150,160,0.2)] rounded-2xl border border-[rgba(134,150,160,0.18)] bg-[#111B21]/85 px-3 py-3.5 sm:px-5 sm:py-4">
              <div className="px-2">
                <div className="text-xl sm:text-2xl font-bold text-[#25D366] tabular-nums">
                  {statistics.weekdayVsWeekend.weekdayPercentage}%
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Weekdays</div>
              </div>
              <div className="px-2">
                <div className="text-xl sm:text-2xl font-bold text-[#E9EDEF] tabular-nums">
                  {statistics.weekdayVsWeekend.weekendPercentage}%
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Weekends</div>
              </div>
            </div>
          ) : null}

          {(activeSlide.id === 'prime-time' || activeSlide.id === 'group-alive') &&
          statistics.mostActiveHour ? (
            <>
              <HourlySparkVisual
                hourly={statistics.hourlyActivity}
                peakHour={statistics.mostActiveHour.hour}
                skipAnimations={skipAnimations}
              />
              {activeSlide.id === 'group-alive' ? (
                <div className="mx-auto mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs">
                  {statistics.busiestDate ? (
                    <span className="rounded-full border border-[rgba(134,150,160,0.2)] bg-[#111B21]/85 px-3 py-1 text-[#E9EDEF]">
                      Busiest Day: <strong className="text-[#25D366]">{statistics.busiestDate.dateKey}</strong>
                    </span>
                  ) : null}
                  {statistics.mostActiveMonth ? (
                    <span className="rounded-full border border-[rgba(134,150,160,0.2)] bg-[#111B21]/85 px-3 py-1 text-[#E9EDEF]">
                      Peak Month: <strong className="text-[#25D366]">{statistics.mostActiveMonth.label}</strong>
                    </span>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}

          {activeSlide.id === 'group-intro' ? (
            <div className="mx-auto mt-7 grid w-full max-w-sm grid-cols-3 divide-x divide-[rgba(134,150,160,0.2)] rounded-2xl border border-[rgba(134,150,160,0.18)] bg-[#111B21]/85 px-2 py-3.5 sm:px-4 sm:py-4">
              <div className="px-1">
                <div className="text-xl sm:text-2xl font-bold text-[#25D366] tabular-nums">
                  {statistics.totalMessages.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Messages</div>
              </div>
              <div className="px-1">
                <div className="text-xl sm:text-2xl font-bold text-[#E9EDEF] tabular-nums">
                  {statistics.participantRankings.length}
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Members</div>
              </div>
              <div className="px-1">
                <div className="text-xl sm:text-2xl font-bold text-[#E9EDEF] tabular-nums">
                  {statistics.totalWords.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] sm:text-xs text-[#8696A0]">Words</div>
              </div>
            </div>
          ) : null}

          {activeSlide.id === 'group-mvp' && statistics.mostActiveParticipant ? (
            <GroupMvpRevealVisual mvp={statistics.mostActiveParticipant} />
          ) : null}

          {activeSlide.id === 'group-summary' ? (
            <GroupSummaryVisual
              statistics={statistics}
              topAwards={featuredAwards}
            />
          ) : null}

          {activeSlide.id === 'signature-emoji' ? (
            <EmojiPodiumVisual
              topEmojis={statistics.emojiFrequency.topEmojis}
              totalEmojis={statistics.emojiFrequency.totalEmojis}
            />
          ) : null}

          {activeSlide.id === 'signature-word' && statistics.topWords.length > 0 ? (
            <div className="mx-auto mt-8 inline-flex flex-wrap items-center justify-center gap-3">
              {statistics.topWords.slice(0, 4).map((w) => (
                <span
                  key={w.word}
                  className="rounded-full border border-[#25D366]/30 bg-[#111B21]/85 px-4 py-1.5 text-sm font-medium text-[#E9EDEF]"
                >
                  “{w.word}” <span className="text-[#25D366]">×{w.count}</span>
                </span>
              ))}
            </div>
          ) : null}

          {activeSlide.id === 'you-vs-everyone' ? (
            <YouVsThemVisual statistics={statistics} />
          ) : null}

          {activeSlide.id === 'year-in-evolution' && statistics.periodComparison ? (
            <YearEvolutionVisual comparison={statistics.periodComparison} />
          ) : null}

          {activeSlide.id === 'group-balance' ? (
            <ParticipantShareVisual rankings={statistics.participantRankings} />
          ) : null}

          {activeSlide.id === 'awards' ? (
            <div className="mx-auto mt-7 grid max-w-lg gap-3 text-left sm:grid-cols-2">
              {featuredAwards.map((award) => (
                <div
                  key={award.id}
                  className="rounded-2xl border border-[rgba(134,150,160,0.18)] bg-[#111B21]/90 p-4"
                >
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#25D366]">
                    <Award className="h-3.5 w-3.5" />
                    <span>{award.title}</span>
                  </div>
                  <div className="truncate text-base font-bold text-[#E9EDEF]">
                    {award.winner}
                  </div>
                  <div className="mt-0.5 text-xs text-[#8696A0]">{award.metricValue}</div>
                </div>
              ))}
            </div>
          ) : null}

          {isFinalSlide ? (
            <div
              className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="md"
                leftIcon={<Share2 className="h-4 w-4" />}
                onClick={() => setExportModalMode('summary')}
              >
                Export Summary PNG
              </Button>
              <Button
                variant="secondary"
                size="md"
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => setCurrentIndex(0)}
              >
                Replay Story
              </Button>
              <Button
                variant="secondary"
                size="md"
                leftIcon={<SlidersHorizontal className="h-4 w-4" />}
                onClick={onExit}
              >
                Adjust Config
              </Button>
              <Button
                variant="ghost"
                size="md"
                leftIcon={<Upload className="h-4 w-4" />}
                onClick={onUploadAnother}
              >
                New Chat
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom navigation & share */}
      <div
        className="relative z-30 mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between px-4 pt-2 pb-5 sm:px-6 sm:pb-7"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ChevronLeft className="h-4 w-4" />}
          disabled={currentIndex === 0}
          onClick={goPrev}
          aria-label="Previous story"
        >
          Back
        </Button>

        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Share2 className="h-4 w-4 text-[#25D366]" />}
          onClick={() => setExportModalMode(isFinalSlide ? 'summary' : 'card')}
          aria-label="Share or export card"
        >
          Share Card
        </Button>

        <Button
          variant="secondary"
          size="sm"
          rightIcon={<ChevronRight className="h-4 w-4" />}
          disabled={currentIndex === totalSlides - 1}
          onClick={goNext}
          aria-label="Next story"
        >
          Next
        </Button>
      </div>

      {exportModalMode !== null ? (
        <ExportPreviewModal
          slide={activeSlide}
          result={result}
          initialMode={exportModalMode}
          onClose={() => setExportModalMode(null)}
        />
      ) : null}
    </div>
  );
}
