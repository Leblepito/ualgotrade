"use client";

import { useState, useEffect, useRef } from "react";
import { fetchPexelsOne, type PexelsResult } from "@/lib/pexels";

interface PexelsVideoProps {
  query: string;
  overlay?: boolean;
  children?: React.ReactNode;
  fallbackGradient?: string;
  className?: string;
}

export function PexelsVideo({
  query,
  overlay = true,
  children,
  fallbackGradient = "linear-gradient(135deg, #050520, #0a0a2a)",
  className = "",
}: PexelsVideoProps) {
  const [result, setResult] = useState<PexelsResult | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Detect mobile
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchPexelsOne(query, "videos", "landscape").then((r) => {
      if (!cancelled) setResult(r);
    });
    return () => { cancelled = true; };
  }, [query]);

  const showFallback = !result || error || (!result.videoUrl && !result.thumbnail);

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={showFallback ? { background: fallbackGradient } : undefined}
    >
      {/* Video (desktop) or Thumbnail (mobile) */}
      {result && !error && (
        <>
          {isMobile && result.thumbnail ? (
            // Mobile: static thumbnail
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${result.thumbnail})` }}
            />
          ) : result.videoUrl ? (
            // Desktop: autoplay video
            <video
              ref={videoRef}
              autoPlay
              muted
              loop
              playsInline
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${loaded ? "opacity-100" : "opacity-0"}`}
              onLoadedData={() => setLoaded(true)}
              onError={() => setError(true)}
            >
              <source src={result.videoUrl} type="video/mp4" />
            </video>
          ) : result.thumbnail ? (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${result.thumbnail})` }}
            />
          ) : null}
        </>
      )}

      {/* Dark overlay for content readability */}
      {overlay && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/70 pointer-events-none" />
      )}

      {/* Children (titles, CTAs) */}
      {children && (
        <div className="relative z-10">{children}</div>
      )}

      {/* Attribution */}
      {result && !error && (
        <div className="absolute bottom-1 right-2 z-10">
          <span className="text-[7px] text-white/20">
            {result.photographer} / Pexels
          </span>
        </div>
      )}

      {/* Fallback pattern */}
      {showFallback && (
        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }} />
      )}
    </div>
  );
}
