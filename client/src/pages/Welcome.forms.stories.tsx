import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { delay, http, HttpResponse } from "msw";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { handlers } from "../mocks/handlers";
import { Welcome } from "./Welcome";

const meta: Meta<typeof Welcome> = {
  title: "Pages/Welcome/Form maintenance",
  component: Welcome,
};

export default meta;
type Story = StoryObj<typeof Welcome>;

export const InlineDetailsAndValidation: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step(
      "Submitting without an activity name announces a clear inline validation error",
      async () => {
        await userEvent.click(
          canvas.getByRole("button", { name: /log activity/i })
        );
        const alert = await canvas.findByRole("alert");
        await expect(alert).toHaveTextContent(/select an activity name/i);
        await expect(
          canvas.getByRole("combobox", { name: /activity name/i })
        ).toHaveAttribute("aria-invalid", "true");
      }
    );

    await step(
      "Expand inline optional details and verify Easy / Moderate / Intense + clearable None",
      async () => {
        const toggle = canvas.getByRole("button", {
          name: /add intensity, duration, or notes/i,
        });
        await userEvent.click(toggle);

        const easyBtn = canvas.getByRole("button", { name: "Easy" });
        const noneBtn = canvas.getByRole("button", { name: "None" });
        await userEvent.click(easyBtn);
        await expect(easyBtn).toHaveAttribute("aria-pressed", "true");

        await userEvent.click(noneBtn);
        await expect(noneBtn).toHaveAttribute("aria-pressed", "true");
        await expect(easyBtn).toHaveAttribute("aria-pressed", "false");

        await userEvent.click(canvas.getByRole("button", { name: "Moderate" }));
      }
    );

    await step(
      "Collapsing details with an invalid value blocks submit and re-expands details",
      async () => {
        await userEvent.click(canvas.getByRole("button", { name: "Running" }));
        const timeInput = canvas.getByLabelText("Time Spent (minutes)");
        await userEvent.type(timeInput, "-5");
        await userEvent.click(
          canvas.getByRole("button", { name: /hide optional details/i })
        );
        await userEvent.click(
          canvas.getByRole("button", { name: /log activity/i })
        );
        await expect(
          await canvas.findByLabelText("Time Spent (minutes)")
        ).toBeInTheDocument();
        await expect(
          await canvas.findByText(/enter minutes between 0 and 1440/i)
        ).toBeInTheDocument();
        await userEvent.clear(canvas.getByLabelText("Time Spent (minutes)"));
      }
    );

    await step(
      "Frequent chip pre-fills activity when details are open, then submit and reset",
      async () => {
        await expect(
          canvas.getByRole("combobox", { name: /activity name/i })
        ).toHaveTextContent("Running");

        const timeInput = canvas.getByLabelText("Time Spent (minutes)");
        await userEvent.type(timeInput, "35");

        const descInput = canvas.getByLabelText("Description");
        await userEvent.type(descInput, "Easy tempo");
        await expect(canvas.getByText("10/1000")).toBeInTheDocument();

        await userEvent.click(
          canvas.getByRole("button", { name: /log activity/i })
        );

        await waitFor(async () => {
          await expect(
            screen.getByText(/logged running for feb 11/i)
          ).toBeInTheDocument();
        });
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-12");
        await expect(timeInput).toHaveValue(null);
        await expect(descInput).toHaveValue("");
      }
    );

    await step(
      "Backfilling an older day advances to the next day instead of jumping to suggestedNextDate",
      async () => {
        await userEvent.click(
          canvas.getByRole("button", { name: /hide optional details/i })
        );
        // Pick Monday, Feb 5 from the 14-day catch-up strip, log Cycling -> advances to Feb 6
        await userEvent.click(
          canvas.getByRole("button", { name: /monday, feb 5/i })
        );
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-05");

        const combobox = canvas.getByRole("combobox", {
          name: /activity name/i,
        });
        await userEvent.click(combobox);
        await userEvent.click(
          await screen.findByRole("option", { name: /cycling/i })
        );
        await userEvent.click(
          canvas.getByRole("button", { name: /log activity/i })
        );

        await waitFor(async () => {
          await expect(
            screen.getByText(/logged cycling for feb 5/i)
          ).toBeInTheDocument();
        });
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-06");
      }
    );
  },
};

export const EmptyCategoriesSettingsLink: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get("*/api/categories", () => HttpResponse.json([])),
        http.get("*/api/activities", () => HttpResponse.json([])),
        ...handlers,
      ],
    },
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Skip onboarding and open Activity name combobox", async () => {
      await userEvent.click(
        await canvas.findByRole("button", { name: /skip for now/i })
      );
      const combobox = await canvas.findByRole("combobox", {
        name: /activity name/i,
      });
      await userEvent.click(combobox);
    });

    await step(
      "Popover links directly to Settings instead of dead-ending",
      async () => {
        const link = await screen.findByRole("link", {
          name: /manage categories in settings/i,
        });
        await expect(link).toHaveAttribute("href", "/settings");
      }
    );
  },
};

export const DetailedPendingAndServerError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post("*/api/activities", async () => {
          await delay(300);
          return new HttpResponse(null, { status: 500 });
        }),
        ...handlers,
      ],
    },
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step("Expand details, fill fields, and submit", async () => {
      await userEvent.click(
        canvas.getByRole("button", {
          name: /add intensity, duration, or notes/i,
        })
      );
      await userEvent.click(canvas.getByRole("button", { name: "Running" }));
      await userEvent.type(canvas.getByLabelText("Description"), "Keep me");
      await userEvent.click(
        canvas.getByRole("button", { name: /log activity/i })
      );
    });

    await step(
      "Pending state disables submit button while saving",
      async () => {
        await expect(
          await canvas.findByRole("button", { name: /logging/i })
        ).toBeDisabled();
      }
    );

    await step(
      "Server failure preserves inputs and surfaces an inline Retry button",
      async () => {
        const alert = await canvas.findByRole("alert");
        await expect(alert).toHaveTextContent(/could not save running/i);
        await expect(
          within(alert).getByRole("button", { name: /retry/i })
        ).toBeInTheDocument();
        await expect(canvas.getByLabelText("Description")).toHaveValue(
          "Keep me"
        );
        await expect(
          canvas.getByRole("combobox", { name: /activity name/i })
        ).toHaveTextContent("Running");
        await expect(
          canvas.getByRole("button", { name: /log activity/i })
        ).toBeEnabled();
      }
    );
  },
};
