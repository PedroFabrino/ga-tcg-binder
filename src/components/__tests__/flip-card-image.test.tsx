import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { FlipCardImage } from "../FlipCardImage";

vi.stubGlobal("React", React);

const back = { name: "Seiryuu, Azure Dragon", imageUrl: "https://img/back.jpg" };

function render(props: React.ComponentProps<typeof FlipCardImage>) {
  return renderToStaticMarkup(
    <I18nProvider>
      <FlipCardImage {...props} />
    </I18nProvider>
  );
}

describe("FlipCardImage", () => {
  it("shows the front and a flip button for a flip card", () => {
    const html = render({ frontImageUrl: "https://img/front.jpg", frontName: "Fabled Azurite Fatestone", backFace: back });
    expect(html).toContain('src="https://img/front.jpg"');
    expect(html).toContain("Flip to Seiryuu, Azure Dragon");
    expect(html).toContain('aria-pressed="false"');
  });

  it("can start on the back", () => {
    const html = render({ frontImageUrl: "https://img/front.jpg", frontName: "Front", backFace: back, initialSide: "back" });
    expect(html).toContain('src="https://img/back.jpg"');
    expect(html).toContain('alt="Seiryuu, Azure Dragon"');
    expect(html).toContain("Flip to the front");
  });

  it("renders a plain image with no button for a single-faced card", () => {
    const html = render({ frontImageUrl: "https://img/front.jpg", frontName: "Fireball", initialSide: "back" });
    expect(html).toContain('src="https://img/front.jpg"');
    expect(html).not.toContain("<button");
  });
});
