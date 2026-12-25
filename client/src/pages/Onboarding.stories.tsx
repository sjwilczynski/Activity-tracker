import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { http, HttpResponse } from "msw";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { mockActivities } from "../mocks/data/activities";
import {
  darkPreferencesHandler,
  handlers as defaultHandlers,
} from "../mocks/handlers";
import { setActivities } from "../mocks/handlers/activities";
import { setCategories } from "../mocks/handlers/categories";
import { setPreferences } from "../mocks/handlers/preferences";
import { Welcome } from "./Welcome";

const meta: Meta<typeof Welcome> = {
  title: "Pages/Welcome/Onboarding",
  component: Welcome,
  parameters: {
    tanstack: { router: { path: "/welcome" } },
    msw: {
      handlers: [
        // Return empty categories to trigger onboarding
        http.get("*/api/categories", () => HttpResponse.json([])),
        // Return empty activities
        http.get("*/api/activities", () => HttpResponse.json([])),
        // Handle import for onboarding submission
        http.post("*/api/import", () => {
          return new HttpResponse(null, { status: 200 });
        }),
      ],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Welcome>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    // Onboarding card is shown
    await expect(
      canvas.getByText(/welcome! set up your activities/i)
    ).toBeInTheDocument();
    await expect(canvas.getByText(/pick the categories/i)).toBeInTheDocument();

    // Default categories are visible
    await expect(canvas.getByText("Running")).toBeInTheDocument();
    await expect(canvas.getByText("Cycling")).toBeInTheDocument();
    await expect(canvas.getByText("Swimming")).toBeInTheDocument();
    await expect(canvas.getByText("Wellness")).toBeInTheDocument();

    // Buttons present
    await expect(
      canvas.getByRole("button", { name: /get started/i })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /skip for now/i })
    ).toBeInTheDocument();

    // Selected count shown (9 active categories by default)
    await expect(
      canvas.getByText(/9 categories selected/i)
    ).toBeInTheDocument();
  },
};

export const ToggleCategoryAndActivities: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Uncheck Running category", async () => {
      const runningCheckbox = await canvas.findByRole("checkbox", {
        name: /running/i,
      });
      await userEvent.click(runningCheckbox);
      // Count decreases
      await expect(
        canvas.getByText(/8 categories selected/i)
      ).toBeInTheDocument();
    });

    await step("Expand Cycling to see activity names", async () => {
      const cyclingTrigger = canvas.getByText("Cycling").closest("button")!;
      await userEvent.click(cyclingTrigger);

      // Activity names should be visible
      await waitFor(async () => {
        await expect(canvas.getByText("Indoor Cycling")).toBeInTheDocument();
      });
      await expect(canvas.getByText("Spinning")).toBeInTheDocument();
    });

    await step("Uncheck an individual activity", async () => {
      const spinningCheckbox = canvas.getByRole("checkbox", {
        name: /spinning/i,
      });
      await userEvent.click(spinningCheckbox);
      // Spinning is unchecked but Cycling category still selected
      await expect(
        canvas.getByText(/8 categories selected/i)
      ).toBeInTheDocument();
    });

    await step("Re-check Running", async () => {
      const runningCheckbox = canvas.getByRole("checkbox", {
        name: /running/i,
      });
      await userEvent.click(runningCheckbox);
      await expect(
        canvas.getByText(/9 categories selected/i)
      ).toBeInTheDocument();
    });
  },
};

export const SkipOnboarding: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Click skip button", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /skip for now/i })
      );
    });

    await step("Onboarding card is hidden, dashboard shown", async () => {
      await waitFor(async () => {
        await expect(
          canvas.queryByText(/welcome! set up your activities/i)
        ).not.toBeInTheDocument();
      });
      // Normal dashboard content shown (focused empty state)
      await expect(
        canvas.getByRole("heading", { name: /log your first activity/i })
      ).toBeInTheDocument();
      await expect(
        canvas.getByRole("heading", { name: /recent log/i })
      ).toBeInTheDocument();
    });
  },
};

