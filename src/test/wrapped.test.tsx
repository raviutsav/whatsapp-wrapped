import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { generateWrappedInsights } from '@/insights';
import { parseWhatsAppChat, type ParsedMessage } from '@/parser';
import { computeStatistics } from '@/stats';
import { buildStoryDeck } from '@/features/wrapped/buildStoryDeck';
import { WrappedExperience } from '@/features/wrapped/WrappedExperience';
import type { WrappedComputationResult } from '@/workers/chatProcessorClient';
import androidStandard from './fixtures/android-standard.txt?raw';
import iosStandard from './fixtures/ios-standard.txt?raw';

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
    rawDate: '2026-02-10',
    rawTime: '10:00',
    sender,
    kind: 'user',
    contentType: 'text',
    body,
    rawHeader: '',
  };
}

function buildWrappedResult(): WrappedComputationResult {
  const messages = [
    makeMsg(0, new Date(2026, 1, 10, 21, 0), 'Alice', 'Hey team! Ready for the trip? 🎉'),
    makeMsg(1, new Date(2026, 1, 10, 21, 3), 'Bob', 'Yes!! Packing tonight 🎉'),
    makeMsg(2, new Date(2026, 1, 11, 21, 10), 'Charlie', 'Count me in! What time? 🚀'),
    makeMsg(3, new Date(2026, 1, 12, 21, 15), 'Alice', 'Leaving at 8am sharp!'),
  ];

  const statistics = computeStatistics({
    messages,
    selectedUser: 'Alice',
    startDate: new Date(2026, 1, 10),
    endDate: new Date(2026, 1, 12),
    metadata: { chatTitle: 'Trip Crew', isGroup: true },
  });
  const insights = generateWrappedInsights(statistics);
  return { statistics, insights };
}

describe('Phase 6 Wrapped Storytelling UI', () => {
  it('adapts the story deck to available statistics and skips unavailable slides', () => {
    const emptyStats = computeStatistics({
      messages: [],
      selectedUser: null,
      startDate: null,
      endDate: null,
    });
    const emptyDeck = buildStoryDeck({
      statistics: emptyStats,
      insights: generateWrappedInsights(emptyStats),
    });
    expect(emptyDeck).toHaveLength(1);
    expect(emptyDeck[0]?.id).toBe('summary');

    const groupDeck = buildStoryDeck(buildWrappedResult());
    expect(groupDeck.map((s) => s.id)).toEqual([
      'group-intro',
      'group-mvp',
      'quietest-participant',
      'group-alive',
      'group-balance',
      'awards',
      'group-summary',
    ]);

    const indMessages = [
      makeMsg(0, new Date(2026, 1, 10, 21, 0), 'Alice', 'Hey Bob! Ready for our weekend trip? 🎉'),
      makeMsg(1, new Date(2026, 1, 10, 21, 1), 'Alice', 'Let me know when you are free 🎉'),
      makeMsg(2, new Date(2026, 1, 10, 21, 3), 'Bob', 'Yes!! 🎉'),
      makeMsg(3, new Date(2026, 1, 12, 21, 5), 'Alice', 'Packing the snacks tonight!'),
      makeMsg(4, new Date(2026, 1, 12, 21, 6), 'Alice', 'Also bringing the camera'),
      makeMsg(5, new Date(2026, 2, 11, 21, 10), 'Alice', 'Awesome, leaving soon for the station!'),
      makeMsg(6, new Date(2026, 2, 11, 21, 12), 'Bob', 'On my way now!'),
    ];
    const indStats = computeStatistics({
      messages: indMessages,
      selectedUser: 'Alice',
      startDate: new Date(2026, 1, 10),
      endDate: new Date(2026, 2, 11),
      metadata: { chatTitle: 'Alice & Bob', isGroup: false },
    });
    const indDeck = buildStoryDeck({
      statistics: indStats,
      insights: generateWrappedInsights(indStats),
    });
    expect(indDeck.map((s) => s.id)).toEqual([
      'year-in-messages',
      'busiest-day',
      'prime-time',
      'signature-emoji',
      'signature-word',
      'you-vs-everyone',
      'awards',
      'year-in-evolution',
      'summary',
    ]);
  });

  it('builds valid Individual Wrapped flows from real Android and iOS parser fixtures', () => {
    for (const raw of [androidStandard, iosStandard]) {
      const parsed = parseWhatsAppChat(raw);
      const stats = computeStatistics({
        messages: parsed.messages,
        selectedUser: 'Alice',
        startDate: null,
        endDate: null,
        metadata: { isGroup: false },
      });
      const insights = generateWrappedInsights(stats);
      const deck = buildStoryDeck({ statistics: stats, insights });
      expect(deck[0]?.id).toBe('year-in-messages');
      expect(deck[deck.length - 1]?.id).toBe('summary');
    }
  });

  it('supports keyboard, button, tap, swipe, skip-animations, and exit controls', () => {
    const result = buildWrappedResult();
    const onExit = vi.fn();
    const onUploadAnother = vi.fn();

    render(
      <WrappedExperience
        result={result}
        onExit={onExit}
        onUploadAnother={onUploadAnother}
      />,
    );

    // Starts on Meet Your Group slide
    expect(screen.getByText(/Meet Your Group/i)).toBeInTheDocument();
    expect(screen.getByText('Trip Crew')).toBeInTheDocument();
    expect(screen.getByText(/^1 \/ /)).toBeInTheDocument();

    // Advance via Next button
    fireEvent.click(screen.getByRole('button', { name: /Next story/i }));
    expect(screen.getByText(/^2 \/ /)).toBeInTheDocument();

    // Go back via Keyboard ArrowLeft
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText(/^1 \/ /)).toBeInTheDocument();

    // Advance via Keyboard ArrowRight
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText(/^2 \/ /)).toBeInTheDocument();

    // Toggle Skip Animations
    const skipBtn = screen.getByRole('button', { name: /Skip Animations/i });
    fireEvent.click(skipBtn);
    expect(screen.getByRole('button', { name: /Animations Off/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Swipe left to advance
    const stage = screen.getByTestId('wrapped-stage');
    fireEvent.touchStart(stage, { touches: [{ clientX: 300 }] });
    fireEvent.touchEnd(stage, { changedTouches: [{ clientX: 180 }] });
    expect(screen.getByText(/^3 \/ /)).toBeInTheDocument();

    // Exit via Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
