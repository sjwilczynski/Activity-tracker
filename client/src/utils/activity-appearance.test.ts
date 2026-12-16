import { isValidElement } from "react";
import { describe, expect, it } from "vitest";
import { getActivityColorToken, getActivityGlyph } from "./activity-appearance";

describe("getActivityColorToken", () => {
  it("returns the muted neutral token for inactive activities regardless of name", () => {
    const a = getActivityColorToken("Nic", false);
    const b = getActivityColorToken("Reading", false);
    expect(a).toEqual(b);
    expect(a.chipBg).toContain("#eef2f6");
  });

  it("hashes active names deterministically independent of case and surrounding spaces", () => {
    const first = getActivityColorToken("Siłka");
    const second = getActivityColorToken("  siłka  ");
    expect(first).toEqual(second);
    expect(first.chipBg).not.toContain("#eef2f6");
  });
});

describe("getActivityGlyph", () => {
  it("renders a Minus icon for inactive entries", () => {
    const glyph = getActivityGlyph("Nic", false);
    expect(isValidElement(glyph)).toBe(true);
    if (isValidElement(glyph)) {
      expect(glyph.type).not.toBe("span");
    }
  });

  it("renders a sport icon for known English and Polish activities", () => {
    for (const name of ["Running", "Bieganie", "Siłka", "Basen", "Rower"]) {
      const glyph = getActivityGlyph(name, true);
      expect(isValidElement(glyph)).toBe(true);
      if (isValidElement(glyph)) {
        expect(glyph.type).not.toBe("span");
      }
    }
  });

  it("falls back to a 2-letter monogram for custom activity names and '?' for blank names", () => {
    const custom = getActivityGlyph("Badminton", true);
    expect(isValidElement<{ children: string }>(custom)).toBe(true);
    if (isValidElement<{ children: string }>(custom)) {
      expect(custom.type).toBe("span");
      expect(custom.props.children).toBe("Ba");
    }

    const blank = getActivityGlyph("   ", true);
    expect(isValidElement<{ children: string }>(blank)).toBe(true);
    if (isValidElement<{ children: string }>(blank)) {
      expect(blank.type).toBe("span");
      expect(blank.props.children).toBe("?");
    }
  });
});
