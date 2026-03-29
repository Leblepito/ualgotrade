import type { Certificate } from "./certification";

/** Font stack with Turkish character support across platforms. */
const FONT_MAIN = "'Segoe UI', 'Inter', 'Roboto', 'Noto Sans', 'Helvetica Neue', sans-serif";
const FONT_MONO = "'Courier New', 'Consolas', monospace";

/** Draw text centered, auto-shrinking font if it exceeds maxWidth. */
function drawCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  baseFontSize: number,
  fontWeight: string,
  fontFamily: string,
  maxWidth: number,
) {
  let fontSize = baseFontSize;
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  while (ctx.measureText(text).width > maxWidth && fontSize > 10) {
    fontSize -= 1;
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y, maxWidth);
}

/**
 * Generate a certificate image as a downloadable PNG.
 * Uses Canvas API — works in all modern browsers.
 * A4 landscape aspect ratio (297mm x 210mm → 1190 x 842 px at 96dpi).
 */
export async function generateCertificateImage(cert: Certificate): Promise<Blob> {
  const W = 1190;
  const H = 842;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // ── Background ──
  // Dark gradient background (matches school theme)
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#0a0f1a");      // dark navy
  bgGrad.addColorStop(0.5, "#0f172a");    // slate-900
  bgGrad.addColorStop(1, "#0a0f1a");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // ── Border ──
  // Double border: outer cyan gradient, inner white/10
  ctx.strokeStyle = "#00f0ff";
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, W - 60, H - 60);

  // ── Corner decorations ──
  // Small cyan dots in corners
  ctx.fillStyle = "#00f0ff";
  const cornerOffset = 40;
  const dotR = 4;
  for (const [x, y] of [
    [cornerOffset, cornerOffset],
    [W - cornerOffset, cornerOffset],
    [cornerOffset, H - cornerOffset],
    [W - cornerOffset, H - cornerOffset],
  ] as [number, number][]) {
    ctx.beginPath();
    ctx.arc(x, y, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── U2Algo Logo text ──
  ctx.fillStyle = "#00f0ff";
  ctx.font = `bold 28px ${FONT_MAIN}`;
  ctx.textAlign = "center";
  ctx.fillText("U2ALGO", W / 2, 80);

  // ── "CERTIFICATE OF COMPLETION" ──
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = `600 14px ${FONT_MAIN}`;
  ctx.fillText("CERTIFICATE OF COMPLETION", W / 2, 120);

  // ── Horizontal divider ──
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(200, 145);
  ctx.lineTo(W - 200, 145);
  ctx.stroke();

  // ── "This certifies that" ──
  ctx.fillStyle = "#94a3b8"; // slate-400
  ctx.font = `16px ${FONT_MAIN}`;
  ctx.fillText("This certifies that", W / 2, 200);

  // ── Student Name (auto-shrink for long names) ──
  ctx.fillStyle = "#ffffff";
  drawCenteredText(ctx, cert.studentName || "Student", W / 2, 260, 42, "bold", FONT_MAIN, W - 120);

  // ── "has successfully completed" ──
  ctx.fillStyle = "#94a3b8";
  ctx.font = `16px ${FONT_MAIN}`;
  ctx.fillText("has successfully completed the course", W / 2, 310);

  // ── Module Name (auto-shrink for long module names) ──
  ctx.fillStyle = "#00f0ff";
  drawCenteredText(ctx, cert.moduleName, W / 2, 370, 36, "bold", FONT_MAIN, W - 160);

  // ── Level badge ──
  const levelColors: Record<string, string> = {
    beginner: "#00f0ff",
    intermediate: "#00ff88",
    advanced: "#a855f7",
  };
  ctx.fillStyle = levelColors[cert.level] ?? "#00f0ff";
  ctx.font = `bold 14px ${FONT_MAIN}`;
  ctx.fillText(`\u25cf ${cert.level.toUpperCase()} LEVEL`, W / 2, 410);

  // ── Score ──
  ctx.fillStyle = cert.score >= 90 ? "#00ff88" : cert.score >= 70 ? "#00f0ff" : "#ffaa00";
  ctx.font = `bold 24px ${FONT_MAIN}`;
  ctx.fillText(`Score: ${cert.score}%`, W / 2, 470);

  // ── Divider ──
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(300, 510);
  ctx.lineTo(W - 300, 510);
  ctx.stroke();

  // ── Date ──
  const dateStr = new Date(cert.earnedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  ctx.fillStyle = "#64748b"; // slate-500
  ctx.font = `14px ${FONT_MAIN}`;
  ctx.fillText(`Earned on ${dateStr}`, W / 2, 550);

  // ── Certificate ID ──
  ctx.fillStyle = "#475569"; // slate-600
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText(`Certificate ID: ${cert.id}`, W / 2, 580);

  // ── Footer ──
  ctx.fillStyle = "#334155"; // slate-700
  ctx.font = `11px ${FONT_MAIN}`;
  ctx.fillText("U2Algo School \u2014 AI-Powered Trading Education", W / 2, H - 60);
  ctx.fillText("u2algo.com/school", W / 2, H - 40);

  // ── Convert to Blob ──
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to create certificate image"));
      },
      "image/png",
      1.0,
    );
  });
}

/**
 * Download certificate as PNG file.
 */
export async function downloadCertificate(cert: Certificate): Promise<void> {
  const blob = await generateCertificateImage(cert);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `u2algo-certificate-${cert.moduleId}-${cert.id}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Open certificate in a new window for printing.
 */
export async function printCertificate(cert: Certificate): Promise<void> {
  const blob = await generateCertificateImage(cert);
  const url = URL.createObjectURL(blob);
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head><title>Certificate \u2014 ${cert.moduleName}</title>
    <style>
      body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #000; }
      img { max-width: 100%; height: auto; }
      @media print { body { background: #fff; } }
    </style>
    </head>
    <body>
      <img src="${url}" alt="Certificate for ${cert.moduleName}" onload="setTimeout(() => window.print(), 200)" />
    </body>
    </html>
  `);
  win.document.close();
}
