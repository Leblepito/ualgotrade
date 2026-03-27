/**
 * Social share utilities — generate share URLs for game scores.
 */

const SITE_URL = typeof window !== "undefined"
  ? window.location.origin
  : "https://games.u2algo.com";

interface ShareData {
  game: string;
  score: number;
  maxScore?: number;
  path: string;
}

/** Generate a share text for the score */
function shareText(data: ShareData): string {
  const pct = data.maxScore ? Math.round((data.score / data.maxScore) * 100) : null;
  const pctStr = pct !== null ? ` (${pct}%)` : "";
  return `I scored ${data.score.toLocaleString()} points${pctStr} in ${data.game} on U2Algo! Can you beat me? 🎮`;
}

/** Generate deep link with score */
function deepLink(data: ShareData): string {
  return `${SITE_URL}${data.path}?score=${data.score}`;
}

/** Share to Twitter/X */
export function shareToTwitter(data: ShareData): void {
  const text = encodeURIComponent(shareText(data));
  const url = encodeURIComponent(deepLink(data));
  window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank", "width=550,height=420");
}

/** Share to Telegram */
export function shareToTelegram(data: ShareData): void {
  const text = encodeURIComponent(shareText(data));
  const url = encodeURIComponent(deepLink(data));
  window.open(`https://t.me/share/url?url=${url}&text=${text}`, "_blank", "width=550,height=420");
}

/** Copy share link to clipboard */
export async function copyShareLink(data: ShareData): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(`${shareText(data)}\n${deepLink(data)}`);
    return true;
  } catch {
    return false;
  }
}

/** Native Web Share API (mobile) */
export async function nativeShare(data: ShareData): Promise<boolean> {
  if (!navigator.share) return false;
  try {
    await navigator.share({
      title: `${data.game} Score`,
      text: shareText(data),
      url: deepLink(data),
    });
    return true;
  } catch {
    return false;
  }
}
