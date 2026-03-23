"use client";

import { useState } from "react";
import { postApi } from "@/lib/fetcher";

interface EmergencyStopProps {
  botId: string;
  onStopped: () => void;
}

export default function EmergencyStop({ botId, onStopped }: EmergencyStopProps) {
  const [showModal, setShowModal] = useState(false);
  const [stopping, setStopping] = useState(false);

  const handleStop = async () => {
    setStopping(true);
    try {
      await postApi(`/api/bot-deploy/bots/${botId}/stop`, {});
      onStopped();
    } catch {
      // Error handling
    } finally {
      setStopping(false);
      setShowModal(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-[#ff3366] text-white hover:bg-[#ff3366]/80 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
        </svg>
        EMERGENCY STOP
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="rounded-xl bg-slate-900 border border-[#ff3366]/30 p-6 max-w-md mx-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">Emergency Stop</h3>
            <p className="text-sm text-slate-400 mb-6">
              This will immediately stop the bot and close ALL open positions at market price. This action cannot be undone.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                disabled={stopping}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white border border-white/[0.06] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStop}
                disabled={stopping}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#ff3366] text-white hover:bg-[#ff3366]/80 transition-colors disabled:opacity-50"
              >
                {stopping ? "Stopping..." : "STOP NOW"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
