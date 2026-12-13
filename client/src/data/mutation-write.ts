import {
  mutationOptions,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { noteActivitiesInvalidation } from "./activity-query-updates";
import { apiFetch, type GetAuthToken } from "./apiClient";
import { getActivitiesQueryId } from "./react-query-config/query-constants";

type MutationContext = {
  queryClient: QueryClient;
  getAuthToken: GetAuthToken;
};

export type WriteStep = {
  path: string;
  method: "POST" | "PUT" | "DELETE";
  body?: unknown;
  invalidates: readonly QueryKey[];
  failureContext?: string;
};

export type WritePlan =
  | readonly WriteStep[]
  | {
      steps: readonly WriteStep[];
      readResponse?: (response: Response) => Promise<unknown>;
      reconcile?: (
        queryClient: QueryClient,
        result: unknown,
        refresh: (keys: readonly QueryKey[]) => Promise<void>
      ) => Promise<void> | void;
    };

function isWriteStepList(plan: WritePlan): plan is readonly WriteStep[] {
  return Array.isArray(plan);
}

class WriteFailure extends Error {
  constructor(
    message: string,
    readonly refresh: readonly QueryKey[],
    readonly status?: number,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = "WriteFailure";
  }
}

function affected(steps: readonly WriteStep[]) {
  const keys = new Map<string, QueryKey>();
  for (const step of steps) {
    for (const key of step.invalidates) keys.set(JSON.stringify(key), key);
  }
  return [...keys.values()];
}

async function write(
  getAuthToken: GetAuthToken,
  steps: readonly WriteStep[],
  readResponse?: (response: Response) => Promise<unknown>
): Promise<unknown> {
  const completed: WriteStep[] = [];
  let current: WriteStep | undefined;
  let attempted: WriteStep | undefined;
  let result: unknown;
  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      current = step;
      const token = await getAuthToken();
      attempted = step;
      const response = await apiFetch(async () => token, step.path, {
        method: step.method,
        ...(step.body !== undefined && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(step.body),
        }),
        allowNotOk: true,
      });
      attempted = undefined;
      if (response.ok || response.status === 409 || response.status >= 500) {
        completed.push(step);
      }
      if (!response.ok) {
        const message = response.status < 500 ? await response.text() : "";
        throw new WriteFailure(
          `${step.failureContext ?? ""}${message || `Request failed (status: ${response.status})`}`,
          affected(completed),
          response.status
        );
      }
      if (readResponse && i === steps.length - 1) {
        result = await readResponse(response);
      }
    }
    return result;
  } catch (error) {
    if (error instanceof WriteFailure) throw error;
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Request failed";
    // An attempted write may have committed; a step awaiting auth never started.
    throw new WriteFailure(
      `${current?.failureContext ?? ""}${message}`,
      affected(attempted ? [...completed, attempted] : completed),
      undefined,
      { cause: error }
    );
  }
}

export function defineWriteMutation<T>(
  key: string,
  plan: (variables: T, queryClient: QueryClient) => WritePlan,
  successQueries: readonly QueryKey[]
) {
  return ({ queryClient, getAuthToken }: MutationContext) => {
    const refresh = async (keys: readonly QueryKey[]) => {
      if (
        keys.some(
          (queryKey) =>
            queryKey.length === getActivitiesQueryId.length &&
            queryKey[0] === getActivitiesQueryId[0]
        )
      ) {
        noteActivitiesInvalidation(queryClient);
      }
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))
      );
    };

    return mutationOptions<void, Error & { status?: number }, T>({
      mutationKey: [key],
      mutationFn: async (variables) => {
        const resolved = plan(variables, queryClient);
        const steps = isWriteStepList(resolved) ? resolved : resolved.steps;
        const readResponse = isWriteStepList(resolved)
          ? undefined
          : resolved.readResponse;
        const reconcile = isWriteStepList(resolved)
          ? undefined
          : resolved.reconcile;

        const result = await write(getAuthToken, steps, readResponse);
        if (reconcile) {
          await reconcile(queryClient, result, refresh);
        } else {
          await refresh(successQueries);
        }
      },
      retry: false,
      onError: async (error) => {
        if (error instanceof WriteFailure) await refresh(error.refresh);
      },
    });
  };
}
