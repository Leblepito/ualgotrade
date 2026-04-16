"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { fetchPexelsOne, type PexelsResult } from "@/lib/pexels";

interface PexelsImageProps {
  query: string;
  alt?: string;
  className?: string;
  aspect?: "video" | "square" | "landscape";
  fallbackGradient?: string;
  orientation?: "landscape" | "portrait" | "square";
  priority?: boolean;
  sizes?: string;
}

const ASPECT_CLASSES: Record<string, string> = {
  video: "aspect-video",
  square: "aspect-square",
  landscape: "aspect-[16/9]",
};

export function PexelsImage({
  query,
  alt,
  className = "",
  aspect = "landscape",
  fallbackGradient = "linear-gradient(135deg, #00f0ff08, #0080ff05)",
  orientation = "landscape",
  priority = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
}: PexelsImageProps) {
  const [result, setResult] = useState<PexelsResult | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchPexelsOne(query, "photos", orientation).then((r) => {
      if (!cancelled) setResult(r);
    });
    return () => { cancelled = true; };
  }, [query, orientation]);

  const showFallback = !result || error;

  return (
    <div
      className={`relative overflow-hidden rounded-xl ${ASPECT_CLASSES[aspect]} ${className}`}
      style={showFallback ? { background: fallbackGradient } : undefined}
    >
      {result && !error && (
        <Image
          src={result.url}
          alt={alt || result.alt || `Photo by ${result.photographer}`}
          fill
          className={`object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
          sizes={sizes}
          priority={priority}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
        />
      )}

      {/* Subtle dark overlay for text readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />

      {/* Attribution — visible on hover */}
      {result && !error && loaded && (
        <div className="absolute bottom-1 right-1.5 opacity-0 hover:opacity-100 transition-opacity duration-200 pointer-events-auto">
          <span className="text-[8px] text-white/40 bg-black/30 backdrop-blur-sm rounded px-1 py-0.5">
            {result.photographer} on Pexels
          </span>
        </div>
      )}

      {/* Fallback content */}
      {showFallback && (
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }} />
      )}
    </div>
  );
}
