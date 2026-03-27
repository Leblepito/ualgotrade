/** Check if the browser supports WebGL */
export function detectWebGL(): { supported: boolean; version: number } {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, version: 0 };
  }

  const canvas = document.createElement("canvas");

  // Try WebGL2 first
  const gl2 = canvas.getContext("webgl2");
  if (gl2) return { supported: true, version: 2 };

  // Fall back to WebGL1
  const gl1 = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
  if (gl1) return { supported: true, version: 1 };

  return { supported: false, version: 0 };
}
