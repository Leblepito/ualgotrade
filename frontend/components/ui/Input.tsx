"use client";

import { forwardRef, useState, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Eye, EyeOff } from "lucide-react";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  error?: string;
  helper?: string;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  size?: "sm" | "md";
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, iconLeft, iconRight, size = "md", className, type, id: externalId, ...props }, ref) => {
    const autoId = useId();
    const id = externalId || autoId;
    const errorId = `${id}-error`;
    const helperId = `${id}-helper`;
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === "password";

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm font-medium text-[var(--u2-text-secondary)]">
            {label}
          </label>
        )}
        <div className="relative">
          {iconLeft && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--u2-text-muted)]" aria-hidden="true">
              {iconLeft}
            </span>
          )}
          <input
            ref={ref}
            id={id}
            type={isPassword && showPassword ? "text" : type}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? errorId : helper ? helperId : undefined}
            className={cn(
              "w-full rounded-lg border bg-[var(--u2-surface-overlay)] text-[var(--u2-text-primary)] placeholder:text-[var(--u2-text-muted)] outline-none transition-all",
              "border-[var(--u2-border-default)] focus:border-[#00f0ff]/30 focus:ring-1 focus:ring-[#00f0ff]/20",
              error && "border-[#ff3366]/50 focus:border-[#ff3366]/50 focus:ring-[#ff3366]/20",
              size === "sm" ? "px-3 py-2 text-sm" : "px-4 py-3 text-sm",
              iconLeft && "pl-10",
              (iconRight || isPassword) && "pr-10",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              className,
            )}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--u2-text-muted)] hover:text-[var(--u2-text-secondary)] transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
          {!isPassword && iconRight && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--u2-text-muted)]" aria-hidden="true">
              {iconRight}
            </span>
          )}
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-xs text-[#ff3366]">
            {error}
          </p>
        )}
        {!error && helper && (
          <p id={helperId} className="text-xs text-[var(--u2-text-muted)]">
            {helper}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = "Input";
