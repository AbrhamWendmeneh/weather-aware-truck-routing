interface SegmentedControlProps<T extends string | number> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className = "",
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid auto-cols-fr grid-flow-col gap-0.5 rounded border border-line bg-canvas p-0.5 ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className="h-8 rounded-[3px] px-3 text-[0.8125rem] font-medium whitespace-nowrap text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-55 aria-pressed:bg-surface aria-pressed:text-brand aria-pressed:shadow-raised"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
