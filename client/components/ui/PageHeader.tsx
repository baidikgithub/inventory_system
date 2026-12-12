import type { ReactNode } from "react";

/** iOS large title. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2 px-1">
      <div>
        <h1 className="text-[28px] leading-[34px] font-bold tracking-[0.01em]">{title}</h1>
        {description && <p className="mt-0.5 text-[15px] text-label-2">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
