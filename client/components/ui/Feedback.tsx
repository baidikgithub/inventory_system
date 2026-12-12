import type { ReactNode } from "react";
import { IconCheck, IconWarning, IconXmark } from "./Icons";

const tones = {
  slate: "bg-fill text-label-2",
  green: "bg-ios-green/15 text-ios-green",
  red: "bg-ios-red/15 text-ios-red",
  amber: "bg-ios-orange/15 text-ios-orange",
  blue: "bg-tint/15 text-tint",
  indigo: "bg-ios-indigo/15 text-ios-indigo",
} as const;

export type Tone = keyof typeof tones;

/** Capsule label. */
export function Badge({ tone = "slate", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

/** Inline banner. */
export function Alert({
  tone = "red",
  title,
  children,
  onDismiss,
}: {
  tone?: "red" | "green" | "amber";
  title?: string;
  children?: ReactNode;
  onDismiss?: () => void;
}) {
  const color = { red: "text-ios-red", green: "text-ios-green", amber: "text-ios-orange" }[tone];
  const Icon = tone === "green" ? IconCheck : IconWarning;
  return (
    <div
      role={tone === "red" ? "alert" : "status"}
      className="flex items-start gap-2 rounded-xl bg-surface px-3 py-2 text-[15px] animate-[ios-pop_200ms_ease-out]"
    >
      <span className={`mt-0.5 ${color}`}>
        <Icon size={18} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5 text-label-2" : ""}>{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-fill text-label-2"
          aria-label="Dismiss"
        >
          <IconXmark size={12} strokeWidth={2.6} />
        </button>
      )}
    </div>
  );
}

/** iOS activity indicator. */
export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-8 text-[13px] text-label-2" role="status">
      <svg width="24" height="24" viewBox="0 0 24 24" className="animate-spin [animation-duration:900ms]" aria-hidden>
        {Array.from({ length: 8 }).map((_, i) => (
          <line
            key={i}
            x1="12"
            y1="3"
            x2="12"
            y2="7"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity={0.25 + (i / 8) * 0.75}
            transform={`rotate(${i * 45} 12 12)`}
          />
        ))}
      </svg>
      {label}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-8 text-center">
      <p className="text-[17px] font-semibold text-label">{title}</p>
      {children && <div className="mt-1 text-[15px] text-label-2">{children}</div>}
    </div>
  );
}
