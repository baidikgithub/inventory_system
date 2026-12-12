"use client";

import { useEffect, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg" | "xl";
}

const widths = { md: "sm:max-w-xl", lg: "sm:max-w-4xl", xl: "sm:max-w-6xl" };

/**
 * iOS sheet: slides up from the bottom on phones (with a grabber), and appears as a centred
 * form sheet on larger screens. The nav bar has "Cancel" on the left like UIKit sheets.
 */
export function Modal({ open, title, onClose, children, size = "md" }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-3">
      <div
        className="absolute inset-0 bg-black/40 animate-[ios-fade_200ms_ease-out]"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[14px] bg-bg shadow-2xl
          animate-[ios-sheet-up_320ms_cubic-bezier(0.32,0.72,0,1)] sm:max-h-[88vh] sm:rounded-[14px]
          sm:animate-[ios-pop_220ms_cubic-bezier(0.32,0.72,0,1)] ${widths[size]}`}
      >
        <div className="mx-auto mt-1.5 h-[5px] w-9 shrink-0 rounded-full bg-label-3 sm:hidden" aria-hidden />
        <div className="glass hairline-b relative grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-2 py-2">
          <button type="button" onClick={onClose} className="btn btn-ghost justify-self-start">
            Cancel
          </button>
          <h2 className="max-w-[60vw] truncate px-2 text-center text-[17px] font-semibold">{title}</h2>
          <span />
        </div>
        <div className="overflow-y-auto px-3 py-3 sm:px-4">{children}</div>
      </div>
    </div>
  );
}
