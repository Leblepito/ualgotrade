"use client";

import { useState } from "react";

interface TimeframeSelectorProps {
  currentInterval: string;
  onIntervalChange: (interval: string) => void;
}

const SUPPORTED_INTERVALS = [
  { id: "1m",  label: "1m"  },
  { id: "3m",  label: "3m"  },
  { id: "5m",  label: "5m"  },
  { id: "15m", label: "15m" },
  { id: "30m", label: "30m" },
  { id: "1h",  label: "1H"  },
  { id: "2h",  label: "2H"  },
  { id: "4h",  label: "4H"  },
  { id: "6h",  label: "6H"  },
  { id: "8h",  label: "8H"  },
  { id: "12h", label: "12H" },
  { id: "1d",  label: "1D"  },
  { id: "3d",  label: "3D"  },
  { id: "1w",  label: "1W"  },
  { id: "1M",  label: "1Mo" },
];

export const TimeframeSelector: React.FC<TimeframeSelectorProps> = ({
  currentInterval,
  onIntervalChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const active = SUPPORTED_INTERVALS.find((t) => t.id === currentInterval) ?? SUPPORTED_INTERVALS.find((t) => t.id === "1h") ?? SUPPORTED_INTERVALS[0];

  return (
    <div className="relative z-[100]">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 pl-4 pr-10 py-3 bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.06] rounded-2xl backdrop-blur-md transition-all duration-300 w-full sm:w-auto sm:min-w-[140px] group"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-[#0d1117] to-[#0d1117] flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-slate-500/10">
          TF
        </div>
        <div className="flex flex-col items-start">
          <span className="text-xs text-slate-400 font-medium tracking-wider">TIMEFRAME</span>
          <span className="text-sm font-bold text-slate-100">{active.label}</span>
        </div>

        <svg
          className={`absolute right-4 w-5 h-5 text-slate-400 transition-transform duration-300 ${
            isOpen ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-2 bg-[#0d1117]/90 backdrop-blur-xl border border-white/[0.06] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 p-1">
          {SUPPORTED_INTERVALS.map((tf) => (
            <button
              key={tf.id}
              onClick={() => {
                onIntervalChange(tf.id);
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all group ${
                currentInterval === tf.id
                  ? "bg-gradient-to-r from-[#00f0ff]/10 to-blue-500/10 border border-[#00f0ff]/20"
                  : "hover:bg-white/[0.02] border border-transparent"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm transition-colors ${
                  currentInterval === tf.id
                    ? "bg-[#00f0ff] text-white shadow-lg shadow-[#00f0ff]/30"
                    : "bg-[#0d1117] text-slate-400 group-hover:bg-[#0d1117] group-hover:text-white"
                }`}
              >
                {tf.label}
              </div>
              <div className="flex flex-col items-start">
                <span
                  className={`text-sm font-bold ${
                    currentInterval === tf.id ? "text-white" : "text-slate-400 group-hover:text-white"
                  }`}
                >
                  {tf.id}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
