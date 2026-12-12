import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateWrappedInsights } from '@/insights';
import type { ParsedMessage } from '@/parser';
import { computeStatistics } from '@/stats';
import { buildStoryDeck } from '@/features/wrapped/buildStoryDeck';
import { WrappedExperience } from '@/features/wrapped/WrappedExperience';
import {
  buildExportCardPayload,
  buildExportSummaryPayload,
  maskPhoneNumbers,
} from '@/features/export/privacySanitizer';
import {
  canvasToPngBlob,
  renderCardToCanvas,
  renderSummaryToCanvas,
} from '@/features/export/renderExportImage';
import { shareOrDownloadImage } from '@/features/export/shareOrDownload';
import type { WrappedComputationResult } from '@/workers/chatProcessorClient';

function makeMsg(
  index: number,
  timestamp: Date,
  sender: string,
  body: string,
): ParsedMessage {
  return {
    id: `msg-${index}`,
    index,
    sourceLineStart: index + 1,
    sourceLineEnd: index + 1,
    timestamp,
    rawDate: '2026-03-10',
    rawTime: '20:00',
    sender,
    kind: 'user',
    contentType: 'text',
    body,
    rawHeader: '',
  };
}

function buildSensitiveWrappedResult(): WrappedComputationResult {
  const messages = [
    makeMsg(0, new Date(2026, 2, 10, 20, 0), 'Alice', 'Secret private message body 123'),
    makeMsg(1, new Date(2026, 2, 10, 20, 5), '+91 98765 43210', 'Reply with secret text 🎉'),
    makeMsg(2, new Date(2026, 2, 11, 20, 10), 'Alice', 'Another private note 🎉'),
  ];

  const statistics = computeStatistics({
    messages,
    selectedUser: 'Alice',
    startDate: new Date(2026, 2, 10),
    endDate: new Date(2026, 2, 11),
    metadata: { chatTitle: 'Chat with +91 98765 43210', isGroup: false },
  });
  const insights = generateWrappedInsights(statistics);
  return { statistics, insights };
}

