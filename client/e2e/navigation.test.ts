import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test.describe("Full app navigation", () => {
  test.beforeEach(async ({ page }) => {
    // Intercept API calls at the browser level (no service worker needed)
    await mockApi(page);
    await page.goto("/welcome", { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-slot="sidebar"]', { timeout: 15_000 });
  });

  test("shows dashboard with stats and recent activities", async ({ page }) => {
    await expect(page.getByText(/welcome/i).first()).toBeVisible();
    await expect(page.getByText("Total Activities")).toBeVisible();
    await expect(page.getByText("Last 7 Days")).toBeVisible();
    await expect(page.getByText("Recent Activities")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /log activity/i })
    ).toBeVisible();
  });

  test("navigates to Charts and shows analytics", async ({ page }) => {
    await page.getByRole("link", { name: /charts/i }).click();
    await expect(page.getByText("Activity Analytics")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("Total Activities")).toBeVisible();
    await expect(page.getByText("Activity Frequency")).toBeVisible();
    await expect(page.getByText("Activity Distribution")).toBeVisible();
  });

  test("navigates to Activity List and shows entries", async ({ page }) => {
    await page.getByRole("link", { name: /activity list/i }).click();
    await expect(page.getByText("Activity List")).toBeVisible();
    await expect(page.getByPlaceholder(/search/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /all time/i })).toBeVisible();
  });

  test("navigates to Settings and shows tabs", async ({ page }) => {
    await page.getByRole("link", { name: /settings/i }).click();
    await expect(
      page.getByRole("heading", { name: /settings/i })
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: /categories/i })).toBeVisible();
    await expect(
      page.getByRole("tab", { name: /activity names/i })
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: /appearance/i })).toBeVisible();
  });

  test("navigates to Compare and shows period selector", async ({ page }) => {
    await page.getByRole("link", { name: /compare/i }).click();
    await expect(page.getByText("Compare Periods")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("No periods selected")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /add period/i })
    ).toBeVisible();
  });

  test("preserves shared date and comparison filters through navigation and reload", async ({
    page,
  }) => {
    await page.goto(
      "/compare?startDate=2024-01-01&endDate=2024-12-31&periods=year-2024%2Cyear-2023"
    );
    await expect(page.getByText("Activity Comparison")).toBeVisible();
    await page.getByRole("link", { name: /charts/i }).click();
    await expect(page.getByText("Activity Analytics")).toBeVisible();
    const chartsUrl = new URL(page.url());
    expect(chartsUrl.searchParams.get("startDate")).toBe("2024-01-01");
    expect(chartsUrl.searchParams.get("periods")).toBe("year-2024,year-2023");
    await page.goBack();
    await expect(page.getByText("Activity Comparison")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Activity Comparison")).toBeVisible();
    expect(new URL(page.url()).searchParams.get("endDate")).toBe("2024-12-31");
  });

  test("shows an explicit not-found page for an unknown URL", async ({
    page,
  }) => {
    await page.goto("/does-not-exist");
    await expect(
      page.getByRole("heading", { name: /page not found/i })
    ).toBeVisible();
  });

  test("normalizes numeric and repeated comparison parameters without crashing", async ({
    page,
  }) => {
    await page.goto("/compare?periods=123");
    await expect(page.getByText("No periods selected")).toBeVisible();
    await page.goto("/compare?periods=year-2024&periods=year-2023");
    await expect(page.getByText("Activity Comparison")).toBeVisible();
    await expect(page.getByText("2024", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Something Went Wrong")).not.toBeVisible();
  });

  test("same-account profile updates reach the sidebar without refetching history", async ({
    page,
  }) => {
    await expect(page.getByText("Recent Activities")).toBeVisible();
    const activityReads: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/activities"))
        activityReads.push(request.url());
    });

    await page.evaluate(() => window.__e2eAuth.updateProfile("Updated User"));
    await expect(page.getByText("Updated User", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /compare/i }).click();
    await expect(page.getByText("Compare Periods")).toBeVisible();
    expect(activityReads).toEqual([]);
  });

  test("session-expired recovery signs out before returning to the login form", async ({
    page,
  }) => {
    await page.route("**/api/bootstrap*", (route) =>
      route.fulfill({ status: 401 })
    );
    await page.route("**/api/activities*", (route) =>
      route.fulfill({ status: 401 })
    );
    await page.goto("/activity-list?startDate=2024-01-01");
    await expect(
      page.getByRole("heading", { name: "Session Expired" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await expect(page.getByText("Sign in to continue")).toBeVisible();
    expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
      "/activity-list?startDate=2024-01-01"
    );
  });

  test("session-expired recovery works on the dashboard too", async ({
    page,
  }) => {
    await page.route("**/api/bootstrap*", (route) =>
      route.fulfill({ status: 401 })
    );
    await page.goto("/welcome");
    await expect(
      page.getByRole("heading", { name: "Session Expired" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign In", exact: true })
    ).toBeVisible();
  });

  test("guards a signed-out deep link and restores its search after login", async ({
    page,
  }) => {
    await page.evaluate(() => localStorage.setItem("e2e-signed-out", "true"));
    const privateReads: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/")) privateReads.push(request.url());
    });
    await page.goto("/compare?periods=year-2024%2Cyear-2023#comparison");
    await expect(page.getByText("Sign in to continue")).toBeVisible();
    expect(privateReads).toEqual([]);
    expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
      "/compare?periods=year-2024%2Cyear-2023#comparison"
    );
    await page.getByRole("button", { name: /sign in with google/i }).click();
    await expect(page.getByText("Activity Comparison")).toBeVisible();
    expect(new URL(page.url()).searchParams.get("periods")).toBe(
      "year-2024,year-2023"
    );
  });

  test("sign-out removes private content and login works again", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page.getByText("Sign in to continue")).toBeVisible();
    await expect(page.getByText("Recent Activities")).not.toBeVisible();
    await page.getByRole("button", { name: /sign in with google/i }).click();
    await expect(page.getByText("Recent Activities")).toBeVisible();
  });

  test("updates the sidebar when crossing the mobile breakpoint", async ({
    page,
  }) => {
    const toggle = page.getByRole("button", { name: "Toggle Sidebar" });
    const drawer = page.getByRole("dialog");

    await page.setViewportSize({ width: 767, height: 900 });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: /charts/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).not.toBeVisible();

    await page.setViewportSize({ width: 768, height: 900 });
    await expect(toggle).not.toBeVisible();
    await expect(page.getByRole("link", { name: /charts/i })).toBeVisible();

    await page.setViewportSize({ width: 767, height: 900 });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(drawer).toBeVisible();
  });

  test("full navigation cycle through all pages", async ({ page }) => {
    // Dashboard
    await expect(page.getByText("Total Activities")).toBeVisible();

    // Charts
    await page.getByRole("link", { name: /charts/i }).click();
    await expect(page.getByText("Activity Analytics")).toBeVisible();

    // Activity List
    await page.getByRole("link", { name: /activity list/i }).click();
    await expect(page.getByText("Activity List")).toBeVisible();

    // Compare
    await page.getByRole("link", { name: /compare/i }).click();
    await expect(page.getByText("Compare Periods")).toBeVisible({
      timeout: 10_000,
    });

    // Settings
    await page.getByRole("link", { name: /settings/i }).click();
    await expect(
      page.getByRole("heading", { name: /settings/i })
    ).toBeVisible();

    // Back to Dashboard
    await page.getByRole("link", { name: /dashboard/i }).click();
    await expect(page.getByText("Recent Activities")).toBeVisible();
  });

  test("adds, edits, and deletes activities without refetching history", async ({
    page,
  }) => {
    await expect(page.getByText("Recent Activities")).toBeVisible();
    const activityGets: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "GET" &&
        request.url().includes("/api/activities")
      ) {
        activityGets.push(request.url());
      }
    });

    // Add activity on Dashboard
    await page.getByRole("combobox", { name: /activity name/i }).click();
    await page.getByRole("option", { name: /running/i }).click();
    await page.getByRole("button", { name: /log activity/i }).click();
    await expect(page.getByText(/activity added successfully/i)).toBeVisible();

    // Navigate to Activity List, edit and delete the newly added row
    await page.getByRole("link", { name: /activity list/i }).click();
    await expect(page.getByText(/of 31 activities/i)).toBeVisible();

    const firstRow = page.getByTestId("activity-row").first();
    await firstRow.hover();
    await firstRow.getByRole("button", { name: /edit/i }).click();
    const dialog = page.getByRole("dialog", { name: "Edit Activity" });
    await dialog.getByRole("combobox", { name: /activity name/i }).click();
    await page.getByRole("option", { name: /cycling/i }).click();
    await dialog.getByRole("button", { name: /save changes/i }).click();
    await expect(dialog).not.toBeVisible();
    await expect(firstRow.getByText("Cycling")).toBeVisible();

    await firstRow.hover();
    await firstRow.getByRole("button", { name: /^delete$/i }).click();
    await expect(page.getByText(/of 30 activities/i)).toBeVisible();

    expect(activityGets).toEqual([]);
  });

  test("uses native select dropdowns on Settings Activity Names and preserves keyboard focus", async ({
    page,
  }) => {
    await page.getByRole("link", { name: /settings/i }).click();
    await page.getByRole("tab", { name: /activity names/i }).click();

    const runningSelect = page.getByRole("combobox", {
      name: /category for running/i,
    });
    await expect(runningSelect).toBeVisible();
    await expect(runningSelect).toHaveJSProperty("tagName", "SELECT");
    await expect(runningSelect).toHaveValue("cat-sports");
    await expect(page.locator('[data-slot="select-trigger"]')).toHaveCount(0);

    // ArrowDown must keep focus on the select while saving so keyboard navigation continues
    const assignBodies: { activityName: string; categoryId: string }[] = [];
    await page.route("**/api/activities/assign-category", async (route) => {
      assignBodies.push(route.request().postDataJSON());
      await new Promise((r) => setTimeout(r, 80));
      return route.fulfill({ status: 200, json: {} });
    });

    await runningSelect.focus();
    await page.keyboard.press("ArrowDown");
    await expect(runningSelect).toBeFocused();
    await expect.poll(() => assignBodies.length).toBe(1);
    await expect(runningSelect).not.toHaveAttribute("aria-disabled", "true");
    await expect(runningSelect).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => assignBodies.length).toBe(2);
    await expect(runningSelect).toBeFocused();
  });
});
