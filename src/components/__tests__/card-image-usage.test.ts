import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Card pictures go through CardImage so every view can flip flip cards. Raw <img> and
 * next/image are only allowed for pictures that are not a single card.
 */
const ALLOWED = new Set([
  "src/components/CardImage.tsx", // the shared card picture itself
  "src/components/CardHoverPreview.tsx", // the shared hover preview (shows both faces)
  "src/components/QrScanModal.tsx", // QR code
  "src/app/friends/page.tsx", // friend-code QR (its card grid uses CardImage)
  "src/app/scan/dashboard/page.tsx", // pairing QR and scanner debug frames
  "src/components/sets/SetGroupRow.tsx", // set banner art
  "src/components/sets/SetGroupCard.tsx", // set banner art
  "src/components/sets/SetChecklistHeader.tsx", // set banner art
]);

function tsxFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : tsxFiles(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

describe("card pictures", () => {
  it("are rendered with CardImage everywhere outside the allowed non-card pictures", () => {
    const root = process.cwd();
    const offenders = tsxFiles(path.join(root, "src"))
      .map((file) => path.relative(root, file).split(path.sep).join("/"))
      .filter((file) => !ALLOWED.has(file))
      .filter((file) => {
        const source = fs.readFileSync(path.join(root, file), "utf8");
        return /<img\b/.test(source) || /from "next\/image"/.test(source);
      });
    expect(offenders).toEqual([]);
  });
});
