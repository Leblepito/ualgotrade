"use client";

import { useEffect } from "react";

export default function BotError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error("Bot page error:", error); }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center max-w-md p-6">
        <h2 className="text-xl font-semibold mb-2">Bot sayfası yüklenemedi</h2>
        <p className="text-muted-foreground mb-4 text-sm">{error.message || "Beklenmeyen bir hata oluştu."}</p>
        <button onClick={reset} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm">
          Tekrar Dene
        </button>
      </div>
    </div>
  );
}
