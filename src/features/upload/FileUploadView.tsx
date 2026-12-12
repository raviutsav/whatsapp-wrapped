import { useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  FileText,
  FolderOpen,
  Lock,
  UploadCloud,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Badge, Button, Card, Text } from '@/components/ui';
import { validateChatFile } from './dateRangeUtils';

export interface FileUploadViewProps {
  onFileSelected: (file: File) => void;
  onBack: () => void;
  errorMessage?: string | null;
}

export function FileUploadView({
  onFileSelected,
  onBack,
  errorMessage = null,
}: FileUploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const activeError = validationError ?? errorMessage;

  const handleCandidateFile = (file: File | undefined) => {
    if (!file) {
      return;
    }
    const error = validateChatFile(file);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);
    onFileSelected(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleCandidateFile(file);
  };

  return (
    <PageContainer size="narrow" className="py-10 sm:py-16">
      <div className="mb-6 flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBack}
        >
          Back
        </Button>
        <Badge tone="accent" icon={<Lock className="h-3.5 w-3.5" />}>
          Processed Locally
        </Badge>
      </div>

      <div className="mb-8 text-center">
        <Text variant="h1" className="mb-3">
          Upload your WhatsApp chat
        </Text>
        <Text variant="body" tone="secondary" className="mx-auto max-w-lg">
          Select your exported <code className="text-[#E9EDEF]">.txt</code> or{' '}
          <code className="text-[#E9EDEF]">.zip</code> chat file. Everything runs inside
          your browser—nothing is ever uploaded or saved.
        </Text>
      </div>

      <Card
        variant="elevated"
        padding="lg"
        className={`relative border-2 border-dashed transition-colors ${
          isDragging
            ? 'border-[#25D366] bg-[#25D366]/8'
            : 'border-[rgba(134,150,160,0.28)] hover:border-[#25D366]/60'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-testid="dropzone"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.zip,text/plain,application/zip,application/x-zip-compressed"
          aria-label="Upload WhatsApp chat TXT or ZIP file"
          className="sr-only"
          onChange={(e) => {
            handleCandidateFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="flex flex-col items-center py-6 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#25D366]/15 text-[#25D366]">
            <UploadCloud className="h-8 w-8" />
          </div>

          <Text variant="h3" className="mb-2">
            {isDragging ? 'Drop your chat export here' : 'Drag & drop your .txt or .zip export'}
          </Text>
          <Text variant="body-sm" tone="secondary" className="mb-6 max-w-md">
            Supports standard Android (<code className="text-[#E9EDEF]">WhatsApp Chat.txt</code>)
            and iOS (<code className="text-[#E9EDEF]">_chat.txt</code> / <code className="text-[#E9EDEF]">.zip</code>) exports without media.
          </Text>

          <Button
            size="lg"
            leftIcon={<FolderOpen className="h-4 w-4" />}
            onClick={() => fileInputRef.current?.click()}
          >
            Browse Files
          </Button>
        </div>
      </Card>

      {activeError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-[var(--radius-control)] border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{activeError}</span>
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card variant="secondary" padding="sm">
          <div className="mb-1.5 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#25D366]" />
            <Text variant="caption" className="font-semibold text-[#E9EDEF]">
              Android Export
            </Text>
          </div>
          <Text variant="caption" tone="secondary">
            Open chat &rarr; Menu (⋮) &rarr; More &rarr; Export chat &rarr; Without media.
          </Text>
        </Card>

        <Card variant="secondary" padding="sm">
          <div className="mb-1.5 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#25D366]" />
            <Text variant="caption" className="font-semibold text-[#E9EDEF]">
              iOS Export
            </Text>
          </div>
          <Text variant="caption" tone="secondary">
            Open chat &rarr; Tap contact/group name &rarr; Export Chat &rarr; Without Media, then upload the <code className="text-[#E9EDEF]">.zip</code> directly.
          </Text>
        </Card>
      </div>
    </PageContainer>
  );
}
