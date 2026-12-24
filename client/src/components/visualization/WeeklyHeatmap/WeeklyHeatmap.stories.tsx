import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { addDays, startOfWeek, subWeeks } from "date-fns";
import { expect, userEvent, within } from "storybook/test";
import {
  buildWeeklyHeatmap,
  type HeatmapActivity,
} from "./weekly-heatmap-data";
import { WeeklyHeatmap } from "./WeeklyHeatmap";

/** Deterministic PRNG so the rendered heatmap (and screenshots) stay stable. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const END_DATE = new Date(2024, 5, 15, 12); // Sat Jun 15 2024
const LATEST_MONDAY = startOfWeek(END_DATE, { weekStartsOn: 1 }); // Mon Jun 10 2024

function activitiesInWeek(offsetFromLatest: number, count: number) {
  const weekStart = subWeeks(LATEST_MONDAY, offsetFromLatest);
  const midWeek = addDays(weekStart, 2); // keep it comfortably inside the week
  return Array.from({ length: count }, (): HeatmapActivity => ({
    date: new Date(midWeek),
    active: true,
  }));
}

function seededActivities(): HeatmapActivity[] {
  const random = mulberry32(42);
  const activities: HeatmapActivity[] = [
    ...activitiesInWeek(0, 6), // latest week: 6 -> level 3 (asserted)
    ...activitiesInWeek(1, 2), // -> level 1
    ...activitiesInWeek(5, 9), // a clearly "max" week -> level 4
  ];
  for (let offset = 8; offset < 52; offset++) {
    const count = Math.floor(random() * 5); // 0–4
    activities.push(...activitiesInWeek(offset, count));
  }
  // An inactive activity in the latest week must NOT change the count.
  activities.push({ date: new Date(addDays(LATEST_MONDAY, 2)), active: false });
  return activities;
}

const buckets = buildWeeklyHeatmap(seededActivities(), {
  endDate: END_DATE,
  weeks: 52,
});

function HeatmapPreview() {
  return (
    <div className="max-w-4xl rounded-lg border bg-card p-4">
      <WeeklyHeatmap buckets={buckets} showFooter />
    </div>
  );
}

const meta: Meta<typeof HeatmapPreview> = {
  title: "Visualization/WeeklyHeatmap",
  component: HeatmapPreview,
};

export default meta;
type Story = StoryObj<typeof HeatmapPreview>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Exactly 52 week cells render.
    const cells = canvas.getAllByRole("button");
    await expect(cells).toHaveLength(52);

    // Roving tabindex exposes a single keyboard Tab stop into the heatmap.
    const tabbableCells = cells.filter(
      (cell) => cell.getAttribute("tabindex") === "0"
    );
    await expect(tabbableCells).toHaveLength(1);

    // The known busy week has the expected accessible label and updates the footer on arrow navigation.
    const busyWeek = canvas.getByRole("button", {
      name: "Week of Jun 10, 2024: 6 activities",
    });
    await expect(busyWeek).toHaveAttribute("aria-pressed", "true");

    // ArrowLeft moves keyboard focus and selection to the previous week.
    busyWeek.focus();
    await userEvent.keyboard("{ArrowLeft}");
    const prevWeek = canvas.getByRole("button", {
      name: "Week of Jun 3, 2024: 2 activities",
    });
    await expect(prevWeek).toHaveFocus();
    await expect(prevWeek).toHaveAttribute("tabindex", "0");
    await expect(prevWeek).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText(/2 active entries/i)).toBeInTheDocument();

    // One shared floating readout appears for the focused week and dismisses on Escape without moving focus.
    const readout = canvas.getByRole("tooltip");
    await expect(readout).toHaveTextContent(/Jun 3 – Jun 9, 2024/);
    await expect(readout).toHaveTextContent(/2 activities/);
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("tooltip")).not.toBeInTheDocument();
    await expect(prevWeek).toHaveFocus();

    // Hovering another week updates the shared readout without changing keyboard selection.
    const maxWeek = canvas.getByRole("button", {
      name: /9 activities/,
    });
    await userEvent.hover(maxWeek);
    await expect(canvas.getByRole("tooltip")).toHaveTextContent(/9 activities/);
    await expect(canvas.getByText(/9 active entries/i)).toBeInTheDocument();
    await expect(prevWeek).toHaveAttribute("aria-pressed", "true");
    await expect(maxWeek).toHaveAttribute("aria-pressed", "false");
    await userEvent.unhover(maxWeek);
    await expect(canvas.queryByRole("tooltip")).not.toBeInTheDocument();
    await expect(canvas.getByText(/2 active entries/i)).toBeInTheDocument();

    // The legend is present with explicit bucket thresholds.
    await expect(canvas.getByText("Less")).toBeInTheDocument();
    await expect(canvas.getByText("More")).toBeInTheDocument();
    await expect(canvas.getByText("1–2")).toBeInTheDocument();
    await expect(canvas.getByText("7+")).toBeInTheDocument();

    // The group is described by the screen-reader summary (aria-describedby).
    const group = canvas.getByRole("group", {
      name: "Weekly activity heatmap, last 52 weeks",
    });
    const summaryId = group.getAttribute("aria-describedby");
    await expect(summaryId).toBeTruthy();
    const summary = canvasElement.ownerDocument.getElementById(summaryId!);
    await expect(summary).toHaveTextContent(
      /Weekly activity heatmap of the last 52 weeks/
    );
  },
};
