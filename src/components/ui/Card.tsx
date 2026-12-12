import type { HTMLAttributes, ReactNode } from 'react';

export type CardVariant = 'default' | 'secondary' | 'elevated' | 'accent';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  interactive?: boolean;
  children: ReactNode;
}

const variantStyles: Record<CardVariant, string> = {
  default: 'bg-[#202C33] border border-[rgba(134,150,160,0.16)]',
  secondary: 'bg-[#111B21] border border-[rgba(134,150,160,0.14)]',
  elevated:
    'bg-[#202C33] border border-[rgba(134,150,160,0.24)] shadow-[0_12px_36px_rgba(0,0,0,0.36)]',
  accent:
    'bg-gradient-to-br from-[#202C33] via-[#1B2A30] to-[#111B21] border border-[#25D366]/30 shadow-[0_0_36px_rgba(37,211,102,0.1)]',
};

const paddingStyles: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-7 sm:p-8',
};

export function Card({
  variant = 'default',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`rounded-[var(--radius-card)] transition-all duration-200 ${variantStyles[variant]} ${paddingStyles[padding]} ${
        interactive
          ? 'hover:-translate-y-0.5 hover:border-[rgba(37,211,102,0.35)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)]'
          : ''
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}
