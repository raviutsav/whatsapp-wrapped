import type { ReactNode } from 'react';
import { Lock, MessageCircle } from 'lucide-react';
import { Badge, Text } from '@/components/ui';
import { PageContainer } from './PageContainer';

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#0B141A] text-[#E9EDEF]">
      {/* Subtle ambient WhatsApp green glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 h-96 bg-[radial-gradient(ellipse_at_top,rgba(37,211,102,0.12),transparent_65%)]"
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[rgba(134,150,160,0.14)] bg-[#111B21]/85 backdrop-blur-md">
        <PageContainer className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366] text-[#0B141A] shadow-[0_0_20px_rgba(37,211,102,0.28)]">
              <MessageCircle className="h-5 w-5 stroke-[2.25]" />
            </div>
            <div className="flex items-baseline gap-2">
              <Text as="span" variant="h3" className="text-base sm:text-lg">
                WhatsApp Wrapped
              </Text>
            </div>
          </div>

          <Badge tone="accent" icon={<Lock className="h-3.5 w-3.5" />}>
            100% Local &amp; Private
          </Badge>
        </PageContainer>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-[rgba(134,150,160,0.14)] bg-[#111B21]/60 py-6">
        <PageContainer className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <Text variant="caption" tone="secondary">
            Your chats never leave your device. Zero uploads, zero tracking.
          </Text>
          <div className="flex items-center gap-3 text-xs text-[#667781]">
            <span>WhatsApp Wrapped &middot; Browser-Only Processing</span>
            <span aria-hidden="true">&middot;</span>
            <a
              href="https://github.com/raviutsav/whatsapp-wrapped"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#8696A0] transition-colors hover:text-[#25D366]"
            >
              GitHub
            </a>
          </div>
        </PageContainer>
      </footer>
    </div>
  );
}
