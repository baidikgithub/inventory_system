import { IconChevronLeft, IconChevronRight } from "./Icons";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const arrow =
    "flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-fill text-tint transition active:scale-95 disabled:pointer-events-none disabled:text-label-3";
  return (
    <div className="hairline-t flex items-center justify-between px-3 py-2 text-[13px] text-label-2">
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-2">
        <button className={arrow} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <IconChevronLeft size={16} strokeWidth={2.4} />
        </button>
        <span className="tabular-nums">
          {page} / {pages}
        </span>
        <button className={arrow} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <IconChevronRight size={16} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
