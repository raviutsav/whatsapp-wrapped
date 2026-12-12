import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  MessageSquare,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Badge, Button, Card, Divider, Text } from '@/components/ui';
import type { ParseResult } from '@/parser';
import {
  countUserMessagesInRange,
  extractAvailableDateBounds,
  getDefaultDateRange,
} from './dateRangeUtils';

export interface ConfigureSelection {
  selectedUser: string | null;
  startDateKey: string;
  endDateKey: string;
  isGroup: boolean;
}

export interface ConfigureViewProps {
  fileName: string;
  parseResult: ParseResult;
  initialSelection?: ConfigureSelection | null;
  onBackToUpload: () => void;
  onGenerate: (selection: ConfigureSelection) => void;
  isGenerating?: boolean;
}

export function ConfigureView({
  fileName,
  parseResult,
  initialSelection = null,
  onBackToUpload,
  onGenerate,
  isGenerating = false,
}: ConfigureViewProps) {
  const { messages, diagnostics } = parseResult;
  const bounds = useMemo(() => extractAvailableDateBounds(messages), [messages]);

  const defaultRange = useMemo(
    () => (bounds ? getDefaultDateRange(bounds) : null),
    [bounds],
  );

  const inferredIsGroup =
    diagnostics.hasGroupSystemEvents || diagnostics.participants.length > 2;

  const [selectedUser, setSelectedUser] = useState<string | null>(
    initialSelection ? initialSelection.selectedUser : (diagnostics.participants[0] ?? null),
  );
  const [startDateKey, setStartDateKey] = useState<string>(
    initialSelection?.startDateKey ?? defaultRange?.startDateKey ?? '',
  );
  const [endDateKey, setEndDateKey] = useState<string>(
    initialSelection?.endDateKey ?? defaultRange?.endDateKey ?? '',
  );
  const [isGroup, setIsGroup] = useState<boolean>(
    initialSelection ? initialSelection.isGroup : inferredIsGroup,
  );

  const isRangeOrderValid =
    Boolean(startDateKey && endDateKey) && startDateKey <= endDateKey;

  const isWithinBounds =
    bounds !== null &&
    startDateKey >= bounds.minDateKey &&
    endDateKey <= bounds.maxDateKey;

  const messagesInRange = useMemo(() => {
    if (!isRangeOrderValid) {
      return 0;
    }
    return countUserMessagesInRange(messages, startDateKey, endDateKey);
  }, [messages, startDateKey, endDateKey, isRangeOrderValid]);

  const canGenerate =
    bounds !== null &&
    isRangeOrderValid &&
    isWithinBounds &&
    messagesInRange > 0 &&
    !isGenerating;

  return (
    <PageContainer size="default" className="py-10 sm:py-14">
      <div className="mb-6 flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBackToUpload}
        >
          Upload Another File
        </Button>
        <Badge tone="neutral">
          Platform: {diagnostics.detectedPlatform.toUpperCase()}
        </Badge>
      </div>

      <div className="mb-8">
        <Text variant="h1" className="mb-2">
          Conversation Ready
        </Text>
        <Text variant="body" tone="secondary" className="break-words">
          Review the parsed summary for <code className="break-all text-[#E9EDEF]">{fileName}</code>,
          choose who you are, and pick your reporting dates.
        </Text>
      </div>

      {/* Conversation Information Summary */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card variant="default" padding="sm">
          <div className="mb-2 flex items-center gap-2 text-[#25D366]">
            <MessageSquare className="h-4 w-4" />
            <Text variant="caption" tone="secondary">
              Parsed Messages
            </Text>
          </div>
          <Text variant="h2">{diagnostics.parsedMessages.toLocaleString('en-US')}</Text>
          <Text variant="caption" tone="muted">
            {diagnostics.userMessages.toLocaleString('en-US')} user &middot;{' '}
            {diagnostics.systemMessages.toLocaleString('en-US')} system
          </Text>
        </Card>

        <Card variant="default" padding="sm">
          <div className="mb-2 flex items-center gap-2 text-[#25D366]">
            <Users className="h-4 w-4" />
            <Text variant="caption" tone="secondary">
              Conversation Type
            </Text>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsGroup(false)}
              aria-pressed={!isGroup}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                !isGroup
                  ? 'bg-[#25D366] text-[#0B141A]'
                  : 'bg-[#111B21] text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              Individual
            </button>
            <button
              type="button"
              onClick={() => setIsGroup(true)}
              aria-pressed={isGroup}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                isGroup
                  ? 'bg-[#25D366] text-[#0B141A]'
                  : 'bg-[#111B21] text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              Group ({diagnostics.participants.length})
            </button>
          </div>
        </Card>

        <Card variant="default" padding="sm">
          <div className="mb-2 flex items-center gap-2 text-[#25D366]">
            <Calendar className="h-4 w-4" />
            <Text variant="caption" tone="secondary">
              Available Dates
            </Text>
          </div>
          <Text variant="h3" className="truncate">
            {bounds ? `${bounds.minDateKey} → ${bounds.maxDateKey}` : 'No valid dates'}
          </Text>
          <Text variant="caption" tone="muted">
            Date order: {diagnostics.dateOrder} ({diagnostics.dateOrderConfidence})
          </Text>
        </Card>
      </div>

      {diagnostics.warnings.length > 0 ? (
        <Card variant="secondary" padding="sm" className="mb-8 border-amber-500/30">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <Text variant="body-sm" className="font-medium text-amber-200">
                {diagnostics.warnings.length} parser{' '}
                {diagnostics.warnings.length === 1 ? 'note' : 'notes'} detected
              </Text>
              <Text variant="caption" tone="secondary">
                {diagnostics.warnings[0]?.message}
              </Text>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Participant Selection */}
        <Card variant="elevated">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
              <User className="h-4 w-4" />
            </div>
            <div>
              <Text variant="h3">Identify Yourself</Text>
              <Text variant="caption" tone="secondary">
                Used to calculate your sent vs. received split
              </Text>
            </div>
          </div>

          {diagnostics.participants.length === 0 ? (
            <Text variant="body-sm" tone="secondary">
              No named participants detected in this export.
            </Text>
          ) : (
            <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Select your identity">
              {diagnostics.participants.map((participant) => {
                const isSelected = selectedUser === participant;
                return (
                  <button
                    key={participant}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedUser(participant)}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-[var(--radius-pill)] border px-3.5 py-2 text-sm font-medium transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#25D366] bg-[#25D366]/18 text-[#E9EDEF]'
                        : 'border-[rgba(134,150,160,0.22)] bg-[#111B21] text-[#8696A0] hover:border-[rgba(134,150,160,0.4)] hover:text-[#E9EDEF]'
                    }`}
                  >
                    {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-[#25D366]" /> : null}
                    <span className="truncate">{participant}</span>
                  </button>
                );
              })}

              <button
                type="button"
                role="radio"
                aria-checked={selectedUser === null}
                onClick={() => setSelectedUser(null)}
                className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-3.5 py-2 text-sm font-medium transition-all cursor-pointer ${
                  selectedUser === null
                    ? 'border-[#25D366] bg-[#25D366]/18 text-[#E9EDEF]'
                    : 'border-[rgba(134,150,160,0.22)] bg-[#111B21] text-[#8696A0] hover:border-[rgba(134,150,160,0.4)] hover:text-[#E9EDEF]'
                }`}
              >
                {selectedUser === null ? (
                  <Check className="h-3.5 w-3.5 text-[#25D366]" />
                ) : null}
                <span>View Neutral / Group Only</span>
              </button>
            </div>
          )}
        </Card>

        {/* Date-Range Selection */}
        <Card variant="elevated">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
              <Calendar className="h-4 w-4" />
            </div>
            <div>
              <Text variant="h3">Reporting Period</Text>
              <Text variant="caption" tone="secondary">
                Defaults to Jan 1, 2026 when available in the export
              </Text>
            </div>
          </div>

          {!bounds ? (
            <Text variant="body-sm" tone="secondary">
              No valid timestamps were found in this file.
            </Text>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-xs font-medium text-[#8696A0]">
                    Start Date
                  </span>
                  <input
                    type="date"
                    aria-label="Reporting start date"
                    value={startDateKey}
                    min={bounds.minDateKey}
                    max={bounds.maxDateKey}
                    onChange={(e) => setStartDateKey(e.target.value)}
                    className="w-full min-w-0 rounded-[var(--radius-control)] border border-[rgba(134,150,160,0.25)] bg-[#111B21] px-3 py-2 text-sm text-[#E9EDEF] focus:border-[#25D366] focus:outline-none"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="mb-1.5 block text-xs font-medium text-[#8696A0]">
                    End Date
                  </span>
                  <input
                    type="date"
                    aria-label="Reporting end date"
                    value={endDateKey}
                    min={bounds.minDateKey}
                    max={bounds.maxDateKey}
                    onChange={(e) => setEndDateKey(e.target.value)}
                    className="w-full min-w-0 rounded-[var(--radius-control)] border border-[rgba(134,150,160,0.25)] bg-[#111B21] px-3 py-2 text-sm text-[#E9EDEF] focus:border-[#25D366] focus:outline-none"
                  />
                </label>
              </div>

              {!defaultRange?.usedJan2026Default ? (
                <Text variant="caption" tone="muted" className="block">
                  This export ends before Jan 1, 2026, so the range defaulted to the
                  available dates ({bounds.minDateKey} to {bounds.maxDateKey}).
                </Text>
              ) : null}

              {!isRangeOrderValid ? (
                <Text variant="caption" className="block text-red-400">
                  Start date must be on or before end date.
                </Text>
              ) : !isWithinBounds ? (
                <Text variant="caption" className="block text-red-400">
                  Selected dates must stay within {bounds.minDateKey} and{' '}
                  {bounds.maxDateKey}.
                </Text>
              ) : messagesInRange === 0 ? (
                <Text variant="caption" className="block text-amber-300">
                  No user messages fall inside this date range. Expand the dates to
                  continue.
                </Text>
              ) : (
                <Text variant="caption" tone="accent" className="block">
                  {messagesInRange.toLocaleString('en-US')} user{' '}
                  {messagesInRange === 1 ? 'message' : 'messages'} included in this
                  period.
                </Text>
              )}
            </div>
          )}
        </Card>
      </div>

      <Divider className="my-8" />

      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <Text variant="body-sm" tone="secondary">
          All calculations happen locally in your browser.
        </Text>
        <Button
          size="lg"
          leftIcon={<Sparkles className="h-4 w-4" />}
          disabled={!canGenerate}
          className="w-full sm:w-auto"
          onClick={() =>
            onGenerate({
              selectedUser,
              startDateKey,
              endDateKey,
              isGroup,
            })
          }
        >
          {isGenerating ? 'Generating Wrapped...' : 'Generate Wrapped'}
        </Button>
      </div>
    </PageContainer>
  );
}
