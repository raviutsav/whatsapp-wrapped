import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { generateWrappedInsights } from '@/insights';
import { parseWhatsAppChat } from '@/parser';
import { computeStatistics } from '@/stats';

function generateSyntheticLargeChat(count: number): string {
  const lines: string[] = [];
  const senders = ['Alice', 'Bob', 'Charlie', 'Diana'];
  const bodies = [
    'Hey, how is the project going today?',
    'Pretty good! Just finished the parser tests 🎉',
    'Nice! Are we meeting at 5pm?',
    '<Media omitted>',
    'Sounds like a plan 👍🏽\nSee you there!',
  ];

  // Spread across 2026-01-01 to 2026-12-01
  const baseDate = new Date(2026, 0, 1, 9, 0, 0).getTime();
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(baseDate + i * 9 * 60_000); // every 9 minutes
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    const sender = senders[i % senders.length] ?? 'Alice';
    const body = bodies[i % bodies.length] ?? 'Hello';
    lines.push(`${dd}/${mm}/${yyyy}, ${hh}:${min} - ${sender}: ${body}`);
  }
  return lines.join('\n');
}

describe('Phase 8 QA: Scale, Reconciliation & End-to-End Consistency', () => {
  it('parses and computes statistics for a 50,000-message export quickly with exact reconciliation', () => {
    const rawChat = generateSyntheticLargeChat(50_000);

    const t0 = performance.now();
    const parsed = parseWhatsAppChat(rawChat);
    const parseMs = performance.now() - t0;

    const t1 = performance.now();
    const stats = computeStatistics({
      messages: parsed.messages,
      selectedUser: 'Alice',
      startDate: new Date(2026, 0, 1),
      endDate: new Date(2026, 11, 31),
      metadata: { chatTitle: 'Large Group', isGroup: true },
    });
    const statsMs = performance.now() - t1;

    const t2 = performance.now();
    const insights = generateWrappedInsights(stats);
    const insightsMs = performance.now() - t2;

    expect(parsed.diagnostics.parsedMessages).toBe(50_000);
    expect(stats.totalMessages).toBe(50_000);

    // Reconciliation checks
    const participantSum = stats.participantRankings.reduce(
      (sum, p) => sum + p.messageCount,
      0,
    );
    expect(participantSum).toBe(stats.totalMessages);
    expect(stats.textMessages + stats.mediaMessages + stats.deletedMessages).toBe(
      stats.totalMessages,
    );

    const hourlySum = stats.hourlyActivity.reduce((sum, h) => sum + h.count, 0);
    expect(hourlySum).toBe(stats.totalMessages);

    const monthlySum = stats.monthlyActivity.reduce((sum, m) => sum + m.count, 0);
    expect(monthlySum).toBe(stats.totalMessages);

    expect(
      stats.weekdayVsWeekend.weekdayCount + stats.weekdayVsWeekend.weekendCount,
    ).toBe(stats.totalMessages);

    expect(
      (stats.sentVsReceived?.sent ?? 0) + (stats.sentVsReceived?.received ?? 0),
    ).toBe(stats.totalMessages);

    expect(insights.insights.length).toBeGreaterThan(0);
    // Symmetric 4-way synthetic chat ties on all award metrics, so tie-omission returns []
    expect(Array.isArray(insights.awards)).toBe(true);

    // Sanity performance budget in Node/Vitest (typically < 1500ms total)
    expect(parseMs + statsMs + insightsMs).toBeLessThan(5000);
  });

  it('recomputes accurately when date range changes and leaves zero browser storage persistence', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    if (typeof window.localStorage !== 'undefined') {
      window.localStorage.clear();
    }
    if (typeof window.sessionStorage !== 'undefined') {
      window.sessionStorage.clear();
    }

    const chat = [
      '10/01/2026, 10:00 - Alice: Jan message',
      '15/02/2026, 11:00 - Bob: Feb message',
      '20/03/2026, 12:00 - Alice: Mar message',
    ].join('\n');

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp Chat/i }));

    const file = new File([chat], 'chat.txt', { type: 'text/plain' });
    if (typeof file.text !== 'function') {
      Object.defineProperty(file, 'text', { value: async () => chat });
    }

    fireEvent.change(screen.getByLabelText(/Upload WhatsApp chat TXT or ZIP file/i), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(screen.getByText('Conversation Ready')).toBeInTheDocument();
    });

    const startInput = screen.getByLabelText(/Reporting start date/i);
    const endInput = screen.getByLabelText(/Reporting end date/i);

    // Narrow to Feb only
    fireEvent.change(startInput, { target: { value: '2026-02-01' } });
    fireEvent.change(endInput, { target: { value: '2026-02-28' } });
    expect(screen.getByText(/1 user message included/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Generate Wrapped/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your Year in Messages/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/2 total words exchanged/i)).toBeInTheDocument();

    // Exit back to Config and expand to include March
    fireEvent.click(screen.getByRole('button', { name: /Exit Wrapped/i }));
    await waitFor(() => {
      expect(screen.getByText('Conversation Ready')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Reporting start date/i), {
      target: { value: '2026-02-01' },
    });
    fireEvent.change(screen.getByLabelText(/Reporting end date/i), {
      target: { value: '2026-03-20' },
    });
    expect(screen.getByText(/2 user messages included/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Generate Wrapped/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your Year in Messages/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/4 total words exchanged/i)).toBeInTheDocument();

    if (typeof window.localStorage !== 'undefined') {
      expect(window.localStorage.length).toBe(0);
    }
    if (typeof window.sessionStorage !== 'undefined') {
      expect(window.sessionStorage.length).toBe(0);
    }
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });
});
