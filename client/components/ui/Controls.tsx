"use client";

import type { ReactNode } from "react";
import { IconSearch, IconXmark } from "./Icons";

/** iOS segmented control. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex rounded-[9px] bg-fill p-0.5 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded-[7px] px-3 py-1 text-[13px] transition-all ${
              active
                ? "bg-surface font-semibold text-label shadow-[0_3px_8px_rgba(0,0,0,0.12),0_3px_1px_rgba(0,0,0,0.04)] dark:bg-fill-2"
                : "font-medium text-label hover:opacity-70"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** iOS switch. */
export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
      <span>
        <span className="block text-[15px]">{label}</span>
        {description && <span className="block text-[13px] text-label-2">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full transition-colors duration-200 ${
          checked ? "bg-ios-green" : "bg-fill-2"
        }`}
      >
        <span
          className={`absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_3px_1px_rgba(0,0,0,0.06)] transition-transform duration-200 ${
            checked ? "translate-x-5" : ""
          }`}
        />
      </button>
    </label>
  );
}

/** iOS search field with magnifier and clear button. */
export function SearchField({
  value,
  onChange,
  placeholder = "Search",
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-label-2" />
      <input
        type="search"
        className="input pl-8 [&::-webkit-search-cancel-button]:hidden"
        placeholder={placeholder}
        value={value}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute top-1/2 right-2 flex h-4 w-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-label-3 text-surface"
        >
          <IconXmark size={10} strokeWidth={3} />
        </button>
      )}
    </div>
  );
}

/** Rounded-square coloured icon, like iOS Settings rows. */
export function IconTile({ color, children, size = 30 }: { color: string; children: ReactNode; size?: number }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[8px] text-white ${color}`}
      style={{ width: size, height: size }}
    >
      {children}
    </span>
  );
}
