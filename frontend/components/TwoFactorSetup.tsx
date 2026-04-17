"use client";
import { useState } from "react";
import { postJson } from "@/lib/auth";
import { QRCodeSVG } from "qrcode.react";

export default function TwoFactorSetup() {
  const [step, setStep] = useState<"idle" | "qr" | "verify" | "done">("idle");
  const [qrUri, setQrUri] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState("");

  const startSetup = async () => {
    const res = await postJson<{ qrCodeUri: string; secret: string }>("/api/auth/2fa/setup", {});
    setQrUri(res.qrCodeUri);
    setSecret(res.secret);
    setStep("qr");
  };

  const verifyCode = async () => {
    try {
      setError("");
      const res = await postJson<{ backupCodes: string[] }>("/api/auth/2fa/verify-setup", { code });
      setBackupCodes(res.backupCodes);
      setStep("done");
    } catch {
      setError("Geçersiz kod, tekrar deneyin.");
    }
  };

  const downloadBackupCodes = () => {
    const text = backupCodes.join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "u2algo-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (step === "idle") {
    return (
      <button onClick={startSetup} className="bg-blue-600 text-white rounded-lg px-4 py-2">
        2FA Etkinleştir
      </button>
    );
  }

  if (step === "qr") {
    return (
      <div className="flex flex-col gap-4 max-w-sm">
        <h3 className="text-lg font-semibold">QR Kodu Tarayın</h3>
        <p className="text-sm text-gray-500">Google Authenticator veya Authy ile tarayın:</p>
        <div className="p-4 bg-white rounded-lg border text-center flex justify-center">
          <QRCodeSVG value={qrUri} size={200} bgColor="transparent" fgColor="#ffffff" />
        </div>
        <p className="text-xs text-gray-400 break-all">Manuel giriş: {secret}</p>
        <input
          type="text" inputMode="numeric" maxLength={6} value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="text-center text-xl border rounded-lg p-3 font-mono"
          placeholder="6 haneli kod"
        />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button onClick={verifyCode} disabled={code.length !== 6} className="bg-blue-600 text-white rounded-lg p-3 disabled:opacity-50">
          Doğrula ve Etkinleştir
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-sm">
      <h3 className="text-lg font-semibold text-green-600">2FA Etkinleştirildi!</h3>
      <p className="text-sm">Yedek kodlarınızı güvenli bir yere kaydedin. Bu kodlar bir daha gösterilmeyecek.</p>
      <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg font-mono text-sm grid grid-cols-2 gap-2">
        {backupCodes.map((c, i) => <span key={i}>{c}</span>)}
      </div>
      <button onClick={downloadBackupCodes} className="bg-gray-200 dark:bg-gray-700 rounded-lg px-4 py-2">
        Kodları İndir
      </button>
    </div>
  );
}
