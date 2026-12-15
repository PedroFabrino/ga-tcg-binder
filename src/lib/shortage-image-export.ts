import type { AggregatedShortageCard, CardShortageDetail } from "@/services/shortage";

export type ExportDeckScope = "all" | "competitive";
export type ExportShortageType = "all" | "hard";

export interface ShortageExportCard {
  cardSlug: string;
  cardName: string;
  missing: number;
  imageUrl: string | null;
}

export const GRID_COLUMNS = 4;
export const GRID_ROWS = 4;
export const GRID_PAGE_SIZE = GRID_COLUMNS * GRID_ROWS;

/**
 * Selects and aggregates shortage cards across all decks (Decks-level export),
 * filtering by Deck Section scope (`all` vs `competitive`) and Shortage type (`all` vs `hard`).
 */
export function selectAggregatedShortageExportCards(
  cards: AggregatedShortageCard[],
  options: { deckScope: ExportDeckScope; shortageType: ExportShortageType }
): ShortageExportCard[] {
  const result: ShortageExportCard[] = [];

  for (const card of cards) {
    // Deduplicate deckRequirements by deckId (a card in Main + Sideboard has 2 rows for the same deck)
    const byDeck = new Map<string, { section: string; hardMissing: number; sharedMissing: number }>();
    for (const req of card.deckRequirements) {
      if (!byDeck.has(req.deckId)) {
        byDeck.set(req.deckId, {
          section: req.section || "4fun",
          hardMissing: req.hardMissing ?? 0,
          sharedMissing: req.sharedMissing ?? 0,
        });
      }
    }

    let missing = 0;
    for (const deck of byDeck.values()) {
      if (options.deckScope === "competitive" && deck.section !== "competitive") {
        continue;
      }
      missing += options.shortageType === "hard"
        ? deck.hardMissing
        : deck.hardMissing + deck.sharedMissing;
    }

    if (missing > 0) {
      result.push({
        cardSlug: card.cardSlug,
        cardName: card.cardName,
        missing,
        imageUrl: card.imageUrl || card.editions?.[0]?.imageUrl || null,
      });
    }
  }

  return result.sort((a, b) => b.missing - a.missing || a.cardName.localeCompare(b.cardName));
}

/**
 * Selects shortage cards for a single deck (Individual Deck-level export),
 * deduplicating across zones and filtering by Shortage type (`all` vs `hard`).
 */
export function selectDeckShortageExportCards(
  items: CardShortageDetail[],
  options: { shortageType: ExportShortageType }
): ShortageExportCard[] {
  const seenSlugs = new Set<string>();
  const result: ShortageExportCard[] = [];

  for (const item of items) {
    if (seenSlugs.has(item.cardSlug)) continue;
    seenSlugs.add(item.cardSlug);

    const missing =
      options.shortageType === "hard"
        ? (item.hardMissing ?? item.missingQuantity)
        : item.missingQuantity;

    if (missing > 0) {
      result.push({
        cardSlug: item.cardSlug,
        cardName: item.cardName,
        missing,
        imageUrl: item.imageUrl ?? null,
      });
    }
  }

  return result.sort((a, b) => b.missing - a.missing || a.cardName.localeCompare(b.cardName));
}

/**
 * Splits export cards into 4x4 grid pages (up to 16 cards per page).
 */
export function chunkIntoGridPages(
  cards: ShortageExportCard[],
  pageSize = GRID_PAGE_SIZE
): ShortageExportCard[][] {
  if (cards.length === 0) return [];
  const pages: ShortageExportCard[][] = [];
  for (let i = 0; i < cards.length; i += pageSize) {
    pages.push(cards.slice(i, i + pageSize));
  }
  return pages;
}

/**
 * Resolves a card image URL through the same-origin proxy when external,
 * preventing HTML5 canvas CORS tainting during PNG export.
 */
export function resolveExportImageSrc(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  if (imageUrl.startsWith("/") || imageUrl.startsWith("data:")) {
    return imageUrl;
  }
  return `/api/images/proxy?url=${encodeURIComponent(imageUrl)}`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCardPlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cardName: string
) {
  ctx.fillStyle = "#1e293b";
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fill();

  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const words = cardName.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > w - 28 && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = 24;
  const startY = y + h / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, x + w / 2, startY + idx * lineHeight);
  });
}

function drawQuantityBadge(
  ctx: CanvasRenderingContext2D,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  missing: number
) {
  const label = `x${missing}`;
  ctx.font = "800 28px system-ui, -apple-system, sans-serif";
  const textWidth = ctx.measureText(label).width;
  const padX = 14;
  const badgeW = Math.max(54, textWidth + padX * 2);
  const badgeH = 42;
  const margin = 10;
  const bx = cardX + cardW - badgeW - margin;
  const by = cardY + cardH - badgeH - margin;

  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  drawRoundedRect(ctx, bx, by, badgeW, badgeH, 10);
  ctx.fill();

  ctx.strokeStyle = "rgba(244, 63, 94, 0.85)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, bx + badgeW / 2, by + badgeH / 2 + 1);
  ctx.restore();
}

/**
 * Renders a single 4x4 grid page of shortage cards onto an HTML5 canvas and returns a PNG Blob.
 */
export async function renderShortageGridPageToPng(pageCards: ShortageExportCard[]): Promise<Blob> {
  const cardW = 252;
  const cardH = 352;
  const gap = 16;
  const padding = 24;

  const cols = GRID_COLUMNS;
  const rows = Math.min(GRID_ROWS, Math.max(1, Math.ceil(pageCards.length / cols)));

  const canvas = document.createElement("canvas");
  canvas.width = padding * 2 + cols * cardW + (cols - 1) * gap;
  canvas.height = padding * 2 + rows * cardH + (rows - 1) * gap;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context");
  }

  // Dark background
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Load all images in parallel
  const loadedImages = await Promise.all(
    pageCards.map((c) => {
      const src = resolveExportImageSrc(c.imageUrl);
      return src ? loadImage(src) : Promise.resolve(null);
    })
  );

  pageCards.forEach((card, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padding + col * (cardW + gap);
    const y = padding + row * (cardH + gap);
    const img = loadedImages[idx];

    ctx.save();
    drawRoundedRect(ctx, x, y, cardW, cardH, 12);
    ctx.clip();

    if (img) {
      ctx.drawImage(img, x, y, cardW, cardH);
    } else {
      drawCardPlaceholder(ctx, x, y, cardW, cardH, card.cardName);
    }
    ctx.restore();

    drawQuantityBadge(ctx, x, y, cardW, cardH, card.missing);
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to encode PNG blob"));
    }, "image/png");
  });
}
