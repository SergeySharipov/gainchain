import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, errorToastMessage } from "./api-client";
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

  describe("on 401", () => {
    const location = { href: "", pathname: "/workout", search: "?date=2026-12-01" };
    const signIn = "/sign-in?callbackUrl=%2Fworkout%3Fdate%3D2026-12-01";

    beforeEach(() => {
      location.href = "";
      vi.stubGlobal("window", { location });
      fetchMock.mockImplementation(async () =>
        new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
      );
    });

    it("goes to sign-in, since the server has already dropped the session cookie", async () => {
      void apiFetch("/api/test"); // never settles: the page is navigating away
      await vi.waitFor(() => expect(location.href).toBe(signIn));
    });

    it("does it every time, with no state carried between 401s", async () => {
      void apiFetch("/api/test");
      await vi.waitFor(() => expect(location.href).toBe(signIn));
      location.href = "";
      void apiFetch("/api/test");
      await vi.waitFor(() => expect(location.href).toBe(signIn));
    });
  });

  it("throws other errors with the server's message", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "Bad plan" }), { status: 400 }));
    await expect(apiFetch("/api/test")).rejects.toMatchObject({ status: 400, message: "Bad plan" });
  });
});

describe("errorToastMessage", () => {
  it("shows the server's reason for a conflict", () => {
    expect(errorToastMessage(new ApiError(409, "Date taken"), "Couldn't save.")).toBe("Date taken");
  });

  it("uses the caller's message for anything else", () => {
    expect(errorToastMessage(new ApiError(500, "Internal Server Error"), "Couldn't save.")).toBe("Couldn't save.");
    expect(errorToastMessage(new TypeError("Failed to fetch"), "Couldn't save.")).toBe("Couldn't save.");
  });
});
