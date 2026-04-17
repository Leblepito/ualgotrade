"use client";

import { type ReactNode, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export type ModalSize = "sm" | "md" | "lg" | "full";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  size?: ModalSize;
  title?: string;
  description?: string;
  children: ReactNode;
  hideCloseButton?: boolean;
}

const sizeStyles: Record<ModalSize, string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  full: "sm:max-w-2xl",
};

export function Modal({
  open,
  onClose,
  size = "md",
  title,
  description,
  children,
  hideCloseButton,
}: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }} modal>
      <DialogContent
        showCloseButton={!hideCloseButton}
        className={cn(sizeStyles[size])}
      >
        {(title || description) && (
          <DialogHeader>
            {title && <DialogTitle>{title}</DialogTitle>}
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
        )}
        <div>{children}</div>
      </DialogContent>
    </Dialog>
  );
}

// ── Modal Footer helper ─────────────────────────────────
export function ModalFooter({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex items-center justify-end gap-3 pt-3", className)} {...props}>
      {children}
    </div>
  );
}
