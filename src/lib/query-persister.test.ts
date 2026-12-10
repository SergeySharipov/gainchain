import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPersistedQueryCache, IDB_TIMEOUT_MS, idbStorage } from "./query-persister";

type Handler = (() => void) | null;

/** An IDBOpenDBRequest that never fires: the hang the timeout exists for. */
function hangingIndexedDB() {
  return { open: vi.fn(() => ({ onsuccess: null as Handler, onerror: null as Handler })) };
}

/** A one-store, in-memory stand-in that settles its requests on the next tick. */
function workingIndexedDB(data: Map<string, string>) {
  const later = (fn: () => void) => setTimeout(fn, 0);
  const store = {
    get: (key: string) => {
      const req = { result: undefined as string | undefined, onsuccess: null as Handler, onerror: null as Handler };
      later(() => {
        req.result = data.get(key);
        req.onsuccess?.();
      });
      return req;
    },
    put: (value: string, key: string) => data.set(key, value),
    delete: (key: string) => data.delete(key),
  };
  const db = {
    transaction: () => {
      const tx = { oncomplete: null as Handler, onerror: null as Handler, objectStore: () => store };
      later(() => tx.oncomplete?.());
      return tx;
    },
  };
  return {
    open: vi.fn(() => {
      const req = { result: db, onsuccess: null as Handler, onerror: null as Handler, onupgradeneeded: null as Handler };
      later(() => req.onsuccess?.());
      return req;
    }),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("idbStorage when IndexedDB hangs", () => {
  beforeEach(() => vi.stubGlobal("indexedDB", hangingIndexedDB()));

  it("reads as empty after the timeout, so the restore finishes", async () => {
    const read = idbStorage.getItem("k");
    await vi.advanceTimersByTimeAsync(IDB_TIMEOUT_MS);
    await expect(read).resolves.toBeNull();
  });

  it("doesn't give up on a read early", async () => {
    let settled = false;
    void idbStorage.getItem("k").then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(IDB_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
  });

  it("lets a delete finish after the timeout, so sign-out isn't stuck", async () => {
    const cleared = clearPersistedQueryCache();
    await vi.advanceTimersByTimeAsync(IDB_TIMEOUT_MS);
    await expect(cleared).resolves.toBeUndefined();
  });
});

describe("idbStorage when IndexedDB works", () => {
  it("reads back what was written", async () => {
    vi.stubGlobal("indexedDB", workingIndexedDB(new Map()));
    const written = idbStorage.setItem("k", "v");
    await vi.runAllTimersAsync();
    await written;
    const read = idbStorage.getItem("k");
    await vi.runAllTimersAsync();
    await expect(read).resolves.toBe("v");
  });

  it("clears the saved cache", async () => {
    const data = new Map([["gym-app-query-cache", "{}"], ["other", "x"]]);
    vi.stubGlobal("indexedDB", workingIndexedDB(data));
    const cleared = clearPersistedQueryCache();
    await vi.runAllTimersAsync();
    await cleared;
    expect([...data.keys()]).toEqual(["other"]);
  });
});

describe("clearPersistedQueryCache", () => {
  it("swallows a storage error so sign-out still goes ahead", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new Error("blocked");
      },
    });
    await expect(clearPersistedQueryCache()).resolves.toBeUndefined();
  });
});
