"use client";

import { useState, useEffect, useCallback, useRef } from "react";

// ============================================================
// TYPES
// ============================================================

interface BattleAnimationProps {
  action: {
    actor: "player" | "opponent";
    type: string;
    damage?: number;
    isCrit?: boolean;
    isDodged?: boolean;
    heal?: number;
  } | null;
  onComplete: () => void;
}

type ActiveAnimation = {
  id: string;
  type: string;
  actor: "player" | "opponent";
  text: string;
  color: string;
  fontSize: string;
  duration: number;
  screenFlash?: string;
  showSpeedLines?: boolean;
  skillName?: string;
  translateX?: boolean;
};

// ============================================================
// KEYFRAME STYLES (injected once)
// ============================================================

const KEYFRAMES = `
@keyframes arena-float-up {
  0% { transform: translateY(0) scale(1); opacity: 1; }
  60% { transform: translateY(-60px) scale(1.05); opacity: 0.9; }
  100% { transform: translateY(-100px) scale(0.9); opacity: 0; }
}
@keyframes arena-flash-border {
  0% { opacity: 0.8; }
  50% { opacity: 0.4; }
  100% { opacity: 0; }
}
@keyframes arena-pulse-scale {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; }
  30% { transform: translate(-50%, -50%) scale(1.2); opacity: 1; }
  60% { transform: translate(-50%, -50%) scale(1.0); opacity: 1; }
  100% { transform: translate(-50%, -50%) scale(1.0); opacity: 0; }
}
@keyframes arena-ko-slam {
  0% { transform: translate(-50%, -50%) scale(0.2) rotate(-10deg); opacity: 0; }
  20% { transform: translate(-50%, -50%) scale(1.5) rotate(5deg); opacity: 1; }
  40% { transform: translate(-50%, -50%) scale(1.0) rotate(-2deg); opacity: 1; }
  100% { transform: translate(-50%, -50%) scale(1.0) rotate(0deg); opacity: 1; }
}
@keyframes arena-whoosh {
  0% { transform: translateX(0); }
  30% { transform: translateX(40px); }
  70% { transform: translateX(-20px); }
  100% { transform: translateX(0); }
}
@keyframes arena-speed-line {
  0% { opacity: 0; transform: scaleX(0); }
  30% { opacity: 0.7; transform: scaleX(1); }
  100% { opacity: 0; transform: scaleX(1.5); }
}
@keyframes arena-skill-name {
  0% { transform: translateY(10px) scale(0.8); opacity: 0; }
  30% { transform: translateY(0) scale(1.1); opacity: 1; }
  70% { transform: translateY(0) scale(1.0); opacity: 1; }
  100% { transform: translateY(-20px) scale(0.9); opacity: 0; }
}
`;

// ============================================================
// COMPONENT
// ============================================================

