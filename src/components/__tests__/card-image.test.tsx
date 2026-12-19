import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { findBackFace, setFlipFacesForTests } from "@/lib/flip-faces-store";
import { CardImage } from "../CardImage";

vi.stubGlobal("React", React);

const back = { name: "Seiryuu, Azure Dragon", imageUrl: "https://img/back.jpg" };

function render(props: React.ComponentProps<typeof CardImage>) {
  return renderToStaticMarkup(
    <I18nProvider>
      <CardImage {...props} />
    </I18nProvider>
  );
}

afterEach(() => setFlipFacesForTests(null));

describe("CardImage", () => {
  it("shows the front and a flip button when given a back face", () => {
    const html = render({ src: "https://img/front.jpg", alt: "Fabled Azurite Fatestone", backFace: back });
    expect(html).toContain('src="https://img/front.jpg"');
    expect(html).toContain("Flip to Seiryuu, Azure Dragon");
    expect(html).toContain('aria-pressed="false"');
  });

  it("can start on the back", () => {
    const html = render({ src: "https://img/front.jpg", alt: "Front", backFace: back, initialSide: "back" });
    expect(html).toContain('src="https://img/back.jpg"');
    expect(html).toContain('alt="Seiryuu, Azure Dragon"');
    expect(html).toContain("Flip to the front");
  });

  it("renders a plain picture with no button for a single-faced card", () => {
    const html = render({ src: "https://img/front.jpg", alt: "Fireball", initialSide: "back" });
    expect(html).toContain('src="https://img/front.jpg"');
    expect(html).not.toContain("<button");
  });

  it("shows initials when there is no picture", () => {
    const html = render({ alt: "Fireball" });
    expect(html).toContain(">FI<");
    expect(html).not.toContain("<img");
  });
});

describe("findBackFace", () => {
  const faces = {
    byEdition: { e1: back },
    byFrontImage: { "https://img/front.jpg": back },
    bySlug: { "fabled-azurite-fatestone": back },
  };

  it("finds a back face by printing, front picture or card slug", () => {
    expect(findBackFace(faces, { editionId: "e1" })).toEqual(back);
    expect(findBackFace(faces, { imageUrl: "https://img/front.jpg" })).toEqual(back);
    expect(findBackFace(faces, { cardSlug: "fabled-azurite-fatestone" })).toEqual(back);
  });

  it("returns null for a single-faced card", () => {
    expect(findBackFace(faces, { editionId: "x", imageUrl: "y", cardSlug: "fireball" })).toBeNull();
  });
});
