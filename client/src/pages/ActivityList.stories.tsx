import type { Meta, StoryObj } from "@storybook/tanstack-react";
import { delay, http, HttpResponse } from "msw";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import {
  darkPreferencesHandler,
  handlers as defaultHandlers,
} from "../mocks/handlers";
import { ActivityList } from "./ActivityList";

const meta: Meta<typeof ActivityList> = {
  title: "Pages/ActivityList",
  component: ActivityList,
  parameters: { tanstack: { router: { path: "/activity-list" } } },
};

export default meta;
type Story = StoryObj<typeof ActivityList>;

export const Default: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Verify page header is visible", async () => {
      await expect(canvas.getByText("Activity History")).toBeInTheDocument();
      await expect(
        canvas.getByPlaceholderText(/search activities/i)
      ).toBeInTheDocument();
    });

    await step("Verify activity list has content", async () => {
      await expect(canvas.getByText(/of 30 activities/i)).toBeInTheDocument();
    });
  },
};

export const Mobile: Story = {
  globals: {
    viewport: {
      value: "mobile2",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText("All Activities");
    await expect(canvas.getByText("Activity History")).toBeInTheDocument();
  },
};

export const Loading: Story = {
  parameters: {
    tanstack: {
      router: {
        routeOverrides: {
          "/_authenticated/activity-list": { loader: () => undefined },
        },
      },
    },
    msw: {
      handlers: [
        http.get("*/api/activities", async () => {
          await delay("infinite");
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole("progressbar")).toBeInTheDocument();
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get("*/api/activities", () => {
          return new HttpResponse(null, { status: 500 });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText(/something went wrong/i);
    await expect(
      canvas.getByRole("button", { name: /try again/i })
    ).toBeInTheDocument();
  },
};

export const RetryAfterError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(
          "*/api/activities",
          () => new HttpResponse(null, { status: 500 }),
          { once: true }
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("heading", { name: "Something Went Wrong" });
    await userEvent.click(canvas.getByRole("button", { name: "Try Again" }));
    await expect(await canvas.findByText("All Activities")).toBeVisible();
  },
};

export const EmptyState: Story = {
  parameters: {
    msw: {
      handlers: [http.get("*/api/activities", () => HttpResponse.json([]))],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(async () => {
      await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    });
    await expect(canvas.getByText(/Quick add/i)).toBeInTheDocument();
  },
};

export const PaginationInteraction: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");
    await expect(canvas.getByText(/1–10 of/i)).toBeInTheDocument();

    await step("Navigate to next page and back", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /go to next page/i })
      );
      await canvas.findByText(/11–20 of/i);

      await userEvent.click(
        canvas.getByRole("button", { name: /go to previous page/i })
      );
      await canvas.findByText(/1–10 of/i);
    });
  },
};

export const EditRowInteraction: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open and close edit dialog", async () => {
      const editButtons = canvas.getAllByRole("button", { name: /edit/i });
      await userEvent.click(editButtons[0]);

      await waitFor(async () => {
        await expect(
          screen.getByRole("button", { name: /save changes/i })
        ).toBeInTheDocument();
        await expect(
          screen.getByRole("button", { name: /cancel/i })
        ).toBeInTheDocument();
      });

      const dialog = within(screen.getByRole("dialog"));
      await expect(
        dialog.getByRole("combobox", { name: /activity name/i })
      ).toHaveTextContent("Running");
      await expect(
        dialog.getByRole("button", { name: "Intense" })
      ).toHaveAttribute("aria-pressed", "true");
      await expect(dialog.getByLabelText("Time Spent (minutes)")).toHaveValue(
        45
      );
      await expect(dialog.getByLabelText("Description")).toHaveValue(
        "Morning run in the park, felt great!"
      );
      await expect(dialog.getByText("36/1000")).toBeInTheDocument();
      const saveButton = dialog.getByRole("button", { name: /save changes/i });
      await expect(saveButton).toBeDisabled();

      // Invalid duration surfaces error and keeps Save disabled; clearing intensity enables Save.
      const timeInput = dialog.getByLabelText("Time Spent (minutes)");
      await userEvent.clear(timeInput);
      await userEvent.type(timeInput, "-1");
      await expect(
        await dialog.findByText(/enter minutes between 0 and 1440/i)
      ).toBeInTheDocument();
      await expect(saveButton).toBeDisabled();

      await userEvent.clear(timeInput);
      await userEvent.type(timeInput, "45");
      await userEvent.click(dialog.getByRole("button", { name: "None" }));
      await expect(
        dialog.getByRole("button", { name: "None" })
      ).toHaveAttribute("aria-pressed", "true");
      await expect(saveButton).toBeEnabled();

      await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

      await waitFor(async () => {
        await expect(
          screen.queryByRole("button", { name: /save changes/i })
        ).not.toBeInTheDocument();
      });
    });
  },
};

