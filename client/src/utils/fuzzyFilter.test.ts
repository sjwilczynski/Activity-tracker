import { defaultFilter } from "cmdk";
import { describe, expect, it } from "vitest";
import { fuzzyFilter } from "./fuzzyFilter";

function createPrng(initialSeed: number) {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

describe("fuzzyFilter", () => {
  describe("empty and whitespace queries", () => {
    it("returns 1 for empty and whitespace-only queries", () => {
      expect(fuzzyFilter("Running", "")).toBe(1);
      expect(fuzzyFilter("Running", "   ")).toBe(1);
      expect(fuzzyFilter("", "\t \n")).toBe(1);
    });

    it("ignores surrounding whitespace so exact and typo queries keep full quality", () => {
      expect(fuzzyFilter("Running", " Running ")).toBe(
        defaultFilter("Running", "Running")
      );
      expect(fuzzyFilter("Running", "Running ")).toBe(1);
      expect(fuzzyFilter("Yoga", "Yoxa ")).toBeGreaterThan(0);
      expect(fuzzyFilter("Yoga", " Yoxa ")).toBe(fuzzyFilter("Yoga", "Yoxa"));
    });
  });

  describe("delegation to cmdk defaultFilter", () => {
    it.each([
      ["Running", "Running", undefined],
      ["Running", "run", undefined],
      ["Morning Running", "run", undefined],
      ["Rock Climbing", "rc", undefined],
      ["Morning workout", "running", ["Running"]],
    ] as const)(
      "preserves defaultFilter score when it matches (%s / %s)",
      (value, search, keywords) => {
        const expected = defaultFilter(
          value,
          search,
          keywords ? [...keywords] : undefined
        );
        expect(expected).toBeGreaterThan(0);
        expect(
          fuzzyFilter(value, search, keywords ? [...keywords] : undefined)
        ).toBe(expected);
      }
    );
  });

  describe("edit-distance thresholds by query length", () => {
    it("disables typo fallback for queries shorter than 3 characters", () => {
      expect(fuzzyFilter("Yoga", "yx")).toBe(0);
      expect(fuzzyFilter("Run", "rx")).toBe(0);
      // Turkish dotted capital 'İ' expands to 2 code units on toLowerCase(),
      // so "xİ" becomes length 3 lowercased, yet remains a 2-char query.
      expect(fuzzyFilter("ai\u0307", "xİ")).toBe(0);
    });

    it("allows 1 edit (and rejects 2) for 3–5 character queries", () => {
      expect(fuzzyFilter("Yoga", "Yoxa")).toBeGreaterThan(0);
      expect(fuzzyFilter("Yoga", "Yoxx")).toBe(0);
      expect(fuzzyFilter("Swim", "Swix")).toBeGreaterThan(0);
      expect(fuzzyFilter("Swim", "Swxx")).toBe(0);
      expect(fuzzyFilter("Climb", "Climx")).toBeGreaterThan(0);
      expect(fuzzyFilter("Climb", "Clixx")).toBe(0);
    });

    it("allows up to 2 edits (and rejects 3) for queries of 6+ characters", () => {
      expect(fuzzyFilter("Running", "Runninh")).toBeGreaterThan(0);
      expect(fuzzyFilter("Running", "Runnixh")).toBeGreaterThan(0);
      expect(fuzzyFilter("Running", "Runxxxh")).toBe(0);
    });

    it("handles case-insensitive typos, empty values, and shorter targets", () => {
      expect(fuzzyFilter("Running", "RUNNINH")).toBe(
        fuzzyFilter("Running", "runninh")
      );
      expect(fuzzyFilter("", "runninh")).toBe(0);
      expect(fuzzyFilter("ab", "abc")).toBeGreaterThan(0);
      expect(fuzzyFilter("a", "abc")).toBe(0);
    });
  });

  describe("keyword typo fallback", () => {
    it("matches typos against keywords when value does not match", () => {
      expect(
        fuzzyFilter("Morning workout", "runninh", ["Running"])
      ).toBeGreaterThan(0);
      expect(fuzzyFilter("Wellness", "yoxa", ["Yoga"])).toBeGreaterThan(0);
      expect(fuzzyFilter("", "runninh", ["Running"])).toBeGreaterThan(0);
    });

    it("uses the closest distance across value and all keywords", () => {
      const valueTwoEdits = fuzzyFilter("Runnixh", "running");
      const keywordOneEdit = fuzzyFilter("Runnixh", "running", [
        "Cardio",
        "Runninh",
      ]);
      expect(valueTwoEdits).toBeGreaterThan(0);
      expect(keywordOneEdit).toBeGreaterThan(valueTwoEdits);
      expect(keywordOneEdit).toBe(fuzzyFilter("Runninh", "running"));
    });

    it("handles empty keyword lists and avoids false matches across keyword boundaries", () => {
      expect(fuzzyFilter("Running", "runninh", [])).toBe(
        fuzzyFilter("Running", "runninh")
      );
      expect(fuzzyFilter("Running", "runninh", [""])).toBe(
        fuzzyFilter("Running", "runninh")
      );
      expect(fuzzyFilter("abc", "c x", ["def"])).toBe(0);
    });
  });

  describe("ranking guarantees", () => {
    it("ranks closer typos ahead of looser typos within the typo band", () => {
      const oneEdit = fuzzyFilter("Running", "Runninh");
      const twoEdits = fuzzyFilter("Running", "Runnixh");
      expect(twoEdits).toBeGreaterThan(0);
      expect(oneEdit).toBeGreaterThan(twoEdits);
      expect(oneEdit).toBeLessThan(0.15);
    });

    it("ranks contiguous substring matches strictly above typo matches across random inputs", () => {
      const rand = createPrng(20261206);
      const alphabet = "abcdefghijklmnopqrstuvwxyz";
      const randomWord = (len: number) =>
        Array.from(
          { length: len },
          () => alphabet[Math.floor(rand() * alphabet.length)]
        ).join("");

      for (let i = 0; i < 200; i++) {
        const qLen = 3 + Math.floor(rand() * 8);
        const query = randomWord(qLen);
        const prefix = randomWord(Math.floor(rand() * 25));
        const suffix = randomWord(Math.floor(rand() * 25));
        const exactCandidate = `${prefix}${query}${suffix}`;

        const lastChar = query.at(-1)!;
        const replacement = lastChar === "z" ? "a" : "z";
        const typoCandidate = `${query.slice(0, -1)}${replacement}`;

        const exactScore = fuzzyFilter(exactCandidate, query);
        const typoScore = fuzzyFilter(typoCandidate, query);

        expect(exactScore).toBeGreaterThan(typoScore);
        if (defaultFilter(typoCandidate, query) === 0) {
          expect(typoScore).toBeGreaterThan(0);
          expect(typoScore).toBeLessThan(0.15);
        }
      }
    });
  });
});
