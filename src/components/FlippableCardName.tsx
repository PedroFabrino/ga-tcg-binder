"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { CardPreviewTrigger } from "@/components/CardHoverPreview";
import type { CardBackFaceView } from "@/components/CardImage";
import { useBackFace } from "@/hooks/use-back-face";
import { useTranslation } from "@/lib/i18n";

interface FlippableCardNameProps {
  name: string;
  slug: string;
  imageUrl?: string | null;
  backFace?: CardBackFaceView | null;
  element?: string | null;
  className?: string;
  /** Which side shows first; tests can start on the back. */
  initialSide?: "front" | "back";
}

/**
 * The one card name used in list rows across the site, with its hover preview. Flip cards
 * (found in the shared flip index) get a button that turns the row over: the back face's
 * name shows and the preview leads with the back picture.
 */
export function FlippableCardName({
  name,
  slug,
  imageUrl,
  backFace: givenBackFace,
  element,
  className = "",
  initialSide = "front",
}: FlippableCardNameProps) {
  const { t } = useTranslation();
  const backFace = useBackFace({ backFace: givenBackFace, imageUrl, cardSlug: slug });
  const [showBack, setShowBack] = useState(initialSide === "back" && Boolean(backFace));
  const onBack = Boolean(showBack && backFace);

  return (
    <span className={`flex min-w-0 items-center gap-1.5 ${className}`}>
      <CardPreviewTrigger
        name={onBack && backFace ? backFace.name : name}
        slug={slug}
        imageUrl={onBack && backFace ? backFace.imageUrl : imageUrl}
        backImageUrl={onBack ? imageUrl : backFace?.imageUrl}
        element={element}
        className="min-w-0 flex-1"
      >
        <span className={`block truncate transition-colors hover:text-cyan-300 cursor-pointer ${onBack ? "italic text-cyan-200" : "text-slate-200"}`}>
          {onBack && backFace ? backFace.name : name}
        </span>
      </CardPreviewTrigger>
      {backFace && (
        <button
          type="button"
          onClick={() => setShowBack((v) => !v)}
          aria-pressed={onBack}
          aria-label={onBack ? t("common.flipCardShowFront") : t("common.flipCardShowBack", { name: backFace.name })}
          title={onBack ? name : backFace.name}
          className={`shrink-0 rounded p-0.5 transition-colors hover:bg-white/[0.08] ${onBack ? "text-cyan-200" : "text-cyan-300/70 hover:text-cyan-200"}`}
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
