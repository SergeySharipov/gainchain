"use client";

import { MutationCache, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { useState } from "react";
import { QUERY_CONFIG } from "@/constants";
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

function createIDBStorage() {
  return {
    getItem: async (key: string): Promise<string | null> => {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open("query-cache", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("cache");
        request.onsuccess = () => {
          const tx = request.result.transaction("cache", "readonly");
          const get = tx.objectStore("cache").get(key);
          get.onsuccess = () => resolve(get.result ?? null);
          get.onerror = () => reject(get.error);
        };
        request.onerror = () => reject(request.error);
      });
    },
    setItem: async (key: string, value: string): Promise<void> => {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open("query-cache", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("cache");
        request.onsuccess = () => {
          const tx = request.result.transaction("cache", "readwrite");
          tx.objectStore("cache").put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      });
    },
    removeItem: async (key: string): Promise<void> => {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open("query-cache", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("cache");
        request.onsuccess = () => {
          const tx = request.result.transaction("cache", "readwrite");
          tx.objectStore("cache").delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      });
    },
  };
}

const persister = createAsyncStoragePersister({
  storage: createIDBStorage(),
  key: "gym-app-query-cache",
});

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
        persister,
        maxAge: QUERY_CONFIG.PERSIST_MAX_AGE,
      }}
    >
      <MutationProgress />
      {children}
      <Toaster />
    </PersistQueryClientProvider>
  );
}
