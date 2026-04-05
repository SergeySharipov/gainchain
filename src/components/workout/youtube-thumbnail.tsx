"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { TIMINGS } from "@/constants";

export function extractVideoId(
  thumbnailUrl: string | null | undefined,
): string | null {
  if (!thumbnailUrl) return null;
  const match = thumbnailUrl.match(/\/vi\/([^/]+)\//);
  return match ? match[1] : null;
}

export function YoutubeThumbnail({
  thumbnailUrl,
  alt,
  className,
  containerClassName,
  ringClassName,
  fallback = "🏋️",
  onImageClick,
}: {
  thumbnailUrl: string | null | undefined;
  alt: string;
  className?: string;
  containerClassName?: string;
  ringClassName?: string;
  fallback?: string;
  onImageClick?: () => void;
}) {
  const [frame, setFrame] = useState(1);

  const videoId = thumbnailUrl ? extractVideoId(thumbnailUrl) : null;

  useEffect(() => {
    if (!videoId) return;
    const interval = setInterval(() => {
      setFrame((f) => (f % TIMINGS.THUMBNAIL_FRAME_COUNT) + 1);
    }, TIMINGS.THUMBNAIL_ROTATION_MS);
    return () => clearInterval(interval);
  }, [videoId]);

  const wrapperClass = cn(
    containerClassName,
    ringClassName &&
      `ring-1 ring-offset-2 ring-offset-navy-card ${ringClassName}`,
  );

  if (!videoId) {
    return (
      <div className={wrapperClass}>
        <span>{fallback}</span>
      </div>
    );
  }

  return (
    <div
      className={wrapperClass}
      onClick={onImageClick ? (e) => { e.stopPropagation(); onImageClick(); } : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://img.youtube.com/vi/${videoId}/${frame}.jpg`}
        alt={alt}
        className={className}
      />
    </div>
  );
}
