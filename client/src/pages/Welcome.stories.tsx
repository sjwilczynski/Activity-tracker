import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { delay, http, HttpResponse } from "msw";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import {
  darkPreferencesHandler,
  handlers as defaultHandlers,
} from "../mocks/handlers";
import { Welcome } from "./Welcome";

const meta: Meta<typeof Welcome> = {
  title: "Pages/Welcome",
  component: Welcome,
  parameters: { tanstack: { router: { path: "/welcome" } } },
};

export default meta;
type Story = StoryObj<typeof Welcome>;

async function selectActivity(canvas: ReturnType<typeof within>, name: string) {
  const combobox = await canvas.findByRole("combobox", {
    name: /activity name/i,
  });
  await userEvent.click(combobox);
  const searchInput = await screen.findByPlaceholderText(/search activities/i);
  await userEvent.type(searchInput, name);
  const option = await screen.findByRole("option", {
    name: new RegExp(name, "i"),
  });
  await userEvent.click(option);
}

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(
      canvas.getByRole("heading", { level: 1, name: /welcome/i })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /log activity/i })
    ).toBeInTheDocument();
    // Momentum stats strip in header
    await expect(canvas.getByText("Last 7 days")).toBeInTheDocument();
    await expect(canvas.getByText("Weekly streak")).toBeInTheDocument();
    await expect(canvas.getByText("Last 30 days")).toBeInTheDocument();
    await expect(canvas.getByText("All time")).toBeInTheDocument();
    // Catch-up strip + heatmap + recent log sections
    await expect(
      canvas.getByRole("group", { name: /past 14 days/i })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("heading", {
        level: 2,
        name: /weekly activity heatmap/i,
      })
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("heading", { level: 2, name: /recent log/i })
    ).toBeInTheDocument();
  },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get("*/api/activities", async () => {
          await delay("infinite");
        }),
        http.get("*/api/categories", async () => {
          await delay("infinite");
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("progressbar")).toBeInTheDocument();
  },
};

export const NoActivities: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get("*/api/activities", () => HttpResponse.json([])),
        ...defaultHandlers,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(
      canvas.getByRole("heading", { name: /log your first activity/i })
    ).toBeInTheDocument();
    await expect(
      canvas.getByText(/no activities logged yet/i)
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /log activity/i })
    ).toBeInTheDocument();
    // Empty state hides the 52-week heatmap to keep first-time logging focused.
    await expect(
      canvas.queryByRole("heading", { name: /weekly activity heatmap/i })
    ).not.toBeInTheDocument();
  },
};

export const SubmitNewActivity: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Fill and submit activity form", async () => {
      await selectActivity(canvas, "Running");

      const submitBtn = canvas.getByRole("button", { name: /log activity/i });
      await userEvent.click(submitBtn);
    });

    await waitFor(async () => {
      await expect(
        screen.getByText(/logged running for feb 11/i)
      ).toBeInTheDocument();
    });
  },
};

export const OneTapQuickLogAndUndo: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    // Mocked today is Feb 12; latest activity is Feb 10 -> starts on Feb 11.
    await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-11");

    await step(
      "Tap frequent activity chip to log and advance to Feb 12",
      async () => {
        await userEvent.click(canvas.getByRole("button", { name: "Running" }));

        await waitFor(async () => {
          await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-12");
        });
      }
    );

    await step(
      "Click Undo to remove the new entry and step back to Feb 11",
      async () => {
        const undoBtn = await canvas.findByRole("button", { name: /undo/i });
        await userEvent.click(undoBtn);

        await waitFor(async () => {
          await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-11");
        });
        await waitFor(async () => {
          await expect(
            screen.getByText(/removed running/i)
          ).toBeInTheDocument();
        });
      }
    );
  },
};

export const CatchUpDayStepper: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-11");

    await step(
      "Skip day advances to Today (Feb 12) and disables further skipping",
      async () => {
        const skipBtn = canvas.getByRole("button", { name: /skip day/i });
        await userEvent.click(skipBtn);
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-12");
        await expect(skipBtn).toBeDisabled();
      }
    );

    await step("Prev moves back to Feb 11", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /previous day/i })
      );
      await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-11");
    });
  },
};

export const WithLastActivity: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get("*/api/activities", () => {
          return HttpResponse.json([
            {
              id: "test-1",
              date: "2024-02-05",
              name: "Morning Yoga",
              active: true,
            },
          ]);
        }),
        ...defaultHandlers,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(
      canvas.getAllByText(/morning yoga/i).length
    ).toBeGreaterThanOrEqual(1);
    await expect(canvas.getAllByText(/feb 5/i).length).toBeGreaterThanOrEqual(
      1
    );
    await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-06");
  },
};