export const EditRowSavesAndUpdates: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step(
      "Edit first activity from Running to Cycling and verify table updates",
      async () => {
        // The first row (most recent activity) is "Running"
        // Verify it's there before editing
        const rows = canvas.getAllByTestId("activity-row");
        await expect(within(rows[0]).getByText("Running")).toBeInTheDocument();

        // Click the edit button for the first row
        const editButtons = canvas.getAllByRole("button", { name: /edit/i });
        await userEvent.click(editButtons[0]);

        // Wait for dialog to open
        await screen.findByRole("button", { name: /save changes/i });

        // Open the activity name combobox and select "Cycling"
        const combobox = screen.getByRole("combobox", {
          name: /activity name/i,
        });
        await userEvent.click(combobox);

        const cyclingOption = await screen.findByRole("option", {
          name: /cycling/i,
        });
        await userEvent.click(cyclingOption);

        // Save changes
        await userEvent.click(
          screen.getByRole("button", { name: /save changes/i })
        );

        // Dialog should close
        await waitFor(async () => {
          await expect(
            screen.queryByRole("heading", { level: 2, name: /edit activity/i })
          ).not.toBeInTheDocument();
        });

        // The first row should now show "Cycling" instead of "Running"
        await waitFor(async () => {
          const updatedRows = canvas.getAllByTestId("activity-row");
          await expect(
            within(updatedRows[0]).getByText("Cycling")
          ).toBeInTheDocument();
        });
      }
    );
  },
};

export const DeleteRowInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");
    canvas.getByText(/1–10 of 30/i);

    const deleteButtons = canvas.getAllByRole("button", { name: /^delete$/i });
    await userEvent.click(deleteButtons[0]);

    await waitFor(
      async () => {
        await expect(canvas.getByText(/1–10 of 29/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  },
};

export const DateFilterInteraction: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open date range picker", async () => {
      const dateButton = canvas.getByRole("button", { name: /all time/i });
      await expect(dateButton).toBeInTheDocument();
      await userEvent.click(dateButton);

      await waitFor(async () => {
        await expect(screen.getByText("Select Date Range")).toBeInTheDocument();
      });
    });

    await step("Apply Last Week preset", async () => {
      await userEvent.click(screen.getByRole("button", { name: /last week/i }));

      await waitFor(async () => {
        await expect(
          screen.queryByText("Select Date Range")
        ).not.toBeInTheDocument();
      });
    });

    await step("Verify filtered results", async () => {
      await waitFor(async () => {
        await expect(canvas.getByText("All Activities")).toBeInTheDocument();
      });
    });
  },
};

