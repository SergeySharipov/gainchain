import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./api-client";
import { LOCAL_DATE_HEADER } from "./date";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 23, 30)); // Dec 10 in UTC
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true })));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("sends the browser's local date so the server knows the user's today", async () => {
    await apiFetch("/api/test");
    const { headers } = fetchMock.mock.calls[0][1];
    expect(headers[LOCAL_DATE_HEADER]).toBe("2026-12-09");
    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("treats an empty 204 as success instead of failing to parse it", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiFetch("/api/test", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("keeps the default headers when the caller passes its own", async () => {
    await apiFetch("/api/test", { method: "POST", headers: { "X-Extra": "1" } });
    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      "Content-Type": "application/json",
      [LOCAL_DATE_HEADER]: "2026-12-09",
      "X-Extra": "1",
    });
  });
});