export default function BattleAnimation({ action, onComplete }: BattleAnimationProps) {
  const [active, setActive] = useState<ActiveAnimation | null>(null);
  const completeCbRef = useRef(onComplete);
  // eslint-disable-next-line react-hooks/refs
  completeCbRef.current = onComplete;
  const prevActionRef = useRef<typeof action>(null);
  const stylesInjected = useRef(false);

  // Inject keyframes once
  useEffect(() => {
    if (stylesInjected.current) return;
    stylesInjected.current = true;
    const style = document.createElement("style");
    style.textContent = KEYFRAMES;
    document.head.appendChild(style);
    return () => { document.head.removeChild(style); };
  }, []);

  // Resolve animation from action
  const resolveAnimation = useCallback((a: NonNullable<typeof action>): ActiveAnimation => {
    const id = `${Date.now()}-${Math.random()}`;
    const base = { id, actor: a.actor };

    // K.O.
    if (a.type === "ko") {
      return {
        ...base,
        type: "ko",
        text: "K.O.!",
        color: "#ff3366",
        fontSize: "96px",
        duration: 2000,
      };
    }

    // Combo Fury
    if (a.type === "combo_fury") {
      return {
        ...base,
        type: "combo_fury",
        text: "COMBO FURY!",
        color: "#FFD700",
        fontSize: "64px",
        duration: 1500,
        showSpeedLines: true,
      };
    }

    // Dodge
    if (a.isDodged || a.type === "dodge") {
      return {
        ...base,
        type: "dodge",
        text: "DODGED!",
        color: "#00ff88",
        fontSize: "36px",
        duration: 800,
        translateX: true,
      };
    }

    // Defend / Block
    if (a.type === "defend" || a.type === "block") {
      return {
        ...base,
        type: "defend",
        text: "BLOCKED!",
        color: "#00f0ff",
        fontSize: "36px",
        duration: 900,
      };
    }

    // Heal
    if (a.heal && a.heal > 0) {
      return {
        ...base,
        type: "heal",
        text: `+${a.heal} HP`,
        color: "#00ff88",
        fontSize: "32px",
        duration: 900,
      };
    }

    // Critical hit
    if (a.isCrit && a.damage) {
      return {
        ...base,
        type: "critical",
        text: `CRITICAL! -${a.damage}`,
        color: "#ff3366",
        fontSize: "44px",
        duration: 1000,
        screenFlash: "#ff3366",
      };
    }

    // Regular attack
    if (a.damage && a.damage > 0) {
      return {
        ...base,
        type: "attack",
        text: `-${a.damage}`,
        color: "#ff3366",
        fontSize: "36px",
        duration: 800,
        skillName: a.type !== "attack" ? a.type : undefined,
      };
    }

    // Miss
    return {
      ...base,
      type: "miss",
      text: "MISS",
      color: "#6b7280",
      fontSize: "32px",
      duration: 700,
    };
  }, []);

  // Watch for action changes
  useEffect(() => {
    if (!action || action === prevActionRef.current) return;
    prevActionRef.current = action;

    const anim = resolveAnimation(action);
    setActive(anim);

    const timer = setTimeout(() => {
      setActive(null);
      completeCbRef.current();
    }, anim.duration);

    return () => clearTimeout(timer);
  }, [action, resolveAnimation]);

  if (!active) return null;

  // Determine target position (where the text appears)
  const isTargetPlayer = active.actor === "opponent"; // opponent attacks -> player takes damage
  const targetSide = active.type === "heal" ? (active.actor === "player" ? "left" : "right")
    : (isTargetPlayer ? "left" : "right");
  const xPos = targetSide === "left" ? "30%" : "70%";

  // Center effects (KO, combo fury)
  const isCenterEffect = active.type === "ko" || active.type === "combo_fury";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50"
      style={{ perspective: "800px" }}
    >
      {/* Screen border flash for critical */}
      {active.screenFlash && (
        <div
          className="absolute inset-0"
          style={{
            boxShadow: `inset 0 0 80px 20px ${active.screenFlash}`,
            animation: "arena-flash-border 200ms ease-out forwards",
          }}
        />
      )}

      {/* Speed lines for combo fury */}
      {active.showSpeedLines && (
        <>
          {[
            { top: 0, left: 0, rotate: "45deg", origin: "top left" },
            { top: 0, right: 0, rotate: "-45deg", origin: "top right" },
            { bottom: 0, left: 0, rotate: "-45deg", origin: "bottom left" },
            { bottom: 0, right: 0, rotate: "45deg", origin: "bottom right" },
          ].map((pos, i) => (
            <div
              key={i}
              className="absolute"
              style={{
                ...pos,
                width: "60%",
                height: "4px",
                background: `linear-gradient(90deg, #FFD700, transparent)`,
                transform: `rotate(${pos.rotate})`,
                transformOrigin: pos.origin,
                animation: `arena-speed-line ${active.duration}ms ease-out forwards`,
                animationDelay: `${i * 80}ms`,
              }}
            />
          ))}
        </>
      )}

      {/* Main text */}
      {isCenterEffect ? (
        <div
          className="absolute"
          style={{
            top: "50%",
            left: "50%",
            animation: active.type === "ko"
              ? `arena-ko-slam ${active.duration}ms ease-out forwards`
              : `arena-pulse-scale ${active.duration}ms ease-out forwards`,
          }}
        >
          <span
            style={{
              fontSize: active.fontSize,
              fontWeight: 900,
              fontFamily: "sans-serif",
              color: active.color,
              textShadow: `0 0 20px ${active.color}, 0 0 40px ${active.color}, 3px 3px 0 rgba(0,0,0,0.8)`,
              letterSpacing: "4px",
              whiteSpace: "nowrap",
            }}
          >
            {active.text}
          </span>
        </div>
      ) : (
        <div
          className="absolute"
          style={{
            left: xPos,
            top: "35%",
            transform: "translateX(-50%)",
            animation: active.translateX
              ? `arena-whoosh ${active.duration}ms ease-out forwards`
              : `arena-float-up ${active.duration}ms ease-out forwards`,
          }}
        >
          <span
            style={{
              fontSize: active.fontSize,
              fontWeight: 800,
              fontFamily: "sans-serif",
              color: active.color,
              textShadow: `0 0 12px ${active.color}, 2px 2px 0 rgba(0,0,0,0.9)`,
              whiteSpace: "nowrap",
            }}
          >
            {active.text}
          </span>
        </div>
      )}

      {/* Skill name label above actor */}
      {active.skillName && (
        <div
          className="absolute"
          style={{
            left: active.actor === "player" ? "30%" : "70%",
            top: "22%",
            transform: "translateX(-50%)",
            animation: `arena-skill-name ${active.duration}ms ease-out forwards`,
          }}
        >
          <span
            style={{
              fontSize: "20px",
              fontWeight: 700,
              fontFamily: "sans-serif",
              color: "#FFD700",
              textShadow: "0 0 10px rgba(255,215,0,0.6), 1px 1px 0 rgba(0,0,0,0.8)",
              textTransform: "capitalize",
              letterSpacing: "2px",
              whiteSpace: "nowrap",
            }}
          >
            {active.skillName.replace(/_/g, " ")}
          </span>
        </div>
      )}

      {/* Defend shield icon */}
      {active.type === "defend" && (
        <div
          className="absolute"
          style={{
            left: xPos,
            top: "45%",
            transform: "translateX(-50%)",
            animation: `arena-pulse-scale ${active.duration}ms ease-out forwards`,
          }}
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#00f0ff" strokeWidth="2.5">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </div>
      )}
    </div>
  );
}
