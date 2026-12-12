import { generateWrappedInsights, type InsightsResult } from '@/insights';
import { parseWhatsAppChat, type ParseOptions, type ParseResult } from '@/parser';
import {
  computeStatistics,
  type ChatMessage,
  type ChatStatistics,
  type ConversationMetadata,
} from '@/stats';
import ChatProcessorWorker from './chatProcessor.worker?worker&inline';
import type {
  ProcessingStage,
  WorkerRequest,
  WorkerResponse,
} from './chatProcessor.worker';

export interface ProgressUpdate {
  stage: ProcessingStage;
  percent: number;
  message: string;
}

export interface WrappedComputationResult {
  statistics: ChatStatistics;
  insights: InsightsResult;
}

let requestCounter = 0;

function nextId(): string {
  requestCounter += 1;
  return `req-${requestCounter}`;
}

export class ChatProcessorClient {
  private worker: Worker | null = null;
  private workerFailed = false;

  private getWorker(): Worker | null {
    if (this.workerFailed || typeof Worker === 'undefined') {
      return null;
    }
    if (!this.worker) {
      try {
        this.worker = new ChatProcessorWorker();
      } catch {
        this.workerFailed = true;
        return null;
      }
    }
    return this.worker;
  }

  private parseLocally(
    rawText: string,
    options?: ParseOptions,
    onProgress?: (update: ProgressUpdate) => void,
  ): ParseResult {
    onProgress?.({
      stage: 'PARSING',
      percent: 50,
      message: 'Parsing messages and resolving timestamps...',
    });
    const result = parseWhatsAppChat(rawText, options);
    onProgress?.({
      stage: 'DONE',
      percent: 100,
      message: 'Chat parsed successfully.',
    });
    return result;
  }

  private computeLocally(
    params: {
      messages: ChatMessage[];
      selectedUser: string | null;
      startDate: Date | null;
      endDate: Date | null;
      metadata?: ConversationMetadata;
    },
    onProgress?: (update: ProgressUpdate) => void,
  ): WrappedComputationResult {
    const statistics = computeStatistics({
      messages: params.messages,
      selectedUser: params.selectedUser,
      startDate: params.startDate,
      endDate: params.endDate,
      ...(params.metadata ? { metadata: params.metadata } : {}),
    });
    const insights = generateWrappedInsights(statistics);
    onProgress?.({
      stage: 'DONE',
      percent: 100,
      message: 'Wrapped ready.',
    });
    return { statistics, insights };
  }

  async parseChat(
    rawText: string,
    options?: ParseOptions,
    onProgress?: (update: ProgressUpdate) => void,
  ): Promise<ParseResult> {
    onProgress?.({
      stage: 'READING',
      percent: 15,
      message: 'Reading chat export...',
    });

    const worker = this.getWorker();
    if (!worker) {
      return this.parseLocally(rawText, options, onProgress);
    }

    const id = nextId();
    return new Promise<ParseResult>((resolve, reject) => {
      const handleMessage = (event: MessageEvent<WorkerResponse>) => {
        const res = event.data;
        if (res.id !== id) {
          return;
        }
        if (res.type === 'PROGRESS') {
          onProgress?.({
            stage: res.stage,
            percent: res.percent,
            message: res.message,
          });
        } else if (res.type === 'PARSE_RESULT') {
          cleanup();
          resolve(res.result);
        } else if (res.type === 'ERROR') {
          cleanup();
          reject(new Error(res.error));
        }
      };

      const handleError = () => {
        cleanup();
        this.workerFailed = true;
        this.terminate();
        try {
          resolve(this.parseLocally(rawText, options, onProgress));
        } catch (err) {
          reject(
            err instanceof Error
              ? err
              : new Error('Failed to parse chat export locally.'),
          );
        }
      };

      const cleanup = () => {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);

      const req: WorkerRequest = {
        id,
        type: 'PARSE_CHAT',
        payload: {
          rawText,
          ...(options ? { options } : {}),
        },
      };
      worker.postMessage(req);
    });
  }

  async computeWrapped(
    params: {
      messages: ChatMessage[];
      selectedUser: string | null;
      startDate: Date | null;
      endDate: Date | null;
      metadata?: ConversationMetadata;
    },
    onProgress?: (update: ProgressUpdate) => void,
  ): Promise<WrappedComputationResult> {
    onProgress?.({
      stage: 'ANALYZING',
      percent: 25,
      message: 'Calculating activity, streaks, and insights...',
    });

    const worker = this.getWorker();
    if (!worker) {
      return this.computeLocally(params, onProgress);
    }

    const id = nextId();
    return new Promise<WrappedComputationResult>((resolve, reject) => {
      const handleMessage = (event: MessageEvent<WorkerResponse>) => {
        const res = event.data;
        if (res.id !== id) {
          return;
        }
        if (res.type === 'PROGRESS') {
          onProgress?.({
            stage: res.stage,
            percent: res.percent,
            message: res.message,
          });
        } else if (res.type === 'WRAPPED_RESULT') {
          cleanup();
          resolve(res.result);
        } else if (res.type === 'ERROR') {
          cleanup();
          reject(new Error(res.error));
        }
      };

      const handleError = () => {
        cleanup();
        this.workerFailed = true;
        this.terminate();
        try {
          resolve(this.computeLocally(params, onProgress));
        } catch (err) {
          reject(
            err instanceof Error
              ? err
              : new Error('Failed to compute Wrapped locally.'),
          );
        }
      };

      const cleanup = () => {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);

      const req: WorkerRequest = {
        id,
        type: 'COMPUTE_WRAPPED',
        payload: {
          messages: params.messages,
          selectedUser: params.selectedUser,
          startDateIso: params.startDate ? params.startDate.toISOString() : null,
          endDateIso: params.endDate ? params.endDate.toISOString() : null,
          ...(params.metadata ? { metadata: params.metadata } : {}),
        },
      };
      worker.postMessage(req);
    });
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
