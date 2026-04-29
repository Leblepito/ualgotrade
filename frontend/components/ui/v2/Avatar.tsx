export interface AvatarProps {
  name?: string;
  size?: number;
  color?: string;
  src?: string;
  online?: boolean;
}

export function Avatar({ name = "U", size = 32, color = "#00f0ff", src, online }: AvatarProps) {
  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <span style={{
        width: size, height: size, borderRadius: 999,
        background: src ? "transparent" : `linear-gradient(135deg, ${color} 0%, ${color}88 100%)`,
        display: "grid", placeItems: "center",
        color: "#001018", fontWeight: 700,
        fontSize: size * 0.4,
        fontFamily: "var(--u2-font-display)",
        overflow: "hidden",
        border: "1px solid rgba(255,255,255,0.08)",
      }}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          name.slice(0, 2).toUpperCase()
        )}
      </span>
      {online != null && (
        <span style={{
          position: "absolute", bottom: 0, right: 0,
          width: size * 0.3, height: size * 0.3, borderRadius: 999,
          background: online ? "#00ff88" : "#64748b",
          border: "2px solid #0a0a1a",
        }} />
      )}
    </span>
  );
}
