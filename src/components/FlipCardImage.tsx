"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

export interface CardBackFaceView {
  name: string;
  imageUrl: string;
}

interface FlipCardImageProps {
  frontImageUrl: string;
  frontName: string;
  backFace?: CardBackFaceView | null;
  className?: string;
  /** Which side shows first; tests and print views can start on the back. */
  initialSide?: "front" | "back";
}

/**
 * A card picture that, for flip printings, carries a button to turn it over.
 * Cards without a back face render as a plain image.
 */
export function FlipCardImage({
  frontImageUrl,
  frontName,
  backFace,
  className = "",
  initialSide = "front",
}: FlipCardImageProps) {
  const { t } = useTranslation();
  const [showBack, setShowBack] = useState(initialSide === "back" && Boolean(backFace));
  const onBack = showBack && backFace;

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowBack((v) => !v);
  };

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={onBack ? backFace.imageUrl : frontImageUrl}
        alt={onBack ? backFace.name : frontName}
        className={className}
        loading="lazy"
      />
      {backFace && (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={showBack}
          aria-label={showBack ? t("common.flipCardShowFront") : t("common.flipCardShowBack", { name: backFace.name })}
          title={showBack ? t("common.flipCardShowFront") : t("common.flipCardShowBack", { name: backFace.name })}
          className="absolute bottom-12 right-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-cyan-200 shadow-md backdrop-blur-md transition-colors hover:border-cyan-400/60 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      )}
    </>
  );
}
