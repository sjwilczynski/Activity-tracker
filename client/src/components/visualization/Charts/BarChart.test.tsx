import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { BarChart } from "./BarChart";

vi.mock("@/components/styles/StylesProvider", () => ({
  useFunAnimations: () => [false, vi.fn()],
}));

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

it("renders individual unstacked bars per activity in flat mode, including large datasets", () => {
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

  const html = renderToStaticMarkup(
    <BarChart points={samplePoints} grouped={false} />
  );

  expect(html).toContain('aria-label="Activity frequency"');
  expect(html).toContain("10 logged entries. One bar per activity.");
  expect(countRenderedBars(html)).toBe(2);
  expect(extractTickLabels(html, "x")).toEqual(["Run", "Cycle"]);
  // Unstacked max is 6 (highest individual activity), not 10 (category sum).
  expect(Number(extractTickLabels(html, "y").at(-1))).toBe(6);

  const manyPoints = Array.from({ length: 1000 }, (_, index) => ({
    name: `Activity ${index}`,
    category: "Sports",
    count: index + 1,
    active: true,
    color: "#2364a0",
  }));
  const largeHtml = renderToStaticMarkup(
    <BarChart points={manyPoints} grouped={false} />
  );
  expect(countRenderedBars(largeHtml)).toBe(1000);
  expect(Number(extractTickLabels(largeHtml, "y").at(-1))).toBe(1000);
});

it("stacks activities within each category in grouped mode", () => {
  const points = [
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

  const html = renderToStaticMarkup(<BarChart points={points} grouped />);

  expect(html).toContain(
    "10 logged entries. Bars are stacked by activity within each category."
  );
  expect(countRenderedBars(html)).toBe(2);
  expect(extractTickLabels(html, "x")).toEqual(["Sports"]);
  // Stacked bars within Sports combine 6 + 4 = 10 on the y-axis.
  expect(Number(extractTickLabels(html, "y").at(-1))).toBe(10);
});