export const SubmitCategories: Story = {
  parameters: {
    msw: {
      handlers: [
        // Empty categories initially
        http.get("*/api/categories", () => HttpResponse.json([])),
        http.get("*/api/activities", () => HttpResponse.json([])),
        // Import succeeds
        http.post("*/api/import", () => {
          return new HttpResponse(null, { status: 200 });
        }),
        ...defaultHandlers,
      ],
    },
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Click Get Started", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /get started/i })
      );
    });

    await step("Verify loading state appears and resolves", async () => {
      await waitFor(async () => {
        await expect(
          canvas.getByRole("button", { name: /setting up/i })
        ).toBeInTheDocument();
      });

      // Wait for submission to complete
      await waitFor(async () => {
        await expect(
          canvas.queryByRole("button", { name: /setting up/i })
        ).not.toBeInTheDocument();
      });
    });
  },
};

export const DarkMode: Story = {
  parameters: {
    msw: {
      handlers: [
        darkPreferencesHandler,
        http.get("*/api/categories", () => HttpResponse.json([])),
        http.get("*/api/activities", () => HttpResponse.json([])),
        http.post("*/api/import", () => {
          return new HttpResponse(null, { status: 200 });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(
      canvas.getByText(/welcome! set up your activities/i)
    ).toBeInTheDocument();
  },
};

export const ExistingActivitiesSkipOnboarding: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get("*/api/categories", () => HttpResponse.json([])),
        http.get("*/api/activities", () =>
          HttpResponse.json(mockActivities.slice(0, 3))
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(
      canvas.queryByText(/welcome! set up your activities/i)
    ).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("heading", { name: /recent log/i })
    ).toBeInTheDocument();
  },
};

export const PreservesDarkModeOnSubmit: Story = {
  parameters: {
    msw: {
      handlers: defaultHandlers,
    },
  },
  loaders: [
    () => {
      setCategories([]);
      setActivities([]);
      setPreferences({
        groupByCategory: true,
        funAnimations: true,
        isLightTheme: false,
      });
    },
  ],
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Verify dark mode is active before submitting", async () => {
      await waitFor(async () => {
        await expect(document.documentElement.classList.contains("dark")).toBe(
          true
        );
      });
    });

    await step(
      "Submit onboarding and verify dark mode is preserved",
      async () => {
        await userEvent.click(
          canvas.getByRole("button", { name: /get started/i })
        );

        await waitFor(async () => {
          await expect(
            canvas.queryByText(/welcome! set up your activities/i)
          ).not.toBeInTheDocument();
        });

        await waitFor(async () => {
          await expect(
            canvas.getByRole("heading", { name: /log your first activity/i })
          ).toBeInTheDocument();
        });

        await expect(document.documentElement.classList.contains("dark")).toBe(
          true
        );
      }
    );
  },
};

export const DisablesSubmitWhenPreferencesFailToLoad: Story = {
  parameters: {
    tanstack: {
      router: {
        path: "/welcome",
        routeOverrides: {
          "/_authenticated/welcome": {
            loader: async (ctx: unknown) => {
              const { context } = ctx as {
                context: {
                  queryClient: {
                    prefetchQuery: (q: unknown) => Promise<unknown>;
                  };
                  preferencesQuery: unknown;
                };
              };
              await context.queryClient.prefetchQuery(context.preferencesQuery);
            },
          },
        },
      },
    },
    msw: {
      handlers: [
        http.get(
          "*/api/bootstrap",
          () => new HttpResponse(null, { status: 500 })
        ),
        http.get("*/api/categories", () => HttpResponse.json([])),
        http.get("*/api/activities", () => HttpResponse.json([])),
        http.get(
          "*/api/preferences",
          () => new HttpResponse(null, { status: 500 })
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText(/welcome! set up your activities/i)
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /get started/i })
    ).toBeDisabled();
  },
};
