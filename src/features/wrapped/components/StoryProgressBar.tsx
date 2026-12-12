import { FastForward, X } from 'lucide-react';

export interface StoryProgressBarProps {
  totalSlides: number;
  currentIndex: number;
  skipAnimations: boolean;
  onToggleSkipAnimations: () => void;
  onSelectSlide: (index: number) => void;
  onExit: () => void;
}

export function StoryProgressBar({
  totalSlides,
  currentIndex,
  skipAnimations,
  onToggleSkipAnimations,
  onSelectSlide,
  onExit,
}: StoryProgressBarProps) {
  return (
    <div
      className="relative z-30 mx-auto w-full max-w-2xl shrink-0 px-4 pt-4 pb-2 sm:px-6 sm:pt-6"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Segmented progress bars */}
      <div
        role="tablist"
        aria-label="Story progress"
        className="mb-3 flex items-center gap-1.5"
      >
        {Array.from({ length: totalSlides }).map((_, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          return (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              aria-label={`Go to slide ${idx + 1} of ${totalSlides}`}
              onClick={() => onSelectSlide(idx)}
              className="group relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#202C33] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#25D366]"
            >
              <span
                className={`block h-full rounded-full ${
                  skipAnimations ? '' : 'transition-all duration-300'
                } ${
                  isCompleted || isCurrent
                    ? 'w-full bg-[#25D366]'
                    : 'w-0 bg-[#25D366]/40 group-hover:w-full'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Top controls */}
      <div className="flex items-center justify-between text-xs text-[#8696A0]">
        <span className="font-medium tabular-nums">
          {currentIndex + 1} / {totalSlides}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSkipAnimations}
            aria-pressed={skipAnimations}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              skipAnimations
                ? 'border-[#25D366]/50 bg-[#25D366]/15 text-[#25D366]'
                : 'border-[rgba(134,150,160,0.22)] bg-[#111B21]/80 text-[#8696A0] hover:text-[#E9EDEF]'
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>{skipAnimations ? 'Animations Off' : 'Skip Animations'}</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            aria-label="Exit Wrapped"
            className="inline-flex items-center gap-1 rounded-full border border-[rgba(134,150,160,0.22)] bg-[#111B21]/80 px-3 py-1.5 text-xs font-medium text-[#E9EDEF] transition-colors hover:bg-[#202C33] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
