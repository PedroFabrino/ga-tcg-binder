import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import WantlistPrompt from "../WantlistPrompt";

vi.stubGlobal("React", React);

describe("WantlistPrompt", () => {
  it("offers any printing, this printing in each finish, and an always-use option", () => {
    const html = renderToStaticMarkup(
      <I18nProvider>
        <WantlistPrompt printingLabel="DOA #001" onChoose={() => {}} onCancel={() => {}} />
      </I18nProvider>
    );
    expect(html).toContain("DOA #001");
    expect(html).toContain("Any printing");
    expect(html).toContain("This printing · Normal");
    expect(html).toContain("This printing · Foil");
    expect(html).toContain("Always use this");
  });
});
