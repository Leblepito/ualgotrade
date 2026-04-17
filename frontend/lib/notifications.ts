/* ------------------------------------------------------------------ */
/*  Browser Push Notification Utilities                                 */
/* ------------------------------------------------------------------ */

const NOTIF_PERM_KEY = "u2algo_notif_asked";

/**
 * Check if browser notifications are supported
 */
export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

/**
 * Get current permission status
 */
export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission;
}

/**
 * Request notification permission (only asks once)
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNotificationSupported()) return false;

  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;

  try {
    const result = await Notification.requestPermission();
    localStorage.setItem(NOTIF_PERM_KEY, "1");
    return result === "granted";
  } catch {
    return false;
  }
}

/**
 * Check if we've already asked for permission
 */
export function hasAskedPermission(): boolean {
  return localStorage.getItem(NOTIF_PERM_KEY) === "1";
}

/**
 * Send a browser notification
 */
export function sendNotification(
  title: string,
  options?: {
    body?: string;
    icon?: string;
    tag?: string;
    onClick?: () => void;
  }
): void {
  if (!isNotificationSupported()) return;
  if (Notification.permission !== "granted") return;

  try {
    const notif = new Notification(title, {
      body: options?.body,
      icon: options?.icon || "/brand/logo-mark.svg",
      tag: options?.tag,
      badge: "/brand/logo-mark.svg",
    });

    if (options?.onClick) {
      notif.onclick = () => {
        window.focus();
        options.onClick?.();
        notif.close();
      };
    }

    // Auto-close after 8 seconds
    setTimeout(() => notif.close(), 8000);
  } catch {
    // Notification failed — silently ignore
  }
}

/**
 * Send a signal notification
 */
export function notifySignal(signal: {
  symbol: string;
  direction: "LONG" | "SHORT";
  confidence: number;
  entry?: number;
}): void {
  const emoji = signal.direction === "LONG" ? "🟢" : "🔴";
  sendNotification(`${emoji} ${signal.symbol} ${signal.direction}`, {
    body: `Confidence: ${Math.round(signal.confidence * 100)}%${signal.entry ? ` | Entry: $${signal.entry.toLocaleString()}` : ""}`,
    tag: `signal-${signal.symbol}`,
    onClick: () => {
      window.location.href = "/signals";
    },
  });
}
