import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { NativeSelect } from "@/components/ui/input";
import { FlippableCardName } from "../FlippableCardName";

vi.stubGlobal("React", React);

const back = { name: "Seiryuu, Azure Dragon", imageUrl: "https://x/back.jpg" };

function render(node: React.ReactNode) {
  return renderToStaticMarkup(<I18nProvider>{node}</I18nProvider>);
}

describe("FlippableCardName", () => {
  it("shows the front name and a flip button for flip cards", () => {
    const html = render(<FlippableCardName name="Fabled Azurite Fatestone" slug="f" imageUrl="https://x/front.jpg" backFace={back} />);
    expect(html).toContain("Fabled Azurite Fatestone");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('title="Seiryuu, Azure Dragon"');
  });

  it("shows the back face name when turned over", () => {
    const html = render(<FlippableCardName name="Fabled Azurite Fatestone" slug="f" backFace={back} initialSide="back" />);
    expect(html).toContain(">Seiryuu, Azure Dragon<");
    expect(html).toContain('aria-pressed="true"');
  });

  it("has no flip button for single-faced cards", () => {
    const html = render(<FlippableCardName name="Fireball" slug="fireball" />);
    expect(html).not.toContain("aria-pressed");
  });
});

describe("NativeSelect", () => {
  it("styles the open list for dark mode so options stay readable", () => {
    const html = renderToStaticMarkup(<NativeSelect><option>A</option></NativeSelect>);
    expect(html).toContain("[color-scheme:dark]");
    expect(html).toContain("[&amp;&gt;option]:bg-slate-900");
  });
});
