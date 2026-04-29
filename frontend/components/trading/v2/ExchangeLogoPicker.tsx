"use client";

export interface Exchange {
  id: string;
  name: string;
  letter: string;
  color: string;
}

export interface ExchangeLogoPickerProps {
  value?: string;
  onChange?: (id: string) => void;
  exchanges?: Exchange[];
}

const DEFAULT_EXCHANGES: Exchange[] = [
  { id: "binance", name: "Binance", letter: "B", color: "#F0B90B" },
  { id: "bybit",   name: "Bybit",   letter: "Y", color: "#F7A600" },
  { id: "okx",     name: "OKX",     letter: "X", color: "#FFFFFF" },
  { id: "kraken",  name: "Kraken",  letter: "K", color: "#7C6DFA" },
];

export function ExchangeLogoPicker({
  value, onChange, exchanges = DEFAULT_EXCHANGES,
}: ExchangeLogoPickerProps) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: `repeat(${exchanges.length}, 1fr)`, gap: 8,
    }}>
      {exchanges.map((ex) => {
        const selected = ex.id === value;
        return (
          <button
            type="button"
            key={ex.id}
            onClick={() => onChange?.(ex.id)}
            style={{
              padding: 14, borderRadius: 12,
              background: selected ? `${ex.color}1f` : "rgba(255,255,255,0.03)",
              border: `1px solid ${selected ? `${ex.color}99` : "rgba(255,255,255,0.08)"}`,
              cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
              transition: "all 180ms",
              boxShadow: selected ? `0 0 18px ${ex.color}33` : "none",
            }}
          >
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: ex.color,
              display: "grid", placeItems: "center",
              fontFamily: "var(--u2-font-display)",
              fontWeight: 800, fontSize: 18, color: "#000",
            }}>
              {ex.letter}
            </div>
            <div style={{
              fontSize: 12,
              color: selected ? "#fff" : "#94a3b8",
              fontWeight: 600,
            }}>
              {ex.name}
            </div>
          </button>
        );
      })}
    </div>
  );
}
