import { barY } from "@tanstack/charts/bar";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { BarChart } from "./BarChart";

vi.mock("@tanstack/charts/bar", async (importOriginal) => {
  const actual = await importOriginal<{ barY: typeof barY }>();
  return { ...actual, barY: vi.fn(actual.barY) };
});
vi.mock("@/components/styles/StylesProvider", () => ({
  useFunAnimations: () => [false, vi.fn()],
}));

beforeEach(() => vi.clearAllMocks());

function extractTickLabels(html: string, axis: "x" | "y") {
  const pattern = new RegExp(
    `data-ts-key="${axis}-tick-label:[^"]*"[^>]*>([^<]+)</text>`,
    "g"
  );
  return Array.from(html.matchAll(pattern), (match) => match[1]);
}

function countRenderedBars(html: string) {
  return html.match(/<(?:path|rect)\s+data-ts-key="bar-y-0:/g)?.length ?? 0;
}

const samplePoints = [
  {
    name: "Run",
    category: "Sports",
    count: 6,
    active: true,
    color: "#2364a0",
  },
  {
    name: "Cycle",
    category: "Sports",
    count: 4,
    active: true,
    color: "#087447",
  },
];

it("renders individual activity bars and passes y1: 0 in flat mode to bypass quadratic stacking", () => {
  const html = renderToStaticMarkup(
    <BarChart points={samplePoints} grouped={false} />
  );

  // Explicit y1: 0 prevents @tanstack/charts from allocating a position-by-series stacking matrix.
  expect(vi.mocked(barY).mock.calls[0]?.[1]?.y1).toBe(0);
  expect(html).toContain('aria-label="Activity frequency"');
  expect(html).toContain("10 logged entries. One bar per activity.");
  expect(countRenderedBars(html)).toBe(2);
  expect(extractTickLabels(html, "x")).toEqual(["Run", "Cycle"]);
  expect(Number(extractTickLabels(html, "y").at(-1))).toBe(6);
});

it("stacks activities within each category in grouped mode", () => {
  const html = renderToStaticMarkup(<BarChart points={samplePoints} grouped />);

  expect(vi.mocked(barY).mock.calls[0]?.[1]?.y1).toBeUndefined();
  expect(html).toContain(
    "10 logged entries. Bars are stacked by activity within each category."
  );
  expect(countRenderedBars(html)).toBe(2);
  expect(extractTickLabels(html, "x")).toEqual(["Sports"]);
  // Stacked bars within Sports combine 6 + 4 = 10 on the y-axis.
  expect(Number(extractTickLabels(html, "y").at(-1))).toBe(10);
});
