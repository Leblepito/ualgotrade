"use client";
import { useState, useRef } from "react";

interface Props {
  onSubmit: (code: string) => Promise<void>;
  onBackupCode: () => void;
  error?: string;
}

export default function TwoFactorInput({ onSubmit, onBackupCode, error }: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return;
    setLoading(true);
    try { await onSubmit(code); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-sm mx-auto">
      <h2 className="text-xl font-semibold">İki Faktörlü Doğrulama</h2>
      <p className="text-sm text-gray-500">Authenticator uygulamanızdaki 6 haneli kodu girin.</p>
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        className="text-center text-2xl tracking-widest border rounded-lg p-3 font-mono"
        placeholder="000000"
        autoFocus
        autoComplete="one-time-code"
      />
      {error && <p className="text-red-500 text-sm">{error}</p>}
      <button type="submit" disabled={code.length !== 6 || loading} className="bg-blue-600 text-white rounded-lg p-3 disabled:opacity-50">
        {loading ? "Doğrulanıyor..." : "Doğrula"}
      </button>
      <button type="button" onClick={onBackupCode} className="text-sm text-blue-500 underline">
        Yedek kod kullan
      </button>
    </form>
  );
}
