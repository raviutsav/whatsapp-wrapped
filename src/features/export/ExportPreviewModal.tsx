import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Image as ImageIcon, Lock, MessageCircle, Share2, X } from 'lucide-react';
import { Button, Text } from '@/components/ui';
import { buildStoryDeck, type StorySlide } from '@/features/wrapped/buildStoryDeck';
import { trackEvent } from '@/lib/analytics';
import type { WrappedComputationResult } from '@/workers/chatProcessorClient';
import {
  buildExportCardPayload,
  buildExportSummaryPayload,
} from './privacySanitizer';
import {
  canvasToPngBlob,
  renderCardToCanvas,
  renderSummaryToCanvas,
} from './renderExportImage';
import {
  buildWhatsAppShareUrl,
  canShareFiles,
  downloadImageBlob,
  shareOrDownloadImage,
} from './shareOrDownload';

export type ExportMode = 'card' | 'summary' | 'leaderboard' | 'awards';

export interface ExportPreviewModalProps {
  slide: StorySlide;
  result: WrappedComputationResult;
  initialMode?: ExportMode;
  onClose: () => void;
}

export function ExportPreviewModal({
  slide,
  result,
  initialMode = 'summary',
  onClose,
}: ExportPreviewModalProps) {
  const [mode, setMode] = useState<ExportMode>(initialMode);
  const [includeParticipantNames, setIncludeParticipantNames] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const shareSupported = useMemo(() => canShareFiles(), []);
  const isGroup = result.insights.conversationType === 'group';
  const deck = useMemo(() => buildStoryDeck(result), [result]);

  const targetSlide = useMemo<StorySlide>(() => {
    if (mode === 'leaderboard') {
      return (
        deck.find((s) => s.id === 'group-balance') ?? {
          id: 'group-balance',
          eyebrow: 'The Group Leaderboard',
          title: `${result.statistics.participantRankings.length} Active Voices`,
          subtitle: result.insights.summaryHeadline,
          accentTone: 'violet',
        }
      );
    }
    if (mode === 'awards') {
      return (
        deck.find((s) => s.id === 'awards') ?? {
          id: 'awards',
          eyebrow: 'The Group Awards',
          title: `${result.insights.awards.length} Awards Unlocked`,
          subtitle: 'Celebratory titles earned strictly from your group’s numbers.',
          accentTone: 'amber',
        }
      );
    }
    return slide;
  }, [mode, deck, slide, result]);

  const cardPayload = useMemo(
    () => buildExportCardPayload(targetSlide, result, { includeParticipantNames }),
    [targetSlide, result, includeParticipantNames],
  );

  const summaryPayload = useMemo(
    () => buildExportSummaryPayload(result, { includeParticipantNames }),
    [result, includeParticipantNames],
  );

  const activeCanvas = useMemo(() => {
    if (typeof document === 'undefined') {
      return null;
    }
    return mode === 'summary'
      ? renderSummaryToCanvas(summaryPayload)
      : renderCardToCanvas(cardPayload);
  }, [mode, cardPayload, summaryPayload]);

  useEffect(() => {
    if (!activeCanvas || typeof activeCanvas.toDataURL !== 'function') {
      setPreviewUrl(null);
      return;
    }
    try {
      const url = activeCanvas.toDataURL('image/png');
      setPreviewUrl(url.startsWith('data:image/png') ? url : null);
    } catch {
      setPreviewUrl(null);
    }
  }, [activeCanvas]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const filename =
    mode === 'summary'
      ? isGroup
        ? 'whatsapp-wrapped-group-summary.png'
        : 'whatsapp-wrapped-summary.png'
      : mode === 'leaderboard'
        ? 'whatsapp-wrapped-leaderboard.png'
        : mode === 'awards'
          ? 'whatsapp-wrapped-awards.png'
          : `whatsapp-wrapped-${slide.id}.png`;

  const handleDownload = async () => {
    if (!activeCanvas) {
      return;
    }
    setIsExporting(true);
    setStatusMessage(null);
    try {
      const blob = await canvasToPngBlob(activeCanvas);
      downloadImageBlob(blob, filename);
      trackEvent('card_exported', { export_mode: mode, outcome: 'downloaded' });
      setStatusMessage('PNG downloaded.');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to generate PNG.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    if (!activeCanvas) {
      return;
    }
    setIsExporting(true);
    setStatusMessage(null);
    try {
      const blob = await canvasToPngBlob(activeCanvas);
      const outcome = await shareOrDownloadImage(
        blob,
        filename,
        'WhatsApp Wrapped',
      );
      if (outcome === 'shared') {
        trackEvent('card_exported', { export_mode: mode, outcome: 'shared' });
        setStatusMessage('Shared successfully.');
      } else if (outcome === 'downloaded') {
        trackEvent('card_exported', { export_mode: mode, outcome: 'downloaded' });
        setStatusMessage('PNG downloaded.');
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to share image.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export & Share Preview"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-card)] border border-[rgba(134,150,160,0.24)] bg-[#111B21] p-4 sm:p-6 text-[#E9EDEF] shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <Text variant="h3">Preview &amp; Export</Text>
            <Text variant="caption" tone="secondary">
              Rendered locally as a high-resolution PNG
            </Text>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export preview"
            className="rounded-full p-1.5 text-[#8696A0] hover:bg-[#202C33] hover:text-[#E9EDEF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div
          className={`mb-4 grid gap-1.5 rounded-xl bg-[#0B141A] p-1 ${
            isGroup
              ? result.insights.awards.length > 0
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-3'
              : 'grid-cols-2'
          }`}
        >
          <button
            type="button"
            onClick={() => setMode('card')}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'card'
                ? 'bg-[#202C33] text-[#25D366]'
                : 'text-[#8696A0] hover:text-[#E9EDEF]'
            }`}
          >
            Current Card
          </button>
          <button
            type="button"
            onClick={() => setMode('summary')}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'summary'
                ? 'bg-[#202C33] text-[#25D366]'
                : 'text-[#8696A0] hover:text-[#E9EDEF]'
            }`}
          >
            {isGroup ? 'Group Summary' : 'Complete Summary'}
          </button>
          {isGroup ? (
            <button
              type="button"
              onClick={() => setMode('leaderboard')}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'leaderboard'
                  ? 'bg-[#202C33] text-[#25D366]'
                  : 'text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              Leaderboard
            </button>
          ) : null}
          {isGroup && result.insights.awards.length > 0 ? (
            <button
              type="button"
              onClick={() => setMode('awards')}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'awards'
                  ? 'bg-[#202C33] text-[#25D366]'
                  : 'text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              Awards
            </button>
          ) : null}
        </div>

        {/* Preview Area */}
        <div className="mb-4 flex max-h-72 items-center justify-center overflow-hidden rounded-xl border border-[rgba(134,150,160,0.18)] bg-[#0B141A] p-3">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={mode === 'card' ? 'Story card PNG preview' : 'Summary PNG preview'}
              className="max-h-64 w-auto rounded-lg object-contain shadow-lg"
            />
          ) : (
            <div className="flex flex-col items-center py-6 text-center">
              <ImageIcon className="mb-2 h-8 w-8 text-[#25D366]" />
              <Text variant="body-sm" className="font-semibold">
                {mode === 'card' ? cardPayload.headline : summaryPayload.title}
              </Text>
              <Text variant="caption" tone="secondary" className="mt-1 max-w-xs">
                {mode === 'card' ? cardPayload.description : summaryPayload.headline}
              </Text>
            </div>
          )}
        </div>

        {/* Privacy Consent Toggle */}
        <label className="mb-5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-[rgba(134,150,160,0.18)] bg-[#0B141A]/70 p-3">
          <input
            type="checkbox"
            checked={includeParticipantNames}
            onChange={(e) => setIncludeParticipantNames(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#25D366]"
          />
          <div className="text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#E9EDEF]">
              <Lock className="h-3.5 w-3.5 text-[#25D366]" />
              Include participant names in exported image
            </span>
            <span className="mt-0.5 block text-[#8696A0]">
              Uncheck to anonymize names as Participant 1, 2. Phone numbers and raw messages are never exported.
            </span>
          </div>
        </label>

        {statusMessage ? (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 text-xs font-medium text-[#25D366]"
          >
            <Check className="h-4 w-4" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {/* Actions */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
          <a
            href={buildWhatsAppShareUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[#25D366]/40 bg-[#25D366]/12 px-4 text-sm font-medium text-[#25D366] transition-colors hover:bg-[#25D366]/20"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Share on WhatsApp</span>
          </a>
          {shareSupported ? (
            <Button
              variant="secondary"
              size="md"
              leftIcon={<Share2 className="h-4 w-4" />}
              disabled={isExporting}
              onClick={() => void handleShare()}
            >
              Share
            </Button>
          ) : null}
          <Button
            size="md"
            leftIcon={<Download className="h-4 w-4" />}
            disabled={isExporting}
            onClick={() => void handleDownload()}
          >
            Download PNG
          </Button>
        </div>
      </div>
    </div>
  );
}
