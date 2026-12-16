import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { format } from "date-fns";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addActivitiesMutationOptions,
  deleteActivityMutationOptions,
  deleteAllActivitiesMutationOptions,
  editActivityMutationOptions,
} from "./actions";
import type { ActivityRecordWithId, Category } from "./types";

afterEach(() => vi.unstubAllGlobals());

const categories: Category[] = [
  {
    id: "cat-sports",
    name: "Sports",
    description: "",
    active: true,
    activityNames: ["Running", "Cycling"],
  },
  {
    id: "cat-rest",
    name: "Rest",
    description: "",
    active: false,
    activityNames: ["Reading"],
  },
];

const existingActivity: ActivityRecordWithId = {
  id: "act-1",
  date: new Date(2026, 4, 1),
  name: "Running",
  categoryId: "cat-sports",
  active: true,
  description: "Morning run",
  intensity: "high",
  timeSpent: 45,
};

function setup(options?: {
  activities?: ActivityRecordWithId[];
  categories?: Category[];
}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  if (options?.activities !== undefined) {
    queryClient.setQueryData(["activities"], options.activities);
  }
  if (options?.categories !== undefined) {
    queryClient.setQueryData(["categories"], options.categories);
  }
  return { queryClient, getAuthToken: async () => "token" };
}

