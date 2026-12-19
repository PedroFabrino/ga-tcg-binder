import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import type { DraftCard } from "@/lib/deck-draft";
import { DeckEditor } from "../DeckEditor";
import { DeckEditorFooter } from "../DeckEditorFooter";

vi.stubGlobal("React", React);

function card(overrides: Partial<DraftCard>): DraftCard {
  return { cardSlug: "fireball", cardName: "Fireball", zone: "main", quantity: 4, type: "ACTION", ...overrides };
}

function renderEditor(cards: DraftCard[]) {
  return renderToStaticMarkup(
    <I18nProvider>
      <DeckEditor deckId="d1" initialCards={cards} baseVersion={3} onSaved={() => {}} onClose={() => {}} />
    </I18nProvider>
  );
}

describe("DeckEditor", () => {
  it("shows all three zones with their cards, including the Sideboard", () => {
    const html = renderEditor([
      card({}),
      card({ cardSlug: "guo-jia", cardName: "Guo Jia", zone: "material", quantity: 1, type: "CHAMPION", level: 0 }),
      card({ cardSlug: "frostbite", cardName: "Frostbite", zone: "side", quantity: 2 }),
    ]);
    expect(html).toContain("Fireball");
    expect(html).toContain("Guo Jia");
    expect(html).toContain("Frostbite");
    expect(html).toContain("Sideboard");
    expect(html).toContain('role="combobox"');
  });

  it("warns when the Main Deck is under 60 cards", () => {
    const html = renderEditor([card({})]);
    expect(html).toMatch(/60/);
    expect(html).toContain("text-amber-300");
  });

  it("disables the add button once a Main Deck card has 4 copies", () => {
    const html = renderEditor([card({ quantity: 4 })]);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="[^"]*Fireball/);
  });
});

describe("DeckEditorFooter", () => {
  const noop = () => {};
  const base = { saving: false, warnings: [], error: null, onSave: noop, onDiscard: noop, onDone: noop, onReload: noop, onOverwrite: noop };

  it("offers Save and Discard only when there are unsaved changes", () => {
    const clean = renderToStaticMarkup(<I18nProvider><DeckEditorFooter {...base} dirty={false} conflict={false} /></I18nProvider>);
    const dirty = renderToStaticMarkup(<I18nProvider><DeckEditorFooter {...base} dirty conflict={false} /></I18nProvider>);
    expect(clean).toContain("Done");
    expect(clean).not.toContain("Discard");
    expect(dirty).toContain("Discard");
    expect(dirty).toContain("Save");
  });

  it("shows the reload and overwrite choices on a conflict", () => {
    const html = renderToStaticMarkup(<I18nProvider><DeckEditorFooter {...base} dirty conflict /></I18nProvider>);
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/Reload/i);
    expect(html).toMatch(/Overwrite|Save mine/i);
  });
});
