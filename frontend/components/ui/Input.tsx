import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/cn"

// Extended props to support legacy label/size/error props from old API
interface InputProps extends Omit<React.ComponentProps<"input">, "size"> {
  label?: string
  size?: "sm" | "md" | "lg" | "default"
  error?: string
}

function Input({ className, type, label, size: _size, error, ...props }: InputProps) {
  const input = (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 py-2 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )

  // If legacy label/error props are present, wrap in a container
  if (label || error) {
    return (
      <div className="flex flex-col gap-1 w-full">
        {label && (
          <label className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">{label}</label>
        )}
        {input}
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>
    )
  }

  return input
}

export { Input }