describe('Phase 7 Sharing & Image Export', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('masks phone numbers and hides participant names & raw messages by default', () => {
    const result = buildSensitiveWrappedResult();
    const deck = buildStoryDeck(result);
    const participantsSlide = deck.find((s) => s.id === 'you-vs-everyone');
    expect(participantsSlide).toBeDefined();

    if (participantsSlide) {
      const anonymized = buildExportCardPayload(participantsSlide, result, {
        includeParticipantNames: false,
      });
      const serialized = JSON.stringify(anonymized);
      expect(serialized).not.toContain('Alice');
      expect(serialized).not.toContain('98765');
      expect(serialized).not.toContain('Secret private message body');
    }

    const summaryDefault = buildExportSummaryPayload(result, {
      includeParticipantNames: false,
    });
    expect(JSON.stringify(summaryDefault)).not.toContain('Alice');
    expect(JSON.stringify(summaryDefault)).not.toContain('98765');

    // Even with explicit consent, phone numbers are still masked
    const summaryConsented = buildExportSummaryPayload(result, {
      includeParticipantNames: true,
    });
    expect(summaryConsented.title).not.toContain('98765');
    expect(maskPhoneNumbers('Call +1 555-123-4567')).toBe('Call Contact');
  });

  it('renders high-resolution canvases with branding and encodes PNG blobs', async () => {
    const fillTextCalls: string[] = [];
    const mockCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'center',
      fillRect: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillText: vi.fn((text: string) => fillTextCalls.push(text)),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      roundRect: vi.fn(),
      measureText: vi.fn((text: string) => ({ width: text.length * 16 })),
    } as unknown as CanvasRenderingContext2D;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob(['png-bytes'], { type: 'image/png' }));
    });

    const result = buildSensitiveWrappedResult();
    const deck = buildStoryDeck(result);
    const totalSlide = deck.find((s) => s.id === 'year-in-messages')!;

    const cardCanvas = renderCardToCanvas(
      buildExportCardPayload(totalSlide, result, { includeParticipantNames: false }),
    );
    expect(cardCanvas.width).toBe(1080);
    expect(cardCanvas.height).toBe(1920);
    expect(fillTextCalls).toContain('Made with WhatsApp Wrapped');

    const summaryCanvas = renderSummaryToCanvas(
      buildExportSummaryPayload(result, { includeParticipantNames: false }),
    );
    expect(summaryCanvas.width).toBe(1080);
    expect(summaryCanvas.height).toBe(1440);

    const blob = await canvasToPngBlob(cardCanvas);
    expect(blob.type).toBe('image/png');
  });

  it('uses native Web Share when supported and falls back to download otherwise', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });

    // 1. Download fallback when navigator.share is absent
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-url');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const fallbackOutcome = await shareOrDownloadImage(
      blob,
      'card.png',
      'WhatsApp Wrapped',
    );
    expect(fallbackOutcome).toBe('downloaded');
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // 2. Native Web Share when supported
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
    });
    Object.defineProperty(navigator, 'canShare', {
      value: canShareMock,
      configurable: true,
    });

    const shareOutcome = await shareOrDownloadImage(
      blob,
      'card.png',
      'WhatsApp Wrapped',
    );
    expect(shareOutcome).toBe('shared');
    expect(shareMock).toHaveBeenCalledTimes(1);

    // Cleanup
    delete (navigator as unknown as Record<string, unknown>).share;
    delete (navigator as unknown as Record<string, unknown>).canShare;
    revokeSpy.mockRestore();
  });

  it('opens ExportPreviewModal from WrappedExperience and previews before download', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob(['png'], { type: 'image/png' }));
    });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-dl');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const result = buildSensitiveWrappedResult();
    render(
      <WrappedExperience
        result={result}
        onExit={vi.fn()}
        onUploadAnother={vi.fn()}
      />,
    );

    // Move to slide 2 (eligible for sharing)
    fireEvent.click(screen.getByRole('button', { name: /Next story/i }));
    fireEvent.click(screen.getByRole('button', { name: /Share or export card/i }));

    expect(
      screen.getByRole('dialog', { name: /Export & Share Preview/i }),
    ).toBeInTheDocument();

    const consentCheckbox = screen.getByRole('checkbox');
    expect(consentCheckbox).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /Complete Summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download PNG/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/PNG downloaded/i);
    });
  });

  it('supports Group Summary, Leaderboard, and Awards exports with Participant N anonymization by default', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob(['png'], { type: 'image/png' }));
    });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:group-dl');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const groupMsgs = [
      makeMsg(0, new Date(2026, 2, 10, 1, 10), 'Alice', 'Late message 1 🎉'),
      makeMsg(1, new Date(2026, 2, 10, 1, 12), 'Alice', 'Late message 2 🎉'),
      makeMsg(2, new Date(2026, 2, 10, 1, 15), 'Alice', 'Late message 3 🎉'),
      makeMsg(3, new Date(2026, 2, 10, 1, 20), 'Alice', 'Plain note 4'),
      makeMsg(4, new Date(2026, 2, 10, 1, 25), 'Alice', 'Plain note 5'),
      makeMsg(5, new Date(2026, 2, 10, 12, 0), '+91 98765 43210', 'Secret body'),
      makeMsg(6, new Date(2026, 2, 10, 14, 0), 'Charlie', 'Hello group'),
    ];
    const statistics = computeStatistics({
      messages: groupMsgs,
      selectedUser: null,
      startDate: new Date(2026, 2, 10),
      endDate: new Date(2026, 2, 10),
      metadata: { chatTitle: 'Weekend Squad', isGroup: true },
    });
    const insights = generateWrappedInsights(statistics);
    const groupResult = { statistics, insights };

    render(
      <WrappedExperience
        result={groupResult}
        onExit={vi.fn()}
        onUploadAnother={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Share or export card/i }));

    expect(screen.getByRole('button', { name: /Group Summary/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Leaderboard/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Awards/i })).toBeInTheDocument();

    // Switch to Leaderboard and verify anonymized Participant labels
    fireEvent.click(screen.getByRole('button', { name: /Leaderboard/i }));
    const leaderboardSlide = buildStoryDeck(groupResult).find(
      (s) => s.id === 'group-balance',
    )!;
    const anonLeaderboard = buildExportCardPayload(leaderboardSlide, groupResult, {
      includeParticipantNames: false,
    });
    expect(anonLeaderboard.metrics.map((m) => m.label)).toEqual([
      'Participant 1',
      'Participant 2',
      'Participant 3',
    ]);
    expect(JSON.stringify(anonLeaderboard)).not.toContain('98765');
    expect(JSON.stringify(anonLeaderboard)).not.toContain('Secret body');

    fireEvent.click(screen.getByRole('button', { name: /Download PNG/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/PNG downloaded/i);
    });
  });
});