export const SubmitServerError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post("*/api/activities", async () => {
          await delay(100);
          return new HttpResponse(null, { status: 500 });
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

    await step("Fill and submit activity form", async () => {
      await selectActivity(canvas, "Running");
      await userEvent.click(
        canvas.getByRole("button", { name: /log activity/i })
      );
    });

    await step(
      "Verify inline alert with Retry button and preserved selection",
      async () => {
        const alert = await canvas.findByRole("alert");
        await expect(alert).toHaveTextContent(/could not save running/i);
        await expect(
          within(alert).getByRole("button", { name: /retry/i })
        ).toBeInTheDocument();
        await expect(
          canvas.getByRole("combobox", { name: /activity name/i })
        ).toHaveTextContent("Running");
      }
    );
  },
};

export const RecentActivitiesShowDetails: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    // Running has intensity "high" -> single IntensityBadge span ("Intense")
    const intenseBadges = canvas.getAllByText("Intense");
    await expect(intenseBadges.length).toBeGreaterThanOrEqual(1);
    await expect(canvas.getAllByText("45 min").length).toBeGreaterThanOrEqual(
      1
    );
    await expect(
      canvas.getByText(/morning run in the park/i)
    ).toBeInTheDocument();
  },
};

export const FormResetAfterSubmit: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Fill the form with activity data", async () => {
      await selectActivity(canvas, "Running");
      await expect(
        canvas.getByRole("combobox", { name: /activity name/i })
      ).toHaveTextContent("Running");
    });

    await step("Submit the form", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /log activity/i })
      );
    });

    await step(
      "Verify success message and reset combobox + advanced date",
      async () => {
        await waitFor(async () => {
          await expect(
            screen.getByText(/logged running for feb 11/i)
          ).toBeInTheDocument();
        });
        await waitFor(async () => {
          await expect(
            canvas.getByRole("combobox", { name: /activity name/i })
          ).toHaveTextContent("Search activities...");
        });
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-12");
      }
    );
  },
};

export const DarkMode: Story = {
  parameters: {
    msw: {
      handlers: [darkPreferencesHandler, ...defaultHandlers],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await expect(
      canvas.getByRole("heading", { level: 1, name: /welcome/i })
    ).toBeInTheDocument();
    await expect(canvas.getByText("Last 7 days")).toBeInTheDocument();
    await expect(
      canvas.getByRole("heading", { level: 2, name: /recent log/i })
    ).toBeInTheDocument();
  },
};

export const FuzzySearch: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    const combobox = await canvas.findByRole("combobox", {
      name: /activity name/i,
    });
    await userEvent.click(combobox);
    const searchInput =
      await screen.findByPlaceholderText(/search activities/i);

    await step(
      "Browsing (empty query) keeps the category headings for context",
      async () => {
        await expect(
          document.querySelectorAll("[cmdk-group-heading]").length
        ).toBeGreaterThan(0);
      }
    );

    await step(
      "Substitution typo surfaces the right activity (guards the edit-distance path)",
      async () => {
        await userEvent.type(searchInput, "Runninh");
        await waitFor(async () => {
          await expect(
            screen.getByRole("option", { name: /running/i })
          ).toBeInTheDocument();
        });
        await expect(
          screen.queryByRole("option", { name: /swimming/i })
        ).not.toBeInTheDocument();
        await expect(
          screen.queryByRole("option", { name: /cycling/i })
        ).not.toBeInTheDocument();
      }
    );

    await step("Transposition typo also matches", async () => {
      await userEvent.clear(searchInput);
      await userEvent.type(searchInput, "Ygoa");
      await waitFor(async () => {
        await expect(
          screen.getByRole("option", { name: /yoga/i })
        ).toBeInTheDocument();
      });
      await expect(
        screen.queryByRole("option", { name: /running/i })
      ).not.toBeInTheDocument();
    });

    await step(
      "Searching flattens groups so the closest match ranks first globally",
      async () => {
        await userEvent.clear(searchInput);
        await userEvent.type(searchInput, "ding");
        await waitFor(async () => {
          await expect(
            screen.getByRole("option", { name: /reading/i })
          ).toBeInTheDocument();
        });

        const options = screen.getAllByRole("option");
        await expect(options[0]).toHaveTextContent(/reading/i);
        await expect(
          screen.getByRole("option", { name: /running/i })
        ).toBeInTheDocument();

        await expect(
          document.querySelectorAll("[cmdk-group-heading]").length
        ).toBe(0);
      }
    );

    await step("Select a typo-matched option", async () => {
      await userEvent.clear(searchInput);
      await userEvent.type(searchInput, "Runninh");
      await userEvent.click(
        await screen.findByRole("option", { name: /running/i })
      );
      await expect(combobox).toHaveTextContent("Running");
    });
  },
};
