import { generateWrappedInsights, type InsightsResult } from '@/insights';
import { parseWhatsAppChat, type ParseOptions, type ParseResult } from '@/parser';
import {
  computeStatistics,
  type ChatMessage,
  type ChatStatistics,
  type ConversationMetadata,
} from '@/stats';

export type WorkerRequest =
  | {
      id: string;
      type: 'PARSE_CHAT';
      payload: {
        rawText: string;
        options?: ParseOptions;
      };
    }
  | {
      id: string;
      type: 'COMPUTE_WRAPPED';
      payload: {
        messages: ChatMessage[];
        selectedUser: string | null;
        startDateIso: string | null;
        endDateIso: string | null;
        metadata?: ConversationMetadata;
      };
    };

export type ProcessingStage = 'READING' | 'PARSING' | 'ANALYZING' | 'DONE';

export type WorkerResponse =
  | {
      id: string;
      type: 'PROGRESS';
      stage: ProcessingStage;
      percent: number;
      message: string;
    }
  | {
      id: string;
      type: 'PARSE_RESULT';
      result: ParseResult;
    }
  | {
      id: string;
      type: 'WRAPPED_RESULT';
      result: {
        statistics: ChatStatistics;
        insights: InsightsResult;
      };
    }
  | {
      id: string;
      type: 'ERROR';
      error: string;
    };

function postResponse(response: WorkerResponse): void {
  self.postMessage(response);
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;

  try {
    if (req.type === 'PARSE_CHAT') {
      postResponse({
        id: req.id,
        type: 'PROGRESS',
        stage: 'PARSING',
        percent: 35,
        message: 'Parsing messages and resolving timestamps...',
      });

      const result = parseWhatsAppChat(req.payload.rawText, req.payload.options);

      postResponse({
        id: req.id,
        type: 'PROGRESS',
        stage: 'DONE',
        percent: 100,
        message: 'Chat parsed successfully.',
      });

      postResponse({
        id: req.id,
        type: 'PARSE_RESULT',
        result,
      });
      return;
    }

    if (req.type === 'COMPUTE_WRAPPED') {
      postResponse({
        id: req.id,
        type: 'PROGRESS',
        stage: 'ANALYZING',
        percent: 55,
        message: 'Calculating activity, streaks, and response patterns...',
      });

      const startDate = req.payload.startDateIso
        ? new Date(req.payload.startDateIso)
        : null;
      const endDate = req.payload.endDateIso ? new Date(req.payload.endDateIso) : null;

      const statistics = computeStatistics({
        messages: req.payload.messages,
        selectedUser: req.payload.selectedUser,
        startDate,
        endDate,
        ...(req.payload.metadata ? { metadata: req.payload.metadata } : {}),
      });

      const insights = generateWrappedInsights(statistics);

      postResponse({
        id: req.id,
        type: 'PROGRESS',
        stage: 'DONE',
        percent: 100,
        message: 'Wrapped ready.',
      });

      postResponse({
        id: req.id,
        type: 'WRAPPED_RESULT',
        result: { statistics, insights },
      });
    }
  } catch (err) {
    postResponse({
      id: req.id,
      type: 'ERROR',
      error: err instanceof Error ? err.message : 'Unknown worker processing error.',
    });
  }
};
