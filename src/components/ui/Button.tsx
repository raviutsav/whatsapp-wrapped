import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[#25D366] text-[#0B141A] font-semibold hover:bg-[#1EBE5D] active:scale-[0.99] shadow-[0_0_24px_rgba(37,211,102,0.22)]',
  secondary:
    'bg-[#202C33] text-[#E9EDEF] font-medium border border-[rgba(134,150,160,0.2)] hover:bg-[#2A3942] hover:border-[rgba(134,150,160,0.34)]',
  ghost:
    'bg-transparent text-[#E9EDEF] font-medium hover:bg-[#202C33]/70 text-[#8696A0] hover:text-[#E9EDEF]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-[var(--radius-control)] gap-1.5',
  md: 'h-11 px-5 text-sm rounded-[var(--radius-control)] gap-2',
  lg: 'h-12 px-6 text-base rounded-[var(--radius-pill)] gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  fullWidth = false,
  className = '',
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variantStyles[variant]} ${sizeStyles[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...props}
    >
      {leftIcon ? <span className="inline-flex shrink-0">{leftIcon}</span> : null}
      <span>{children}</span>
      {rightIcon ? <span className="inline-flex shrink-0">{rightIcon}</span> : null}
    </button>
  );
}
