import type { ReactNode } from 'react';

export type BadgeTone = 'accent' | 'neutral' | 'outline';

export interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

const toneStyles: Record<BadgeTone, string> = {
  accent: 'bg-[#25D366]/14 text-[#25D366] border border-[#25D366]/30',
  neutral: 'bg-[#202C33] text-[#E9EDEF] border border-[rgba(134,150,160,0.2)]',
  outline: 'bg-transparent text-[#8696A0] border border-[rgba(134,150,160,0.24)]',
};

export function Badge({ tone = 'neutral', icon, className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] px-3 py-1 text-xs font-medium tracking-wide ${toneStyles[tone]} ${className}`.trim()}
    >
      {icon ? <span className="inline-flex shrink-0">{icon}</span> : null}
      <span>{children}</span>
    </span>
  );
}
