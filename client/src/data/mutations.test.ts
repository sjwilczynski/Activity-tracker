import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { afterEach, expect, expectTypeOf, it, vi } from "vitest";
import {
  addActivitiesMutationOptions,
  deleteAllActivitiesMutationOptions,
  deleteCategoryMutationOptions,
  editActivityMutationOptions,
  renameActivityMutationOptions,
} from "./actions";
import type { ActivityRecordServer, ActivityRecordWithId } from "./types";

afterEach(() => vi.unstubAllGlobals());

function observeFamilies(client: QueryClient) {
  const reads: string[] = [];
  const stops = ["activities", "categories", "preferences"].map((key) => {
    client.setQueryData([key], []);
    return new QueryObserver(client, {
      queryKey: [key],
      staleTime: Infinity,
      queryFn: async () => {
        reads.push(key);
        return [];
      },
    }).subscribe(() => {});
  });
  return { reads, stop: () => stops.forEach((stop) => stop()) };
}

it("adds through a native mutation and patches cached activities without refetching", async () => {
  const client = new QueryClient();
  const { reads, stop } = observeFamilies(client);
  client.setQueryData(
    ["categories"],
    [
      {
        id: "sports",
        name: "Sports",
        description: "",
        active: true,
        activityNames: ["Running"],
      },
    ]
  );
  const fetch = vi.fn(async () =>
    Response.json([{ id: "created-1", date: "2026-09-06", name: "Running" }])
  );
  vi.stubGlobal("fetch", fetch);
  const observer = new MutationObserver(
    client,
    addActivitiesMutationOptions({
      queryClient: client,
      getAuthToken: async () => "token",
    })
  );
  try {
    await expect(
      observer.mutate([
        { date: "2026-09-06", name: "Running", categoryId: "sports" },
      ])
    ).resolves.toEqual([
      { id: "created-1", date: "2026-09-06", name: "Running" },
    ]);
    expect(observer.getCurrentResult().isSuccess).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(reads).toEqual([]);
    expect(client.getQueryData<ActivityRecordWithId[]>(["activities"])).toEqual(
      [
        expect.objectContaining({
          id: "created-1",
          name: "Running",
          categoryId: "sports",
          active: true,
        }),
      ]
    );
  } finally {
    stop();
    client.clear();
  }
});

it("refreshes each active family once after both ordered category deletion writes", async () => {
  const client = new QueryClient();
  const { reads, stop } = observeFamilies(client);
  const fetch = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  try {
    await new MutationObserver(
      client,
      deleteCategoryMutationOptions({
        queryClient: client,
        getAuthToken: async () => "token",
      })
    ).mutate({ id: "sports", mode: "delete" });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(reads.sort()).toEqual(["activities", "categories"]);
  } finally {
    stop();
    client.clear();
  }
});

it("does not reinterpret a committed command when caller-owned variables change", async () => {
  const client = new QueryClient();
  client.setQueryData(
    ["activities"],
    [
      {
        id: "entry-1",
        date: new Date(2026, 8, 6),
        name: "Running",
        categoryId: "sports",
        active: true,
      },
    ]
  );
  client.setQueryData(
    ["categories"],
    [
      {
        id: "sports",
        name: "Sports",
        description: "",
        active: true,
        activityNames: ["Running", "Swimming"],
      },
    ]
  );
  const record = {
    date: "2026-09-07",
    name: "Swimming",
    categoryId: "sports",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      record.name = "";
      return new Response(null, { status: 204 });
    })
  );
  try {
    await expect(
      new MutationObserver(
        client,
        editActivityMutationOptions({
          queryClient: client,
          getAuthToken: async () => "token",
        })
      ).mutate({ id: "entry-1", record })
    ).resolves.toBeUndefined();
    expect(
      client.getQueryData<ActivityRecordWithId[]>(["activities"])?.[0].name
    ).toBe("Swimming");
  } finally {
    client.clear();
  }
});

it("binds each use of the same mutation definition to its own account and cache", async () => {
  const alice = new QueryClient();
  const bob = new QueryClient();
  alice.setQueryData(["activities"], []);
  alice.setQueryData(["categories"], []);
  bob.setQueryData(["activities"], []);
  bob.setQueryData(["categories"], []);
  let seq = 0;
  const fetch = vi.fn<typeof globalThis.fetch>(async () =>
    Response.json([
      { id: `created-${++seq}`, date: "2026-09-06", name: "Running" },
    ])
  );
  vi.stubGlobal("fetch", fetch);
  const forAccount = (queryClient: QueryClient, token: string) =>
    new MutationObserver(
      queryClient,
      addActivitiesMutationOptions({
        queryClient,
        getAuthToken: async () => token,
      })
    );
  const aliceMutation = forAccount(alice, "alice-token");
  const bobMutation = forAccount(bob, "bob-token");
  const records = [
    { date: "2026-09-06", name: "Running", categoryId: "sports" },
  ];
  try {
    await aliceMutation.mutate(records);
    expect(
      alice.getQueryData<ActivityRecordWithId[]>(["activities"])
    ).toHaveLength(1);
    expect(bob.getQueryData<ActivityRecordWithId[]>(["activities"])).toEqual(
      []
    );
    await bobMutation.mutate(records);
    expect(
      bob.getQueryData<ActivityRecordWithId[]>(["activities"])
    ).toHaveLength(1);
    expect(
      fetch.mock.calls.map(([, init]) =>
        new Headers(init?.headers).get("x-auth-token")
      )
    ).toEqual(["alice-token", "bob-token"]);
  } finally {
    alice.clear();
    bob.clear();
  }
});

it("preserves typed variables and explicit merge consent through native options", () => {
  const queryClient = new QueryClient();
  const context = { queryClient, getAuthToken: async () => "token" };
  const add = new MutationObserver(
    queryClient,
    addActivitiesMutationOptions(context)
  );
  const removeAll = new MutationObserver(
    queryClient,
    deleteAllActivitiesMutationOptions(context)
  );
  const rename = new MutationObserver(
    queryClient,
    renameActivityMutationOptions(context)
  );

  expectTypeOf(add.getCurrentResult().mutate)
    .parameter(0)
    .toEqualTypeOf<ActivityRecordServer[]>();
  expectTypeOf(removeAll.getCurrentResult().mutate).toBeCallableWith();
  expectTypeOf(rename.getCurrentResult().mutate)
    .parameter(0)
    .toEqualTypeOf<
      { oldName: string; newName: string } & (
        | { merge?: false; targetCategoryId?: never }
        | { merge: true; targetCategoryId: string }
      )
    >();
  queryClient.clear();
});
