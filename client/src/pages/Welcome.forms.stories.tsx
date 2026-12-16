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

export const ValidationErrorOnEmptySubmit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await userEvent.click(
      canvas.getByRole("button", { name: /log activity/i })
    );
    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent(/select an activity name/i);
    await expect(
      canvas.getByRole("combobox", { name: /activity name/i })
    ).toHaveAttribute("aria-invalid", "true");
  },
};

export const InlineDetailsSubmitAndReset: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    await step(
      "Expand optional details, toggle intensity (including None), and pre-fill via frequent chip",
      async () => {
        await userEvent.click(
          canvas.getByRole("button", {
            name: /add intensity, duration, or notes/i,
          })
        );

        const easyBtn = canvas.getByRole("button", { name: "Easy" });
        const noneBtn = canvas.getByRole("button", { name: "None" });
        await userEvent.click(easyBtn);
        await expect(easyBtn).toHaveAttribute("aria-pressed", "true");

        await userEvent.click(noneBtn);
        await expect(noneBtn).toHaveAttribute("aria-pressed", "true");
        await expect(easyBtn).toHaveAttribute("aria-pressed", "false");

        await userEvent.click(canvas.getByRole("button", { name: "Moderate" }));
        await userEvent.click(canvas.getByRole("button", { name: "Running" }));
        await expect(
          canvas.getByRole("combobox", { name: /activity name/i })
        ).toHaveTextContent("Running");
      }
    );

    await step(
      "Submit detailed activity and verify fields reset while date advances",
      async () => {
        const timeInput = canvas.getByLabelText("Time Spent (minutes)");
        await userEvent.type(timeInput, "35");

        const descInput = canvas.getByLabelText("Description");
        await userEvent.type(descInput, "Easy tempo");
        await expect(canvas.getByText("10/1000")).toBeInTheDocument();

        await userEvent.click(
          canvas.getByRole("button", { name: /log activity/i })
        );

        await expect(await canvas.findByRole("status")).toHaveTextContent(
          /logged running for feb 11/i
        );
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-12");
        await expect(timeInput).toHaveValue(null);
        await expect(descInput).toHaveValue("");
      }
    );
  },
};

export const CollapsedInvalidDetailsReexpandOnSubmit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(
      await canvas.findByRole("button", {
        name: /add intensity, duration, or notes/i,
      })
    );
    await userEvent.click(canvas.getByRole("button", { name: "Running" }));
    await userEvent.type(canvas.getByLabelText("Time Spent (minutes)"), "-5");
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
  },
};

export const BackfillOlderDayAdvancesByOne: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    // Pick Monday, Feb 5 from the 14-day catch-up strip, log Cycling -> advances to Feb 6
    await userEvent.click(
      canvas.getByRole("button", { name: /monday, feb 5/i })
    );
    await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-05");

    await userEvent.click(
      canvas.getByRole("combobox", { name: /activity name/i })
    );
    await userEvent.click(
      await screen.findByRole("option", { name: /cycling/i })
    );
    await userEvent.click(
      canvas.getByRole("button", { name: /log activity/i })
    );

    await expect(await canvas.findByRole("status")).toHaveTextContent(
      /logged cycling for feb 5/i
    );
    await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-06");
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

export const DetailedPendingAndRetryRecovery: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(
          "*/api/activities",
          async () => {
            await delay(300);
            return new HttpResponse(null, { status: 500 });
          },
          { once: true }
        ),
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
      "Server failure preserves inputs and Retry submits edits made before retrying",
      async () => {
        const alert = await canvas.findByRole("alert");
        await expect(alert).toHaveTextContent(/could not save running/i);
        const descInput = canvas.getByLabelText("Description");
        await expect(descInput).toHaveValue("Keep me");
        await expect(
          canvas.getByRole("combobox", { name: /activity name/i })
        ).toHaveTextContent("Running");

        await userEvent.type(descInput, " updated");
        await userEvent.click(
          within(alert).getByRole("button", { name: /retry/i })
        );

        await expect(await canvas.findByRole("status")).toHaveTextContent(
          /logged running for feb 11/i
        );
        await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
        await expect(canvas.getByLabelText("Date")).toHaveValue("2024-02-12");
        await expect(descInput).toHaveValue("");
        await expect(
          await canvas.findByText("Keep me updated")
        ).toBeInTheDocument();
      }
    );
  },
};
