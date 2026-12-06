import { format } from "date-fns";
import { describe, expect, it } from "vitest";
import { enrichActivities } from "./queryOptions";

describe("enrichActivities", () => {
  const categories = [
    {
      id: "cat-sports",
      name: "Sports",
      description: "",
      active: true,
      activityNames: ["Running"],
    },
    {
      id: "cat-rest",
      name: "Rest",
      description: "",
      active: false,
      activityNames: ["Reading"],
    },
  ];

  it("derives categoryId and active from category memberships and parses local dates", () => {
    const result = enrichActivities(
      [
        { id: "1", date: "2026-05-01", name: "Running" },
        { id: "2", date: "2026-05-02", name: "Reading" },
        { id: "3", date: "2026-05-03", name: "Uncategorized" },
      ],
      categories
    );

    expect(result[0]).toMatchObject({
      id: "1",
      name: "Running",
      categoryId: "cat-sports",
      active: true,
    });
    expect(format(result[0].date, "yyyy-MM-dd")).toBe("2026-05-01");
    expect(result[1]).toMatchObject({
      id: "2",
      name: "Reading",
      categoryId: "cat-rest",
      active: false,
    });
    expect(result[2]).toMatchObject({
      id: "3",
      name: "Uncategorized",
      categoryId: "",
      active: true,
    });
  });
});
