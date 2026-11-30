import type { ReactNode } from "react";

export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-[0.8125rem] text-danger">
      {message}
    </p>
  );
}

export function FieldLabel({
  htmlFor,
  hint,
  children,
}: {
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-1 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="font-medium">
        {children}
      </label>
      {hint && <span className="text-[0.8125rem] text-ink-muted">{hint}</span>}
    </div>
  );
}
