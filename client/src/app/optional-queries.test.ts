import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { preferencesQueryOptions } from "../data/queryOptions";
import { createAppRouter } from "./router";
import { createTestAuth, requestUrl } from "./test-auth";

const defaultPrefs = {
  groupByCategory: true,
  funAnimations: true,
  isLightTheme: true,
};

describe("optional route queries", { timeout: 15_000 }, () => {
  let queryClient: QueryClient;
  const auth = createTestAuth().auth;
  const getAuthToken = () => auth.getIdToken();
  const preferences = preferencesQueryOptions(getAuthToken);
  const fetchMock = vi.fn<typeof fetch>();
  const create = (path = "/compare") =>
    createAppRouter(
      { queryClient, authService: auth, getAuthToken },
      createMemoryHistory({ initialEntries: [path] })
    );
  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.stubGlobal("window", { location: { origin: "https://example.test" } });
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    queryClient.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("keeps optional preference refetch failures out of the route error boundary", async () => {
    const error = new Error("Network unavailable");
    queryClient.setQueryData(["activities"], []);
    fetchMock.mockImplementation((url) =>
      requestUrl(url).includes("/preferences")
        ? Promise.reject(error)
        : Promise.resolve(Response.json([]))
    );
    const router = create();
    await router.load();
    expect(router.state.matches.at(-1)?.status).toBe("success");
    await vi.waitFor(() =>
      expect(queryClient.getQueryState(preferences.queryKey)).toMatchObject({
        status: "error",
        error,
        data: undefined,
      })
    );
    expect(console.error).toHaveBeenCalledWith(
      "Preferences prefetch failed",
      error
    );
  });

  it.each(["/welcome", "/charts", "/compare"])(
    "does not report disposed optional requests as failures on %s",
    async (path) => {
      if (path !== "/welcome") {
        queryClient.setQueryData(["activities"], []);
      }
      fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
      const router = create(path);
      await router.load();
      await queryClient.cancelQueries();
      expect(console.error).not.toHaveBeenCalled();
    }
  );

  it("does not turn a preference server failure into successful default settings", async () => {
    queryClient.setQueryData(["activities"], []);
    fetchMock.mockImplementation(async (url) =>
      requestUrl(url).includes("/bootstrap") ||
      requestUrl(url).includes("/preferences")
        ? new Response("Unavailable", { status: 503 })
        : Response.json([])
    );
    await create().load();
    await vi.waitFor(() =>
      expect(queryClient.getQueryState(preferences.queryKey)).toMatchObject({
        status: "error",
        data: undefined,
      })
    );
  });

  it("does not wait for optional preferences that remain pending", async () => {
    queryClient.setQueryData(["activities"], []);
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    const router = create();
    await router.load();
    expect(router.state.matches.at(-1)?.status).toBe("success");
    expect(queryClient.getQueryState(preferences.queryKey)).toMatchObject({
      status: "pending",
      fetchStatus: "fetching",
    });
  });

  it("reuses infinite-freshness preferences and refetches them via /api/preferences after invalidation", async () => {
    const next = { ...defaultPrefs, isLightTheme: false };
    fetchMock.mockImplementation(async (url) => {
      if (requestUrl(url).includes("/bootstrap")) {
        return Response.json({
          activities: [],
          categories: [],
          preferences: defaultPrefs,
        });
      }
      return Response.json(
        requestUrl(url).includes("/preferences") ? next : []
      );
    });
    const router = create();
    await router.load();
    expect(queryClient.getQueryData(preferences.queryKey)).toEqual(
      defaultPrefs
    );
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        requestUrl(url).includes("/preferences")
      )
    ).toHaveLength(0);
    await queryClient.invalidateQueries({
      queryKey: preferences.queryKey,
      refetchType: "none",
    });
    await router.invalidate();
    await vi.waitFor(() =>
      expect(queryClient.getQueryData(preferences.queryKey)).toEqual(next)
    );
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        requestUrl(url).includes("/preferences")
      )
    ).toHaveLength(1);
  });

  it("coalesces dashboard preferences, categories, and activities into one /api/bootstrap request", async () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    const router = create("/welcome");
    await router.load();
    const urls = fetchMock.mock.calls.map(([url]) => requestUrl(url));
    expect(urls).toEqual(["/api/bootstrap"]);
    expect(router.state.matches.at(-1)?.status).toBe("success");
    const context = router.state.matches.find(
      (match) => match.routeId === "/_authenticated/welcome"
    )!.context;
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: context.activitiesQuery.queryKey })?.options.queryFn
    ).toBe(context.activitiesQuery.queryFn);
  });

  it("preserves dashboard failures in their respective query caches", async () => {
    const error = new Error("Dashboard unavailable");
    fetchMock.mockRejectedValue(error);
    const router = create("/welcome");
    await router.load();
    const context = router.state.matches.find(
      (match) => match.routeId === "/_authenticated/welcome"
    )!.context;
    await vi.waitFor(() => {
      for (const options of [
        context.categoriesQuery,
        context.activitiesQuery,
      ]) {
        expect(queryClient.getQueryState(options.queryKey)).toMatchObject({
          status: "error",
          error,
        });
      }
    });
  });

  it("starts a fresh bootstrap request immediately after cancelling an aborted one", async () => {
    let calls = 0;
    fetchMock.mockImplementation((_url, init) => {
      calls += 1;
      if (calls === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        });
      }
      return Promise.resolve(
        Response.json({
          activities: [],
          categories: [],
          preferences: defaultPrefs,
        })
      );
    });
    const router = create("/welcome");
    await router.load();
    const context = router.state.matches.find(
      (match) => match.routeId === "/_authenticated/welcome"
    )!.context;
    await queryClient.cancelQueries();
    const activities = await queryClient.query(context.activitiesQuery);
    expect(activities).toEqual([]);
    expect(calls).toBe(2);
  });
});
