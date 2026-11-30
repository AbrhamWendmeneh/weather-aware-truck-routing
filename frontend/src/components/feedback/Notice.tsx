import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  danger: "border-danger bg-danger-tint text-danger",
  caution: "border-caution bg-caution-tint text-caution",
  good: "border-good bg-good-tint text-good",
  neutral: "border-line-strong bg-sunken text-ink",
} as const;

interface NoticeProps {
  tone: keyof typeof TONES;
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  /** "alert" interrupts screen readers; use it only for failures. */
  role?: "alert" | "status";
}

export function Notice({ tone, icon: Icon, title, children, actions, role }: NoticeProps) {
  return (
    <div
      role={role}
      className={`flex flex-wrap items-start gap-x-3 gap-y-2 rounded border-l-4 px-4 py-3 ${TONES[tone]}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-0.5 text-ink">{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}
