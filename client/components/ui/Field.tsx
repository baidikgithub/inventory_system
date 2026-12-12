import type { ReactNode } from "react";

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/** Label + control + footnote, in iOS form style. Pass `aria-invalid={!!error}` to the control. */
export function Field({ label, htmlFor, error, hint, required, className, children }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block px-1 text-[13px] font-medium text-label-2">
        {label}
        {required && <span className="ml-0.5 text-ios-red">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1 px-1 text-[12px] text-ios-red">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 px-1 text-[12px] text-label-2">{hint}</p>
      ) : null}
    </div>
  );
}

/** A white rounded group for form fields, like a grouped table section. */
export function FormSection({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h3 className="section-title">{title}</h3>}
      <div className="card space-y-3 p-3">{children}</div>
      {footer && <p className="mt-1.5 px-3 text-[13px] text-label-2">{footer}</p>}
    </section>
  );
}
