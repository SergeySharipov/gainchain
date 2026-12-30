import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import { queryKeys } from "@/lib/query-keys";
import { saveExerciseNoteMutationOptions } from "./use-exercises";

const KEY = queryKeys.exerciseSetting("ex1");
let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;

beforeEach(() => {
  requests = stubFetch();
  queryClient = makeQueryClient();
  queryClient.setQueryData(KEY, { startingWeight: 45, note: "old" });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const save = (note: string) =>
  mutate(queryClient, saveExerciseNoteMutationOptions(queryClient, "ex1"), note);

describe("saveExerciseNote", () => {
  it("shows the trimmed note before the server answers, and keeps the starting weight", async () => {
    const saving = save("  Seat 4  ");
    const request = await requestSent(requests);
    expect(request.url).toBe("/api/exercises/ex1/settings");
    expect(queryClient.getQueryData(KEY)).toEqual({ startingWeight: 45, note: "Seat 4" });
    request.respond(200, { startingWeight: 45, note: "Seat 4" });
    await saving;
  });

  it("clears the note when it is only whitespace, like the route does", async () => {
    const saving = save("   ");
    const request = await requestSent(requests);
    expect(queryClient.getQueryData(KEY)).toEqual({ startingWeight: 45, note: null });
    request.respond(200, { startingWeight: 45, note: null });
    await saving;
  });

  it("puts the old note back when saving fails", async () => {
    const saving = save("Seat 4");
    (await requestSent(requests)).respond(500);
    await expect(saving).rejects.toThrow();
    expect(queryClient.getQueryData(KEY)).toEqual({ startingWeight: 45, note: "old" });
  });
});