export const DateFilterInvalidRange: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open date range picker", async () => {
      await userEvent.click(canvas.getByRole("button", { name: /all time/i }));
      await waitFor(async () => {
        await expect(screen.getByText("Select Date Range")).toBeInTheDocument();
      });
    });

    await step("Set end date before start date", async () => {
      const fromInput = screen.getByLabelText("From") as HTMLInputElement;
      const toInput = screen.getByLabelText("To") as HTMLInputElement;

      await userEvent.clear(fromInput);
      await userEvent.type(fromInput, "2024-12-31");
      await userEvent.clear(toInput);
      await userEvent.type(toInput, "2024-01-01");
    });

    await step("Verify error and Apply button disabled", async () => {
      await waitFor(async () => {
        await expect(
          screen.getByText(/start date must be before/i)
        ).toBeInTheDocument();
      });

      await expect(
        screen.getByRole("button", { name: /apply/i })
      ).toBeDisabled();
    });
  },
};

export const ExportActivities: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    const exportButton = canvas.getByRole("button", { name: /export/i });
    await expect(exportButton).toBeEnabled();

    await userEvent.click(exportButton);

    // Focus should remain on the export button after export completes
    await waitFor(async () => {
      await expect(exportButton).not.toHaveAttribute("aria-disabled", "true");
    });
    await waitFor(async () => {
      await expect(exportButton).toHaveFocus();
    });
  },
};

export const UploadDialogInteraction: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open and close upload dialog", async () => {
      await userEvent.click(canvas.getByRole("button", { name: /upload/i }));

      await waitFor(async () => {
        await expect(screen.getByText(/import data/i)).toBeInTheDocument();
      });

      await userEvent.click(screen.getByRole("button", { name: /close/i }));

      await waitFor(async () => {
        await expect(
          screen.queryByText(/import data/i)
        ).not.toBeInTheDocument();
      });
    });
  },
};

export const FileUploadFileTooLarge: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open upload dialog", async () => {
      await userEvent.click(canvas.getByRole("button", { name: /upload/i }));
      await screen.findByText(/import data/i);
    });

    await step("Upload file larger than 1MB and verify error", async () => {
      const largeContent = "x".repeat(1001 * 1024);
      const largeFile = new File([largeContent], "large.json", {
        type: "application/json",
      });

      const fileInput = screen.getByLabelText(/select file/i, {
        selector: "input",
      });
      await userEvent.upload(fileInput, largeFile);

      await waitFor(async () => {
        await expect(screen.getByText(/file too large/i)).toBeInTheDocument();
      });
    });
  },
};

export const FileUploadInvalidFormat: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open upload dialog", async () => {
      await userEvent.click(canvas.getByRole("button", { name: /upload/i }));
      await screen.findByText(/import data/i);
    });

    await step("Upload non-JSON file and verify error", async () => {
      const textFile = new File(["hello world"], "test.txt", {
        type: "text/plain",
      });

      const fileInput = screen.getByLabelText(/select file/i, {
        selector: "input",
      });
      await userEvent.upload(fileInput, textFile);

      await waitFor(async () => {
        await expect(
          screen.getByText(/unsupported format/i)
        ).toBeInTheDocument();
      });
    });
  },
};

export const DeleteAllInteraction: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step("Open and cancel delete all dialog", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: /delete all/i })
      );

      await waitFor(async () => {
        await expect(
          screen.getByText(/delete all activities\?/i)
        ).toBeInTheDocument();
      });

      await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

      await waitFor(async () => {
        await expect(
          screen.queryByText(/delete all activities\?/i)
        ).not.toBeInTheDocument();
      });
    });
  },
};

export const CategoryBadgesDisplay: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step(
      "Category badge is shown next to the activity name",
      async () => {
        // First row (most recent) is "Running", which belongs to "Sports".
        // Categories load asynchronously, so wait for the badge to appear.
        await waitFor(async () => {
          const rows = canvas.getAllByTestId("activity-row");
          await expect(
            within(rows[0]).getByText("Running")
          ).toBeInTheDocument();
          await expect(within(rows[0]).getByText("Sports")).toBeInTheDocument();
        });
      }
    );

    await step(
      "Activities from other categories show their badge",
      async () => {
        // Reading → Learning, Meditation → Wellness appear on the first page.
        // Scope the badge assertions to the activity row containing the matching
        // activity, so this proves the badge is rendered next to the activity
        // (not just present somewhere in the story).
        await waitFor(async () => {
          const rows = canvas.getAllByTestId("activity-row");
          const readingRow = rows.find((row) =>
            within(row).queryByText("Reading")
          );
          const meditationRow = rows.find((row) =>
            within(row).queryByText("Meditation")
          );
          await expect(readingRow).toBeDefined();
          await expect(meditationRow).toBeDefined();
          await expect(
            within(readingRow as HTMLElement).getByText("Learning")
          ).toBeInTheDocument();
          await expect(
            within(meditationRow as HTMLElement).getByText("Wellness")
          ).toBeInTheDocument();
        });
      }
    );
  },
};

