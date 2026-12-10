import {
  MutationObserver,
  QueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { expect, vi } from "vitest";

type PendingRequest = {
  url: string;
  init?: RequestInit;
  respond: (status: number, body?: unknown) => void;
};

/**
 * Stub fetch so each request waits until the test answers it. That leaves
 * room to look at the cache while a save is still in flight.
 */
export function stubFetch() {
  const requests: PendingRequest[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (url: string, init?: RequestInit) =>
        new Promise<Response>((resolve) => {
          requests.push({
            url,
            init,
            respond: (status, body = {}) =>
              resolve(
                new Response(JSON.stringify(body), {
                  status,
                  headers: { "Content-Type": "application/json" },
                }),
              ),
          });
        }),
    ),
  );
  return requests;
}

/** Wait until the nth request (1-based) has gone out, i.e. onMutate has run. */
export async function requestSent(requests: PendingRequest[], n = 1) {
  await vi.waitFor(() => expect(requests).toHaveLength(n));
  return requests[n - 1];
}

/** A client whose cached data stays put for the length of a test. */
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
}

/** Run a mutation outside React, as useMutation would. */
export function mutate<TData, TError, TVariables, TContext>(
  queryClient: QueryClient,
  options: UseMutationOptions<TData, TError, TVariables, TContext>,
  variables: TVariables,
) {
  return new MutationObserver(queryClient, options).mutate(variables);
}
