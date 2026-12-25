import type { Decorator, Preview } from "@storybook/tanstack-react";
import MockDate from "mockdate";
import { RequestHandler } from "msw";
import { mswLoader } from "msw-storybook-addon/csf3";
import { setupWorker } from "msw/browser";
import { toast } from "sonner";
import { configure } from "storybook/test";
import * as z from "zod/mini";
import "../src/app/globals.css";
import { authActions } from "../src/mocks/auth";
import { REFERENCE_DATE } from "../src/mocks/data/activities";
import {
  handlers,
  resetActivities,
  resetCategories,
  resetPreferences,
} from "../src/mocks/handlers";
import {
  createStoryServices,
  routeTree,
  StoryLayout,
  withStoryServices,
} from "./tanstack";

const mockedDate = new Date(REFERENCE_DATE);
mockedDate.setDate(mockedDate.getDate() + 2);
MockDate.set(mockedDate);
configure({ asyncUtilTimeout: 6000 });

const loadMocks = mswLoader(async () => {
  const worker = setupWorker();
  await worker.start({ onUnhandledRequest: "bypass" });
  return worker;
});

function resetStoryData() {
  toast.dismiss();
  resetActivities();
  resetCategories();
  resetPreferences();
  authActions.signInWithGoogle.mockReset();
  authActions.signInWithEmail.mockReset();
  authActions.signUp.mockReset();
}

const preview: Preview<typeof routeTree> = {
  parameters: {
    a11y: { test: "error" },
    msw: { handlers },
    tanstack: {
      router: {
        route: routeTree,
        path: "/welcome",
        context: ({
          storyContext,
        }: {
          storyContext: Parameters<Decorator>[1];
        }) => storyContext.loaded.services.routerContext,
        routeOverrides: { "/_authenticated": { component: StoryLayout } },
      },
    },
  },
  decorators: [withStoryServices],
  loaders: [
    async (context) => {
      resetStoryData();
      const mswParam = context.parameters.msw;
      const overrides = z
        .array(z.instanceof(RequestHandler))
        .parse(Array.isArray(mswParam) ? mswParam : (mswParam?.handlers ?? []));
      await loadMocks({
        ...context,
        parameters: {
          ...context.parameters,
          msw: { handlers: [...overrides, ...handlers] },
        },
      });
      return {
        services: createStoryServices(
          context.parameters.tanstack?.router?.path ?? "/welcome"
        ),
      };
    },
  ],
};

export default preview;
