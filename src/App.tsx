import { useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import {
  ConfigureView,
  type ConfigureSelection,
} from '@/features/upload/ConfigureView';
import { parseDateKey } from '@/features/upload/dateRangeUtils';
import { extractChatTextFromFile } from '@/features/upload/extractChatFile';
import { FileUploadView } from '@/features/upload/FileUploadView';
import { ProcessingView } from '@/features/upload/ProcessingView';
import { WrappedExperience } from '@/features/wrapped/WrappedExperience';
import { LandingPage } from '@/pages/LandingPage';
import { trackEvent } from '@/lib/analytics';
import type { ParseResult } from '@/parser';
import {
  ChatProcessorClient,
  type ProgressUpdate,
  type WrappedComputationResult,
} from '@/workers/chatProcessorClient';

type AppStep = 'landing' | 'upload' | 'processing' | 'configure' | 'ready';

const INITIAL_PROGRESS: ProgressUpdate = {
  stage: 'READING',
  percent: 10,
  message: 'Preparing to read file...',
};

export function App() {
  const [step, setStep] = useState<AppStep>('landing');
  const [fileName, setFileName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressUpdate>(INITIAL_PROGRESS);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [lastSelection, setLastSelection] = useState<ConfigureSelection | null>(null);
  const [wrappedResult, setWrappedResult] =
    useState<WrappedComputationResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const clientRef = useRef<ChatProcessorClient | null>(null);

  const getClient = () => {
    if (!clientRef.current) {
      clientRef.current = new ChatProcessorClient();
    }
    return clientRef.current;
  };

  useEffect(() => {
    return () => {
      clientRef.current?.terminate();
      clientRef.current = null;
    };
  }, []);

  const handleFileSelected = async (file: File) => {
    setFileName(file.name);
    setUploadError(null);
    setProgress({
      stage: 'READING',
      percent: 15,
      message: 'Reading chat export...',
    });
    setStep('processing');

    try {
      const { text: rawText, extractedFileName } = await extractChatTextFromFile(file);
      const result = await getClient().parseChat(rawText, undefined, (update) => {
        setProgress(update);
      });

      if (result.diagnostics.parsedMessages === 0) {
        setUploadError(
          'No valid WhatsApp messages were found in this file. Please ensure it is an unmodified WhatsApp .txt or .zip export.',
        );
        setStep('upload');
        return;
      }

      if (extractedFileName !== file.name && !fileName) {
        setFileName(extractedFileName);
      }

      setParseResult(result);
      setLastSelection(null);
      setWrappedResult(null);
      trackEvent('chat_uploaded', {
        file_format: file.name.toLowerCase().endsWith('.zip') ? 'zip' : 'txt',
      });
      setStep('configure');
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Failed to parse the selected chat file.',
      );
      setStep('upload');
    }
  };

  const handleGenerate = async (selection: ConfigureSelection) => {
    if (!parseResult) {
      return;
    }
    setIsGenerating(true);
    setLastSelection(selection);

    try {
      const startDate = parseDateKey(selection.startDateKey);
      const endDate = parseDateKey(selection.endDateKey);
      const computed = await getClient().computeWrapped({
        messages: parseResult.messages,
        selectedUser: selection.selectedUser,
        startDate,
        endDate,
        metadata: {
          chatTitle: fileName.replace(/\.(txt|zip)$/i, ''),
          isGroup: selection.isGroup,
          platform: parseResult.diagnostics.detectedPlatform,
        },
      });

      setWrappedResult(computed);
      trackEvent('wrapped_generated', {
        chat_type: selection.isGroup ? 'group' : 'individual',
      });
      setStep('ready');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReset = () => {
    setFileName('');
    setUploadError(null);
    setParseResult(null);
    setLastSelection(null);
    setWrappedResult(null);
    setStep('upload');
  };

  return (
    <AppShell onLogoClick={() => setStep('landing')}>
      {step === 'landing' ? (
        <LandingPage onStartUpload={() => setStep('upload')} />
      ) : null}

      {step === 'upload' ? (
        <FileUploadView
          onFileSelected={(file) => void handleFileSelected(file)}
          onBack={() => setStep('landing')}
          errorMessage={uploadError}
        />
      ) : null}

      {step === 'processing' ? (
        <ProcessingView fileName={fileName} progress={progress} />
      ) : null}

      {step === 'configure' && parseResult ? (
        <ConfigureView
          fileName={fileName}
          parseResult={parseResult}
          initialSelection={lastSelection}
          onBackToUpload={handleReset}
          onGenerate={(sel) => void handleGenerate(sel)}
          isGenerating={isGenerating}
        />
      ) : null}

      {step === 'ready' && wrappedResult ? (
        <WrappedExperience
          result={wrappedResult}
          onExit={() => setStep('configure')}
          onUploadAnother={handleReset}
        />
      ) : null}
    </AppShell>
  );
}

export default App;
