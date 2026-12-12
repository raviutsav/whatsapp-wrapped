import { Loader2 } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, Text } from '@/components/ui';
import type { ProgressUpdate } from '@/workers/chatProcessorClient';

export interface ProcessingViewProps {
  fileName: string;
  progress: ProgressUpdate;
}

export function ProcessingView({ fileName, progress }: ProcessingViewProps) {
  return (
    <PageContainer size="narrow" className="py-16 sm:py-24">
      <Card variant="elevated" padding="lg" className="text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#25D366]/15 text-[#25D366]">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>

        <Text variant="h2" className="mb-2">
          Processing {fileName}
        </Text>
        <Text variant="body-sm" tone="secondary" className="mb-6">
          {progress.message}
        </Text>

        <div
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Chat processing progress"
          className="mx-auto h-2.5 w-full max-w-md overflow-hidden rounded-full bg-[#111B21]"
        >
          <div
            className="h-full rounded-full bg-[#25D366] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(5, progress.percent))}%` }}
          />
        </div>

        <Text variant="caption" tone="muted" className="mt-3 block">
          {progress.percent}% &middot; Running locally in a background Web Worker
        </Text>
      </Card>
    </PageContainer>
  );
}
