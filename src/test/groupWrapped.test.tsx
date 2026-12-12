import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { buildExportSummaryPayload } from '@/features/export/privacySanitizer';
import { buildStoryDeck } from '@/features/wrapped/buildStoryDeck';
import { WrappedExperience } from '@/features/wrapped/WrappedExperience';
import { generateWrappedInsights } from '@/insights';
import type { ParsedMessage } from '@/parser';
import { computeStatistics } from '@/stats';

function createSyntheticGroup(participantCount: number): ParsedMessage[] {
  const messages: ParsedMessage[] = [];
  let idx = 0;

  // Give Member 1 the most messages, and Member N the fewest (1 message)
  for (let p = 1; p <= participantCount; p += 1) {
    const sender = p === 2 ? '+91 98765 43210' : `Member ${p}`;
    const count = p === 1 ? 12 : p === participantCount ? 1 : 6;
    for (let m = 0; m < count; m += 1) {
      const hour = p === 3 ? 1 : 18 + (m % 3); // Member 3 is late-night Night Owl
      const body =
        p === 4 && m < 3
          ? `Check https://example.com/${m} 🎉`
          : p === 5
            ? 'Writing a much longer thoughtful message with several words for the group'
            : `Message ${m + 1} from ${sender} 🎉`;
      messages.push({
        id: `msg-${idx}`,
        index: idx,
        sourceLineStart: idx + 1,
        sourceLineEnd: idx + 1,
        timestamp: new Date(2026, 3, 10 + (m % 4), hour, (idx * 7) % 60),
        rawDate: '2026-04-10',
        rawTime: '18:00',
        sender,
        kind: 'user',
        contentType: 'text',
        body,
        rawHeader: '',
      });
      idx += 1;
    }
  }

  return messages;
}

describe('Group Wrapped Storytelling Experience', () => {
  it.each([3, 5, 10, 20])(
    'builds and navigates all 7 Group stories cleanly for %i participants',
    (participantCount) => {
      const messages = createSyntheticGroup(participantCount);
      const statistics = computeStatistics({
        messages,
        selectedUser: null,
        startDate: new Date(2026, 3, 1),
        endDate: new Date(2026, 3, 30),
        metadata: { chatTitle: `Squad ${participantCount}`, isGroup: true },
      });
      const insights = generateWrappedInsights(statistics);
      const result = { statistics, insights };

      const deck = buildStoryDeck(result);
      expect(deck[0]?.id).toBe('group-intro');
      expect(deck[1]?.id).toBe('group-mvp');
      expect(deck[2]?.id).toBe('quietest-participant');
      expect(deck[3]?.id).toBe('group-alive');
      expect(deck[4]?.id).toBe('group-balance');
      expect(deck[deck.length - 1]?.id).toBe('group-summary');

      // Quietest participant wording must never imply silent reading
      const quietestSlide = deck.find((s) => s.id === 'quietest-participant');
      expect(quietestSlide?.subtitle?.toLowerCase()).not.toContain('silent');
      expect(quietestSlide?.subtitle?.toLowerCase()).not.toContain('read');

      // Render and walk through the full Group Wrapped
      render(
        <WrappedExperience
          result={result}
          onExit={vi.fn()}
          onUploadAnother={vi.fn()}
        />,
      );

      expect(screen.getByText(`Squad ${participantCount}`)).toBeInTheDocument();

      // Advance to Group Leaderboard (slide 5)
      for (let step = 0; step < 4; step += 1) {
        fireEvent.click(screen.getByRole('button', { name: /Next story/i }));
      }
      expect(screen.getByLabelText('Group leaderboard')).toBeInTheDocument();
      expect(screen.getByText(`Member ${participantCount}`)).toBeInTheDocument();

      // Advance to final Group Card
      while (
        !(screen.getByRole('button', { name: /Next story/i }) as HTMLButtonElement)
          .disabled
      ) {
        fireEvent.click(screen.getByRole('button', { name: /Next story/i }));
      }

      // Replay button resets to slide 1
      fireEvent.click(screen.getByRole('button', { name: /Replay Story/i }));
      expect(screen.getByText(/^1 \/ /)).toBeInTheDocument();

      // Shareable summary redacts participant names and phone numbers by default
      const summaryExport = buildExportSummaryPayload(result, {
        includeParticipantNames: false,
      });
      const serialized = JSON.stringify(summaryExport);
      expect(serialized).not.toContain('Member 1');
      expect(serialized).not.toContain('98765');
    },
  );
});
