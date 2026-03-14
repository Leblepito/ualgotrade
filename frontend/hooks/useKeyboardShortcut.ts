"use client";

import { useEffect, useCallback, useRef } from "react";

type ModifierKey = "ctrl" | "shift" | "alt" | "meta";

interface ShortcutOptions {
  /** Key to listen for (e.g. "k", "Escape", "/", "1") */
  key: string;
  /** Modifier keys required */
  modifiers?: ModifierKey[];
  /** Callback when shortcut is triggered */
  handler: (e: KeyboardEvent) => void;
  /** Whether the shortcut is currently enabled (default: true) */
  enabled?: boolean;
  /** Prevent default browser behavior (default: true) */
  preventDefault?: boolean;
}

/**
 * Hook for registering keyboard shortcuts.
 * Automatically ignores shortcuts when focus is inside form elements.
 *
 * @example
 * useKeyboardShortcut({ key: "Escape", handler: () => setOpen(false) });
 * useKeyboardShortcut({ key: "k", modifiers: ["ctrl"], handler: openSearch });
 */
export function useKeyboardShortcut({
  key,
  modifiers = [],
  handler,
  enabled = true,
  preventDefault = true,
}: ShortcutOptions) {
  const handlerRef = useRef(handler);
  // eslint-disable-next-line react-hooks/refs
  handlerRef.current = handler;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore when typing in form elements
      const target = e.target as HTMLElement;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
        // Allow Escape even in form elements
        if (key !== "Escape") return;
      }

      const keyMatch = e.key.toLowerCase() === key.toLowerCase() || e.code.toLowerCase() === key.toLowerCase();
      if (!keyMatch) return;

      const ctrlRequired = modifiers.includes("ctrl");
      const shiftRequired = modifiers.includes("shift");
      const altRequired = modifiers.includes("alt");
      const metaRequired = modifiers.includes("meta");

      if (ctrlRequired !== (e.ctrlKey || e.metaKey)) return;
      if (shiftRequired !== e.shiftKey) return;
      if (altRequired !== e.altKey) return;
      if (metaRequired !== e.metaKey) return;

      // Don't trigger if extra modifiers are pressed (unless required)
      if (!ctrlRequired && (e.ctrlKey || e.metaKey)) return;
      if (!altRequired && e.altKey) return;

      if (preventDefault) e.preventDefault();
      handlerRef.current(e);
    },
    [key, modifiers, preventDefault],
  );

  useEffect(() => {
    if (!enabled) return;
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enabled, handleKeyDown]);
}

/**
 * Register multiple keyboard shortcuts at once.
 */
export function useKeyboardShortcuts(shortcuts: ShortcutOptions[]) {
  const shortcutsRef = useRef(shortcuts);
  // eslint-disable-next-line react-hooks/refs
  shortcutsRef.current = shortcuts;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const tag = target.tagName;
      const inForm = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;

      for (const shortcut of shortcutsRef.current) {
        if (shortcut.enabled === false) continue;

        if (inForm && shortcut.key !== "Escape") continue;

        const keyMatch =
          e.key.toLowerCase() === shortcut.key.toLowerCase() ||
          e.code.toLowerCase() === shortcut.key.toLowerCase();
        if (!keyMatch) continue;

        const mods = shortcut.modifiers || [];
        const ctrlRequired = mods.includes("ctrl");
        const shiftRequired = mods.includes("shift");
        const altRequired = mods.includes("alt");
        const metaRequired = mods.includes("meta");

        if (ctrlRequired !== (e.ctrlKey || e.metaKey)) continue;
        if (shiftRequired !== e.shiftKey) continue;
        if (altRequired !== e.altKey) continue;
        if (metaRequired !== e.metaKey) continue;
        if (!ctrlRequired && (e.ctrlKey || e.metaKey)) continue;
        if (!altRequired && e.altKey) continue;

        if (shortcut.preventDefault !== false) e.preventDefault();
        shortcut.handler(e);
        return;
      }
    };

    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);
}
