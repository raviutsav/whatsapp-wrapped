import type { ReactNode } from 'react';
import { Lock, MessageCircle } from 'lucide-react';
import { Badge, Text } from '@/components/ui';
import { PageContainer } from './PageContainer';

export interface AppShellProps {
  children: ReactNode;
  onLogoClick?: () => void;
}

export function AppShell({ children, onLogoClick }: AppShellProps) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#0B141A] text-[#E9EDEF]">
      {/* Subtle ambient WhatsApp green glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 h-96 bg-[radial-gradient(ellipse_at_top,rgba(37,211,102,0.12),transparent_65%)]"
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[rgba(134,150,160,0.14)] bg-[#111B21]/85 backdrop-blur-md">
        <PageContainer className="flex h-14 sm:h-16 items-center justify-between gap-2">
          <button
            type="button"
            onClick={onLogoClick}
            aria-label="Go to WhatsApp Wrapped home"
            className="flex min-w-0 items-center gap-2.5 sm:gap-3 rounded-xl text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] cursor-pointer"
          >
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-[#0B141A] shadow-[0_0_20px_rgba(37,211,102,0.28)]">
              <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.25]" />
            </div>
            <div className="flex min-w-0 items-baseline gap-2">
              <Text as="span" variant="h3" className="truncate text-sm sm:text-lg">
                WhatsApp Wrapped
              </Text>
            </div>
          </button>

          <Badge
            tone="accent"
            icon={<Lock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
            className="shrink-0 whitespace-nowrap px-2.5 py-1 text-[11px] sm:px-3 sm:text-xs"
          >
            <span className="sm:hidden">100% Private</span>
            <span className="hidden sm:inline">100% Local &amp; Private</span>
          </Badge>
        </PageContainer>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-[rgba(134,150,160,0.14)] bg-[#111B21]/60 py-5 sm:py-6">
        <PageContainer className="flex flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <Text variant="caption" tone="secondary">
            Your chats never leave your device. Zero file uploads.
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
