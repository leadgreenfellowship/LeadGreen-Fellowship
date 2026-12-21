import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

const FIELD_BASE =
  "w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-transparent disabled:opacity-60 disabled:cursor-not-allowed";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="text-[13px] font-semibold text-[var(--text-primary)]"
        >
          {label}
          {props.required ? (
            <span className="ml-1 text-[#DC2626]" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <input
        id={id}
        className={`h-11 ${FIELD_BASE} ${
          error ? "border-[#DC2626]" : ""
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-[12px] font-medium text-[#DC2626] dark:text-[#FCA5A5]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--text-secondary)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Select({
  label,
  hint,
  error,
  id,
  className = "",
  children,
  ...props
}: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="text-[13px] font-semibold text-[var(--text-primary)]"
        >
          {label}
          {props.required ? (
            <span className="ml-1 text-[#DC2626]" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <select
        id={id}
        className={`h-11 ${FIELD_BASE} ${
          error ? "border-[#DC2626]" : ""
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="text-[12px] font-medium text-[#DC2626] dark:text-[#FCA5A5]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--text-secondary)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Textarea({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: TextareaProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="text-[13px] font-semibold text-[var(--text-primary)]"
        >
          {label}
          {props.required ? (
            <span className="ml-1 text-[#DC2626]" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <textarea
        id={id}
        className={`min-h-[112px] py-3 ${FIELD_BASE} ${
          error ? "border-[#DC2626]" : ""
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-[12px] font-medium text-[#DC2626] dark:text-[#FCA5A5]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--text-secondary)]">{hint}</p>
      ) : null}
    </div>
  );
}
