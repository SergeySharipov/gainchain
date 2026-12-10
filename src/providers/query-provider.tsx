"use client";

import { MutationCache, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useState } from "react";
import { QUERY_CONFIG } from "@/constants";
import { queryPersister } from "@/lib/query-persister";
import { showErrorToast } from "@/lib/toast";
import { errorToastMessage } from "@/lib/api-client";
import { Toaster } from "@/components/ui/toaster";
import { MutationProgress } from "@/components/layout/mutation-progress";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /** Toast text when the mutation fails. */
      errorMessage?: string;
      /** The caller shows its own inline error; don't toast. */
      silentError?: boolean;
    };
  }
}

const DEFAULT_ERROR_MESSAGE = "Couldn't save. Check your connection and try again.";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // On the cache, not in defaultOptions: a mutation's own onError
        // (rollbacks) would replace a default handler instead of adding to it.
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            console.error("[mutation error]", error.message);
            if (mutation.meta?.silentError) return;
            showErrorToast(
              errorToastMessage(error, mutation.meta?.errorMessage ?? DEFAULT_ERROR_MESSAGE),
            );
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: QUERY_CONFIG.STALE_TIME,
            gcTime: QUERY_CONFIG.GC_TIME,
            refetchOnWindowFocus: false,
            retry: 1,
          },
          mutations: {
            retry: false,
          },
        },
      })
  );

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister,
        maxAge: QUERY_CONFIG.PERSIST_MAX_AGE,
      }}
    >
      <MutationProgress />
      {children}
      <Toaster />
    </PersistQueryClientProvider>
  );
}
