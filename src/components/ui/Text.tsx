import type { ElementType, ReactNode } from 'react';

export type TextVariant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'body-sm'
  | 'caption'
  | 'overline';

export type TextTone = 'primary' | 'secondary' | 'muted' | 'accent';

export interface TextProps {
  as?: ElementType;
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
  children: ReactNode;
}

const variantClasses: Record<TextVariant, string> = {
  display: 'text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.08]',
  h1: 'text-3xl sm:text-4xl font-bold tracking-tight leading-tight',
  h2: 'text-2xl sm:text-3xl font-bold tracking-tight leading-snug',
  h3: 'text-lg sm:text-xl font-semibold tracking-tight leading-snug',
  body: 'text-base font-normal leading-relaxed',
  'body-sm': 'text-sm font-normal leading-relaxed',
  caption: 'text-xs font-medium leading-normal',
  overline: 'text-xs font-semibold uppercase tracking-[0.14em]',
};

const toneClasses: Record<TextTone, string> = {
  primary: 'text-[#E9EDEF]',
  secondary: 'text-[#8696A0]',
  muted: 'text-[#667781]',
  accent: 'text-[#25D366]',
};

const defaultElement: Record<TextVariant, ElementType> = {
  display: 'h1',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  body: 'p',
  'body-sm': 'p',
  caption: 'span',
  overline: 'span',
};

export function Text({
  as,
  variant = 'body',
  tone = 'primary',
  className = '',
  children,
}: TextProps) {
  const Component = as ?? defaultElement[variant];

  return (
    <Component className={`${variantClasses[variant]} ${toneClasses[tone]} ${className}`.trim()}>
      {children}
    </Component>
  );
}
