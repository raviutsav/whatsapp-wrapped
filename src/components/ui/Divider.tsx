export interface DividerProps {
  label?: string;
  className?: string;
}

export function Divider({ label, className = '' }: DividerProps) {
  if (!label) {
    return (
      <div
        role="separator"
        className={`h-px w-full bg-[rgba(134,150,160,0.16)] ${className}`.trim()}
      />
    );
  }

  return (
    <div role="separator" className={`flex items-center gap-3 ${className}`.trim()}>
      <div className="h-px flex-1 bg-[rgba(134,150,160,0.16)]" />
      <span className="text-xs font-medium text-[#8696A0]">{label}</span>
      <div className="h-px flex-1 bg-[rgba(134,150,160,0.16)]" />
    </div>
  );
}