export const DetailFieldsDisplay: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    // Running activity has intensity: "high" → label "Intense"
    // IntensityBadge renders two spans (light + dark mode), so use getAllByText
    const intenseBadges = canvas.getAllByText("Intense");
    await expect(intenseBadges.length).toBeGreaterThanOrEqual(1);

    // Running's timeSpent is 45
    const durationTexts = canvas.getAllByText("45 min");
    await expect(durationTexts.length).toBeGreaterThanOrEqual(1);

    // At least one description is visible
    const descriptions = canvas.getAllByText(/morning run in the park/i);
    await expect(descriptions.length).toBeGreaterThanOrEqual(1);
  },
};

export const KeyboardFocusRestoration: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    await canvas.findByText("All Activities");

    await step(
      "Upload dialog: Tab to button, open, close with Escape, focus returns to trigger",
      async () => {
        // Tab order: All time, search input, Export, Upload
        await userEvent.tab();
        await userEvent.tab();
        await userEvent.tab();
        await userEvent.tab();

        const uploadButton = canvas.getByRole("button", { name: /upload/i });
        await expect(uploadButton).toHaveFocus();

        await userEvent.keyboard("{Enter}");
        await screen.findByText(/import data/i);

        await userEvent.keyboard("{Escape}");
        await waitFor(async () => {
          await expect(
            screen.queryByText(/import data/i)
          ).not.toBeInTheDocument();
        });

        await waitFor(async () => {
          await expect(uploadButton).toHaveFocus();
        });
      }
    );

    await step(
      "Delete All dialog: Tab to button, open, close with Escape, focus returns to trigger",
      async () => {
        // One more Tab from Upload → Delete All
        await userEvent.tab();

        const deleteAllButton = canvas.getByRole("button", {
          name: /delete all/i,
        });
        await expect(deleteAllButton).toHaveFocus();

        await userEvent.keyboard("{Enter}");
        await waitFor(async () => {
          await expect(
            screen.getByText(/delete all activities\?/i)
          ).toBeInTheDocument();
        });

        await userEvent.keyboard("{Escape}");
        await waitFor(async () => {
          await expect(
            screen.queryByText(/delete all activities\?/i)
          ).not.toBeInTheDocument();
        });

        await waitFor(async () => {
          await expect(deleteAllButton).toHaveFocus();
        });
      }
    );

    await step(
      "Edit dialog: Tab to Edit button, open, close with Escape, focus returns to Edit button",
      async () => {
        // Tab from Delete All → first Edit button
        await userEvent.tab();

        const editButtons = canvas.getAllByRole("button", { name: /edit/i });
        const firstEditButton = editButtons[0];
        await expect(firstEditButton).toHaveFocus();

        await userEvent.keyboard("{Enter}");
        await screen.findByText(/edit activity/i);

        await userEvent.keyboard("{Escape}");
        await waitFor(async () => {
          await expect(
            screen.queryByText(/edit activity/i)
          ).not.toBeInTheDocument();
        });

        // Re-query after dialog close since DOM may have re-rendered
        await waitFor(async () => {
          const currentEditButtons = canvas.getAllByRole("button", {
            name: /edit/i,
          });
          await expect(currentEditButtons[0]).toHaveFocus();
        });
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

    await expect(canvas.getByPlaceholderText(/search/i)).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /all time/i })
    ).toBeInTheDocument();
  },
};
