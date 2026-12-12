import type { ReactNode } from 'react';

export interface PageContainerProps {
  size?: 'narrow' | 'default' | 'wide';
  className?: string;
  children: ReactNode;
}

const maxWidths = {
  narrow: 'max-w-3xl',
  default: 'max-w-5xl',
  wide: 'max-w-6xl',
} as const;

export function PageContainer({
  size = 'default',
  className = '',
  children,
}: PageContainerProps) {
  return (
    <div className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${maxWidths[size]} ${className}`.trim()}>
      {children}
    </div>
  );
}
