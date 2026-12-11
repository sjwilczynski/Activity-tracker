import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

for (const [label, destination] of [
  ["/welcome", "/welcome?startDate=2026-09-01#summary"],
  ["/", "/"],
] as const) {
  for (const signedOut of [false, true]) {
    test(`prepares Welcome during pending auth on ${label} (${signedOut ? "signed out" : "signed in"}) without private requests`, async ({
      page,
    }) => {
      await mockApi(page);
      await page.addInitScript((isSignedOut) => {
        localStorage.setItem("e2e-auth-pending", "true");
        localStorage.setItem("e2e-signed-out", String(isSignedOut));
      }, signedOut);
      const chunks = new Set<string>();
      const privateRequests: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (path.endsWith(".js")) chunks.add(path);
        if (path.startsWith("/api/")) privateRequests.push(path);
      });
      await page.goto(destination);
      if (signedOut) {
        await expect(page.getByText("AT", { exact: true })).toBeVisible();
        expect(
          [...chunks].some((path) => /\/_authenticated[.-]/.test(path))
        ).toBe(false);
      } else {
        await expect
          .poll(() =>
            [...chunks].some((path) => /\/_authenticated-/.test(path))
          )
          .toBe(true);
        await expect
          .poll(() =>
            [...chunks].some((path) => /\/_authenticated\.welcome-/.test(path))
          )
          .toBe(true);
      }
      expect(privateRequests).toEqual([]);
      await expect(page.getByText("Recent Activities")).not.toBeVisible();
      await expect(page.getByText("Sign in to continue")).not.toBeVisible();
      await page.evaluate(() => window.__e2eAuth.completeInitialization());
      if (signedOut) {
        await expect(page.getByText("Sign in to continue")).toBeVisible();
        expect(privateRequests).toEqual([]);
        expect(
          [...chunks].some((path) => /\/_authenticated\.welcome-/.test(path))
        ).toBe(false);
        expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
          destination
        );
      } else {
        await expect(page.getByText("Recent Activities")).toBeVisible();
        expect(privateRequests).toEqual(["/api/bootstrap"]);
      }
    });
  }
}
