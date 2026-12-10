import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, requestSent, stubFetch } from "../../test/mutation-helpers";
import { dismissToast, getToasts } from "@/lib/toast";
import { refreshLevel, type StreakData } from "./use-streak";

let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;
const atLevel = (level: number) => ({ level, xp: 0 }) as StreakData;

beforeEach(() => {
  queryClient = makeQueryClient();
  requests = stubFetch();
});

afterEach(() => {
  getToasts().forEach((t) => dismissToast(t.id));
  vi.unstubAllGlobals();
});

describe("refreshLevel", () => {
  it("toasts when a save pushed the level up", async () => {
    queryClient.setQueryData(["streak"], atLevel(4));
    const refreshing = refreshLevel(queryClient);
    const request = await requestSent(requests);
    expect(request.url).toBe("/api/gym-days/streak");
    request.respond(200, atLevel(5));
    await refreshing;

    expect(getToasts().map((t) => [t.kind, t.message])).toEqual([
      ["success", "Level up! You're now level 5."],
    ]);
    expect(queryClient.getQueryData<StreakData>(["streak"])?.level).toBe(5);
  });

  it("stays quiet when the level didn't change", async () => {
    queryClient.setQueryData(["streak"], atLevel(4));
    const refreshing = refreshLevel(queryClient);
    (await requestSent(requests)).respond(200, atLevel(4));
    await refreshing;
    expect(getToasts()).toEqual([]);
  });

  it("doesn't fetch before the level has been shown", async () => {
    await refreshLevel(queryClient);
    expect(requests).toHaveLength(0);
  });

  it("swallows a failed fetch", async () => {
    queryClient.setQueryData(["streak"], atLevel(4));
    const refreshing = refreshLevel(queryClient);
    (await requestSent(requests)).respond(500);
    await expect(refreshing).resolves.toBeUndefined();
    expect(getToasts()).toEqual([]);
  });
});
