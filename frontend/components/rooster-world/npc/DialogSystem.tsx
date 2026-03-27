"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { getNPCById } from "@/lib/rooster-world/npcs";
import type { DialogChoice, DialogNode } from "@/lib/rooster-world/npcs";

// -------------------------------------------------------
// Props
// -------------------------------------------------------
interface DialogSystemProps {
  npcId: string;
  onClose: () => void;
  onAction: (action: "shop" | "train" | "heal" | "arena") => void;
}

// -------------------------------------------------------
// Typewriter hook
// -------------------------------------------------------
function useTypewriter(text: string, speed = 30): { displayedText: string; isTyping: boolean } {
  const [displayedText, setDisplayedText] = useState("");
  const [isTyping, setIsTyping] = useState(true);
  const indexRef = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDisplayedText("");
    indexRef.current = 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsTyping(true);

    const interval = setInterval(() => {
      indexRef.current += 1;
      if (indexRef.current >= text.length) {
        setDisplayedText(text);
        setIsTyping(false);
        clearInterval(interval);
      } else {
        setDisplayedText(text.slice(0, indexRef.current));
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed]);

  return { displayedText, isTyping };
}

// -------------------------------------------------------
// Component
// -------------------------------------------------------
export function DialogSystem({ npcId, onClose, onAction }: DialogSystemProps) {
  const npc = getNPCById(npcId);
  const [currentNodeId, setCurrentNodeId] = useState("root");

  // dialogTree is DialogNode[] — build a lookup map for O(1) access
  const dialogTree = useMemo<Record<string, DialogNode>>(() => {
    const tree: Record<string, DialogNode> = {};
    for (const node of npc?.dialogTree ?? []) {
      tree[node.id] = node;
    }
    return tree;
  }, [npc]);

  const currentNode = dialogTree[currentNodeId];
  const nodeText = currentNode?.text ?? "...";
  const choices = currentNode?.choices ?? [];

  const { displayedText, isTyping } = useTypewriter(nodeText, 30);

  const bodyColor = npc?.bodyColor ?? "#888888";
  const accentColor = npc?.accentColor ?? "#FFD700";
  const npcName = npc?.name ?? "NPC";
  const npcTitle = npc?.title ?? "";

  const handleChoice = useCallback(
    (choice: DialogChoice) => {
      // "close" action ends the conversation
      if (choice.action === "close") {
        onClose();
        return;
      }
      // Dispatch game actions (shop, train, heal, arena)
      if (choice.action) {
        onAction(choice.action as "shop" | "train" | "heal" | "arena");
        return;
      }
      // Navigate to next dialog node
      if (choice.nextNodeId !== null && choice.nextNodeId !== undefined) {
        setCurrentNodeId(choice.nextNodeId);
        return;
      }
      // Fallback: no nextNodeId and no action — close
      onClose();
    },
    [onAction, onClose],
  );

  // Keyboard: ESC to close, number keys for choices
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= choices.length && !isTyping) {
        handleChoice(choices[num - 1]);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [choices, isTyping, onClose, handleChoice]);

  if (!npc) return null;

  return (
    <div className="pointer-events-auto fixed inset-x-0 bottom-0 z-50" style={{ height: "30%" }}>
      {/* Glass panel */}
      <div
        className="flex h-full flex-col rounded-t-2xl border-t border-white/10 bg-black/80 backdrop-blur-xl"
        style={{ minHeight: 200 }}
      >
        <div className="flex flex-1 overflow-hidden">
          {/* ----- Left: NPC portrait ----- */}
          <div className="flex w-1/4 min-w-[120px] flex-col items-center justify-center gap-2 border-r border-white/[0.06] px-4 py-4">
            {/* Colored circle portrait */}
            <div
              className="flex h-[60px] w-[60px] items-center justify-center rounded-full shadow-lg"
              style={{
                background: `radial-gradient(circle at 35% 35%, ${accentColor}44, ${bodyColor})`,
                border: `2px solid ${accentColor}66`,
              }}
            >
              <span className="text-2xl select-none">
                {npc.shopType === "accessory" || npc.shopType === "spur" || npc.shopType === "food"
                  ? "\uD83D\uDCB0"
                  : npc.shopType === "training" || npc.shopType === "skill"
                    ? "\u2694\uFE0F"
                    : npc.shopType === "healing"
                      ? "\uD83C\uDF3F"
                      : npc.shopType === "arena"
                        ? "\uD83C\uDFC6"
                        : "\u2728"}
              </span>
            </div>
            <div className="text-center">
              <p className="text-sm font-bold text-white leading-tight">{npcName}</p>
              <p className="text-[10px] text-slate-500 leading-tight">{npcTitle}</p>
            </div>
          </div>

          {/* ----- Right: Dialog area ----- */}
          <div className="flex flex-1 flex-col px-5 py-4">
            {/* Dialog text */}
            <div className="mb-3 flex-1 overflow-y-auto">
              <p className="text-sm leading-relaxed text-slate-200">
                {displayedText}
                {isTyping && (
                  <span className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-slate-400" />
                )}
              </p>
            </div>

            {/* Choice buttons */}
            <div className="flex flex-wrap gap-2 pb-1">
              {choices.map((choice, idx) => (
                <button
                  key={`${currentNodeId}-${idx}`}
                  onClick={() => handleChoice(choice)}
                  disabled={isTyping}
                  className="group relative rounded-xl border px-4 py-2 text-xs font-semibold transition-all duration-200 disabled:opacity-40"
                  style={{
                    borderColor: isTyping ? "rgba(255,255,255,0.06)" : `${accentColor}55`,
                    color: isTyping ? "#64748b" : "#FFD700",
                    background: isTyping ? "rgba(255,255,255,0.02)" : "rgba(255,215,0,0.05)",
                  }}
                  onMouseEnter={(e) => {
                    if (!isTyping) {
                      e.currentTarget.style.borderColor = `${accentColor}aa`;
                      e.currentTarget.style.background = "rgba(255,215,0,0.12)";
                      e.currentTarget.style.boxShadow = `0 0 12px ${accentColor}33`;
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = `${accentColor}55`;
                    e.currentTarget.style.background = "rgba(255,215,0,0.05)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <span className="mr-1.5 text-[10px] text-slate-600">{idx + 1}</span>
                  {choice.text}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
