import { ArrowRight, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Badge, Button, Card, Divider, Text } from '@/components/ui';

export interface LandingPageProps {
  onStartUpload?: () => void;
}

export function LandingPage({ onStartUpload }: LandingPageProps) {
  return (
    <PageContainer className="py-14 sm:py-20 lg:py-24">
      {/* Hero Section */}
      <section className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <Badge tone="accent" icon={<Sparkles className="h-3.5 w-3.5" />} className="mb-6">
          Year in Review &middot; Built for Privacy
        </Badge>

        <Text variant="display" className="mb-5">
          Your WhatsApp year,{' '}
          <span className="text-[#25D366]">unwrapped</span> in seconds.
        </Text>

        <Text
          variant="body"
          tone="secondary"
          className="mb-9 max-w-xl text-base sm:text-lg"
        >
          Turn your exported WhatsApp chat history into a fast, private, story-driven
          recap—crafted right in your browser without a single message leaving your
          device.
        </Text>

        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <Button
            size="lg"
            leftIcon={<Upload className="h-4 w-4" />}
            rightIcon={<ArrowRight className="h-4 w-4" />}
            onClick={onStartUpload}
          >
            Upload WhatsApp Chat
          </Button>
        </div>

        <Text variant="caption" tone="muted" className="mt-4">
          Works with Android &amp; iOS <code className="text-[#E9EDEF]">.txt</code> and <code className="text-[#E9EDEF]">.zip</code> exports &middot; Zero uploads, zero tracking
        </Text>
      </section>

      <Divider label="How It Works" className="my-14 sm:my-16" />

      {/* Feature Highlights */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Card variant="default" interactive>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <Text variant="h3" className="mb-2">
            100% Client-Side
          </Text>
          <Text variant="body-sm" tone="secondary">
            Your chat file is parsed in a local Web Worker and stays strictly in
            memory—never uploaded or saved.
          </Text>
        </Card>

        <Card variant="elevated" interactive>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
            <Sparkles className="h-5 w-5" />
          </div>
          <Text variant="h3" className="mb-2">
            23+ Deep Metrics
          </Text>
          <Text variant="body-sm" tone="secondary">
            Explore streaks, peak hours, top words, emoji stats, response pace, and
            personalized awards.
          </Text>
        </Card>

        <Card variant="accent" interactive className="sm:col-span-2 lg:col-span-1">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
            <Upload className="h-5 w-5" />
          </div>
          <Text variant="h3" className="mb-2">
            Custom Date Range
          </Text>
          <Text variant="body-sm" tone="secondary">
            Identify yourself and filter any reporting window—defaulting to January 1,
            2026 when available.
          </Text>
        </Card>
      </section>
    </PageContainer>
  );
}