describe("instant activity cache updates", () => {
  it("adds returned records directly into cached activities without refetching", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json([
          {
            id: "act-2",
            date: "2026-05-02",
            name: "Reading",
            description: "Chapter 1",
            timeSpent: 20,
          },
        ])
      )
    );
    const ctx = setup({ activities: [existingActivity], categories });
    const reads = vi.fn(async () => []);
    const stop = new QueryObserver(ctx.queryClient, {
      queryKey: ["activities"],
      queryFn: reads,
    }).subscribe(() => {});

    try {
      const created = await new MutationObserver(
        ctx.queryClient,
        addActivitiesMutationOptions(ctx)
      ).mutate([
        {
          date: "2026-05-02",
          name: "Reading",
          categoryId: "cat-rest",
          description: "Chapter 1",
          timeSpent: 20,
        },
      ]);

      expect(created).toEqual([
        {
          id: "act-2",
          date: "2026-05-02",
          name: "Reading",
          description: "Chapter 1",
          timeSpent: 20,
        },
      ]);
      expect(reads).not.toHaveBeenCalled();
      expect(ctx.queryClient.getQueryState(["activities"])?.isInvalidated).toBe(
        false
      );

      const updated = ctx.queryClient.getQueryData<ActivityRecordWithId[]>([
        "activities",
      ]);
      expect(updated).toHaveLength(2);
      expect(updated?.[0]).toMatchObject({
        id: "act-2",
        name: "Reading",
        categoryId: "cat-rest",
        active: false,
        description: "Chapter 1",
        timeSpent: 20,
      });
      expect(updated?.[0].date).toBeInstanceOf(Date);
      expect(format(updated![0].date, "yyyy-MM-dd")).toBe("2026-05-02");
      expect(updated?.[1]).toBe(existingActivity);
    } finally {
      stop();
      ctx.queryClient.clear();
    }
  });

  it("edits a cached activity in place, re-enriching category/active and dropping cleared fields", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 }))
    );
    const ctx = setup({ activities: [existingActivity], categories });
    const reads = vi.fn(async () => []);
    const stop = new QueryObserver(ctx.queryClient, {
      queryKey: ["activities"],
      queryFn: reads,
    }).subscribe(() => {});

    try {
      await new MutationObserver(
        ctx.queryClient,
        editActivityMutationOptions(ctx)
      ).mutate({
        id: "act-1",
        record: {
          date: "2026-05-03",
          name: "Reading",
          categoryId: "cat-rest",
        },
      });

      expect(reads).not.toHaveBeenCalled();
      expect(ctx.queryClient.getQueryState(["activities"])?.isInvalidated).toBe(
        false
      );

      const updated = ctx.queryClient.getQueryData<ActivityRecordWithId[]>([
        "activities",
      ]);
      expect(updated).toHaveLength(1);
      expect(updated?.[0]).toMatchObject({
        id: "act-1",
        name: "Reading",
        categoryId: "cat-rest",
        active: false,
      });
      expect(format(updated![0].date, "yyyy-MM-dd")).toBe("2026-05-03");
      expect(updated?.[0]).not.toHaveProperty("description");
      expect(updated?.[0]).not.toHaveProperty("intensity");
      expect(updated?.[0]).not.toHaveProperty("timeSpent");
    } finally {
      stop();
      ctx.queryClient.clear();
    }
  });

  it("deletes a cached activity in place without refetching or needing categories", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 }))
    );
    const secondActivity: ActivityRecordWithId = {
      id: "act-2",
      date: new Date(2026, 4, 2),
      name: "Cycling",
      categoryId: "cat-sports",
      active: true,
    };
    const ctx = setup({ activities: [existingActivity, secondActivity] });
    const reads = vi.fn(async () => []);
    const stop = new QueryObserver(ctx.queryClient, {
      queryKey: ["activities"],
      queryFn: reads,
    }).subscribe(() => {});

    try {
      await new MutationObserver(
        ctx.queryClient,
        deleteActivityMutationOptions(ctx)
      ).mutate("act-1");

      expect(reads).not.toHaveBeenCalled();
      expect(ctx.queryClient.getQueryState(["activities"])?.isInvalidated).toBe(
        false
      );
      expect(ctx.queryClient.getQueryData(["activities"])).toEqual([
        secondActivity,
      ]);
    } finally {
      stop();
      ctx.queryClient.clear();
    }
  });

  it("falls back to invalidation if categories are missing, edited ID is absent, or add response is malformed", async () => {
    // Missing categories on add
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json([{ id: "act-2", date: "2026-05-02", name: "Running" }])
      )
    );
    const noCats = setup({ activities: [existingActivity] });
    await new MutationObserver(
      noCats.queryClient,
      addActivitiesMutationOptions(noCats)
    ).mutate([
      { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
    ]);
    expect(
      noCats.queryClient.getQueryState(["activities"])?.isInvalidated
    ).toBe(true);
    noCats.queryClient.clear();

    // Missing ID on edit
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 }))
    );
    const missingId = setup({ activities: [existingActivity], categories });
    await new MutationObserver(
      missingId.queryClient,
      editActivityMutationOptions(missingId)
    ).mutate({
      id: "other-id",
      record: {
        date: "2026-05-02",
        name: "Running",
        categoryId: "cat-sports",
      },
    });
    expect(
      missingId.queryClient.getQueryState(["activities"])?.isInvalidated
    ).toBe(true);
    missingId.queryClient.clear();

    // Malformed add response (missing id)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json([{ date: "2026-05-02", name: "Running" }])
      )
    );
    const malformed = setup({ activities: [existingActivity], categories });
    await new MutationObserver(
      malformed.queryClient,
      addActivitiesMutationOptions(malformed)
    ).mutate([
      { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
    ]);
    expect(
      malformed.queryClient.getQueryState(["activities"])?.isInvalidated
    ).toBe(true);
    malformed.queryClient.clear();
  });

  it.each([409, 500])(
    "leaves cached activities intact and invalidates on uncertain HTTP %s error",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("Conflict or failure", { status }))
      );
      const ctx = setup({ activities: [existingActivity], categories });
      await expect(
        new MutationObserver(
          ctx.queryClient,
          deleteActivityMutationOptions(ctx)
        ).mutate("act-1")
      ).rejects.toMatchObject({ status });

      expect(ctx.queryClient.getQueryData(["activities"])).toEqual([
        existingActivity,
      ]);
      expect(ctx.queryClient.getQueryState(["activities"])?.isInvalidated).toBe(
        true
      );
      ctx.queryClient.clear();
    }
  );

  it("does not populate a retired or empty cache when activities were cleared in flight", async () => {
    let resolveFetch!: (value: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          })
      )
    );
    const ctx = setup({ activities: [existingActivity], categories });
    const mutation = new MutationObserver(
      ctx.queryClient,
      addActivitiesMutationOptions(ctx)
    );
    const operation = mutation.mutate([
      { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
    ]);
    await vi.waitFor(() => expect(resolveFetch).toBeDefined());

    ctx.queryClient.clear();
    resolveFetch(
      Response.json([{ id: "act-2", date: "2026-05-02", name: "Running" }])
    );
    await operation;

    expect(ctx.queryClient.getQueryCache().getAll()).toHaveLength(0);
    ctx.queryClient.clear();
  });

  it("serializes conflicting writes through the shared mutation scope", async () => {
    let resolveAdd!: (value: Response) => void;
    const order: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        order.push(init?.method ?? "");
        if (init?.method === "POST") {
          return new Promise<Response>((resolve) => {
            resolveAdd = resolve;
          });
        }
        return new Response(null, { status: 204 });
      })
    );
    const ctx = setup({ activities: [existingActivity], categories });
    const reads = vi.fn(async () => [] as ActivityRecordWithId[]);
    const stop = new QueryObserver(ctx.queryClient, {
      queryKey: ["activities"],
      queryFn: reads,
    }).subscribe(() => {});

    try {
      const addOp = new MutationObserver(
        ctx.queryClient,
        addActivitiesMutationOptions(ctx)
      ).mutate([
        { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
      ]);
      await vi.waitFor(() => expect(resolveAdd).toBeDefined());

      // Queued behind addOp via scope: { id: "user-data" }
      const deleteAllOp = new MutationObserver(
        ctx.queryClient,
        deleteAllActivitiesMutationOptions(ctx)
      ).mutate();
      expect(order).toEqual(["POST"]);

      resolveAdd(
        Response.json([{ id: "act-2", date: "2026-05-02", name: "Running" }])
      );
      await Promise.all([addOp, deleteAllOp]);

      expect(order).toEqual(["POST", "DELETE"]);
      expect(reads).toHaveBeenCalledTimes(1);
      expect(ctx.queryClient.getQueryData(["activities"])).toEqual([]);
    } finally {
      stop();
      ctx.queryClient.clear();
    }
  });

  it("refreshes if an external refetch updates activities while a write is in flight", async () => {
    let resolveAdd!: (value: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveAdd = resolve;
          })
      )
    );
    const ctx = setup({ categories });
    ctx.queryClient.setQueryData(["activities"], [existingActivity], {
      updatedAt: 1000,
    });
    const reads = vi.fn(async () => [existingActivity]);
    const stop = new QueryObserver(ctx.queryClient, {
      queryKey: ["activities"],
      queryFn: reads,
    }).subscribe(() => {});

    try {
      const addOp = new MutationObserver(
        ctx.queryClient,
        addActivitiesMutationOptions(ctx)
      ).mutate([
        { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
      ]);
      await vi.waitFor(() => expect(resolveAdd).toBeDefined());

      // Simulate an external refetch completing mid-write (advancing dataUpdatedAt)
      await ctx.queryClient.refetchQueries({ queryKey: ["activities"] });
      expect(reads).toHaveBeenCalledTimes(1);

      resolveAdd(
        Response.json([{ id: "act-2", date: "2026-05-02", name: "Running" }])
      );
      await addOp;

      expect(reads).toHaveBeenCalledTimes(2);
    } finally {
      stop();
      ctx.queryClient.clear();
    }
  });

  it("refreshes expired history instead of marking stale data fresh, and preserves dataUpdatedAt when fresh", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json([{ id: "act-2", date: "2026-05-02", name: "Running" }])
      )
    );
    const staleTime = 10 * 60_000;
    const freshTimestamp = Date.now() - 2 * 60_000;
    const freshCtx = setup({ categories });
    freshCtx.queryClient.setQueryData(["activities"], [existingActivity], {
      updatedAt: freshTimestamp,
    });
    const freshReads = vi.fn(async () => [existingActivity]);
    const stopFresh = new QueryObserver(freshCtx.queryClient, {
      queryKey: ["activities"],
      queryFn: freshReads,
      staleTime,
    }).subscribe(() => {});

    try {
      await new MutationObserver(
        freshCtx.queryClient,
        addActivitiesMutationOptions(freshCtx)
      ).mutate([
        { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
      ]);
      expect(freshReads).not.toHaveBeenCalled();
      expect(
        freshCtx.queryClient.getQueryState(["activities"])?.dataUpdatedAt
      ).toBe(freshTimestamp);
    } finally {
      stopFresh();
      freshCtx.queryClient.clear();
    }

    const expiredCtx = setup({ categories });
    const externalRecord: ActivityRecordWithId = {
      id: "act-remote",
      date: new Date(2026, 4, 2),
      name: "Cycling",
      categoryId: "cat-sports",
      active: true,
    };
    const expiredReads = vi.fn(async () => [externalRecord, existingActivity]);
    expiredCtx.queryClient.setQueryData(["activities"], [existingActivity]);
    const stopExpired = new QueryObserver(expiredCtx.queryClient, {
      queryKey: ["activities"],
      queryFn: expiredReads,
      staleTime,
    }).subscribe(() => {});
    // Simulate the tab staying mounted past staleTime without refetching
    expiredCtx.queryClient.setQueryData(["activities"], [existingActivity], {
      updatedAt: Date.now() - staleTime - 60_000,
    });
    expect(expiredReads).not.toHaveBeenCalled();

    try {
      await new MutationObserver(
        expiredCtx.queryClient,
        addActivitiesMutationOptions(expiredCtx)
      ).mutate([
        { date: "2026-05-02", name: "Running", categoryId: "cat-sports" },
      ]);
      expect(expiredReads).toHaveBeenCalledTimes(1);
      expect(expiredCtx.queryClient.getQueryData(["activities"])).toEqual([
        externalRecord,
        existingActivity,
      ]);
    } finally {
      stopExpired();
      expiredCtx.queryClient.clear();
    }
  });
});
