import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("joins conditional class inputs and drops falsy values", () => {
    expect(
      cn(
        "base",
        ["flex", [false, "gap-2"]],
        { "font-bold": true, hidden: false },
        null,
        undefined
      )
    ).toBe("base flex gap-2 font-bold");
  });

  it("resolves conflicting Tailwind utilities so later classes win", () => {
    expect(cn("flex bg-primary text-sm p-2", "grid bg-destructive p-4")).toBe(
      "text-sm grid bg-destructive p-4"
    );
  });

  it("keeps Tailwind v4 important hover overrides scoped separately", () => {
    expect(
      cn(
        "hover:bg-accent hover:bg-primary/10! hover:text-primary!",
        "hover:bg-destructive!"
      )
    ).toBe("hover:bg-accent hover:text-primary! hover:bg-destructive!");
  });
});
