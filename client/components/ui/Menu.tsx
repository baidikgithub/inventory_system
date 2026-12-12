"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { IconCheck, IconChevronUpDown } from "./Icons";

export interface MenuOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
}

/**
 * iOS pop-up button in a grouped list row: shows the current choice with ⌃⌄ chevrons and opens a
 * frosted pull-down menu (checkmark on the left, icon on the right, like UIMenu).
 */
export function PullDownMenu<T extends string>({
  label,
  value,
  options,
  onChange,
  leading,
  className = "",
}: {
  label: string;
  value: T;
  options: MenuOption<T>[];
  onChange: (v: T) => void;
  /** Optional icon tile shown at the start of the row. */
  leading?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const listId = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  // Close on outside click; focus the selected option when the menu opens.
  useEffect(() => {
    if (!open) return;
    items.current[Math.max(0, options.findIndex((o) => o.value === value))]?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, options, value]);

  function close(refocus = true) {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }

  function choose(v: T) {
    onChange(v);
    close();
  }

  function onListKey(e: KeyboardEvent) {
    const idx = items.current.findIndex((el) => el === document.activeElement);
    const move = (to: number) => {
      e.preventDefault();
      items.current[(to + options.length) % options.length]?.focus();
    };
    if (e.key === "ArrowDown") move(idx + 1);
    else if (e.key === "ArrowUp") move(idx - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(options.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") close(false);
  }

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="card flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors active:bg-fill/60"
      >
        {leading}
        <span className="flex-1 text-[17px]">{label}</span>
        <span className="flex items-center gap-1 text-[17px] text-label-2">
          {current.label}
          <IconChevronUpDown size={16} strokeWidth={2.2} />
        </span>
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          onKeyDown={onListKey}
          className="glass absolute top-full right-0 z-40 mt-1.5 w-[min(300px,100%)] origin-top-right overflow-hidden rounded-[13px]
            shadow-[0_10px_40px_rgba(0,0,0,0.18),0_0_0_0.5px_var(--ios-separator)] animate-[ios-pop_180ms_cubic-bezier(0.32,0.72,0,1)]"
        >
          {options.map((o, i) => {
            const selected = o.value === value;
            return (
              <button
                key={o.value}
                ref={(el) => {
                  items.current[i] = el;
                }}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => choose(o.value)}
                className={`flex w-full cursor-pointer items-center gap-2 py-2.5 pr-4 pl-2 text-left outline-none
                  hover:bg-fill focus-visible:bg-fill ${i ? "hairline-t" : ""}`}
              >
                <span className="flex w-5 shrink-0 justify-center text-label">
                  {selected && <IconCheck size={15} strokeWidth={2.6} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] leading-tight">{o.label}</span>
                  {o.description && <span className="block text-[13px] leading-tight text-label-2">{o.description}</span>}
                </span>
                {o.icon && <span className="shrink-0 text-label">{o.icon}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
