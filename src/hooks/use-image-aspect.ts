"use client";

import { useCallback, useState } from "react";

/** Height / width of an <img>, read when it loads (or at once if the browser already has it cached). */
export function useImageAspect(fallback = 0.6) {
  const [aspect, setAspect] = useState(fallback);
  const read = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth) {
      const a = img.naturalHeight / img.naturalWidth;
      setAspect((old) => (Math.abs(old - a) > 1e-4 ? a : old));
    }
  }, []);
  return {
    aspect,
    imgProps: {
      ref: read,
      onLoad: (e: React.SyntheticEvent<HTMLImageElement>) =>
        read(e.currentTarget),
    },
  };
}
