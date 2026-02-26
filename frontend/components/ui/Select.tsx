"use client";

import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectOptionGroup {
  label: string;
  options: SelectOption[];
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  label?: string;
  error?: string;
  helper?: string;
  options: (SelectOption | SelectOptionGroup)[];
  placeholder?: string;
  size?: "sm" | "md";
}

function isOptionGroup(opt: SelectOption | SelectOptionGroup): opt is SelectOptionGroup {
  return "options" in opt;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helper, options, placeholder, size = "md", className, id: externalId, ...props }, ref) => {
    const autoId = useId();
    const id = externalId || autoId;
    const errorId = `${id}-error`;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm font-medium text-[var(--u2-text-secondary)]">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={id}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              "w-full appearance-none rounded-xl border bg-white/5 text-[var(--u2-text-primary)] outline-none transition-all cursor-pointer",
              "border-[var(--u2-border-default)] focus:border-[var(--u2-primary-border)] focus:ring-1 focus:ring-cyan-500/20",
              error && "border-rose-500/50 focus:border-rose-500/50 focus:ring-rose-500/20",
              size === "sm" ? "px-3 py-2 pr-8 text-sm" : "px-4 py-3 pr-10 text-sm",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              className,
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((opt) =>
              isOptionGroup(opt) ? (
                <optgroup key={opt.label} label={opt.label}>
                  {opt.options.map((o) => (
                    <option key={o.value} value={o.value} disabled={o.disabled}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              ) : (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ),
            )}
          </select>
          <ChevronDown
            className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--u2-text-muted)] pointer-events-none"
            aria-hidden="true"
          />
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-xs text-rose-400">
            {error}
          </p>
        )}
        {!error && helper && (
          <p className="text-xs text-[var(--u2-text-muted)]">{helper}</p>
        )}
      </div>
    );
  },
);
Select.displayName = "Select";
