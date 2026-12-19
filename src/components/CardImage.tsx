"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { useBackFace } from "@/hooks/use-back-face";

export interface CardBackFaceView {
  name: string;
  imageUrl: string;
}

export interface CardImageProps {
  /** Front picture; without one a placeholder with the name's initials shows. */
  src?: string | null;
  alt: string;
  /** Size and position of the picture box. */
  className?: string;
  /** Extra classes for the <img> itself (object position, hover zoom…). */
  imgClassName?: string;
  /** Used to find the back face of a flip card in the shared flip index. */
  cardSlug?: string | null;
  editionId?: string | null;
  /** A back face the caller already has; skips the lookup. */
  backFace?: CardBackFaceView | null;
  /** Small pictures (list thumbnails) get a smaller flip button. */
  compact?: boolean;
  /** Moves the flip button, e.g. above an overlay at the bottom of the picture. */
  flipButtonClassName?: string;
  /** Which side shows first; tests and print views can start on the back. */
  initialSide?: "front" | "back";
}

/**
 * The one card picture used across the site. Flip cards get a button to turn them over,
 * found from the shared flip index, so no view has to load back faces itself.
 */
export function CardImage({
  src,
  alt,
  className = "",
  imgClassName = "",
  cardSlug,
  editionId,
  backFace: givenBackFace,
  compact = false,
  flipButtonClassName,
  initialSide = "front",
}: CardImageProps) {
  const { t } = useTranslation();
  const backFace = useBackFace({ backFace: givenBackFace, editionId, imageUrl: src, cardSlug });
  const [showBack, setShowBack] = useState(initialSide === "back");
  const onBack = Boolean(showBack && backFace);
  const pictureUrl = onBack && backFace ? backFace.imageUrl : src;
  const pictureName = onBack && backFace ? backFace.name : alt;

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowBack((v) => !v);
  };

  const label = onBack ? t("common.flipCardShowFront") : t("common.flipCardShowBack", { name: backFace?.name ?? "" });

  return (
    <span className={cn("relative block overflow-hidden", className)}>
      {pictureUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pictureUrl} alt={pictureName} loading="lazy" className={cn("h-full w-full object-cover", imgClassName)} />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-[10px] font-medium text-slate-500">
          {alt.slice(0, 2).toUpperCase()}
        </span>
      )}
      {backFace && (
        <button
          type="button"
          onClick={toggle}
          // Keeps a parent row (search results, drag rows) from acting on the press.
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-pressed={onBack}
          aria-label={label}
          title={label}
          className={cn(
            "absolute z-10 inline-flex items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-cyan-200 shadow-md backdrop-blur-md transition-colors hover:border-cyan-400/60 hover:text-white",
            compact ? "bottom-0.5 right-0.5 h-4 w-4" : "bottom-2 right-2 h-7 w-7",
            flipButtonClassName
          )}
        >
          <RefreshCw className={compact ? "h-2.5 w-2.5" : "h-3.5 w-3.5"} />
        </button>
      )}
    </span>
  );
}
