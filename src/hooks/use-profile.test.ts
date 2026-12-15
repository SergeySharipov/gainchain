import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import { updateProfileMutationOptions, type UserProfile } from "./use-profile";

const profile = { id: "u1", name: "Sam", heightCm: 180, settings: { weeklyTarget: 3 } } as UserProfile;

let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;
const cached = () => queryClient.getQueryData<UserProfile>(["profile"]);
const changeWeeklyGoal = () =>
  mutate(queryClient, updateProfileMutationOptions(queryClient), {
    settings: { weeklyTarget: 4 },
  });

beforeEach(() => {
  queryClient = makeQueryClient();
  queryClient.setQueryData(["profile"], profile);
  requests = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("updateProfile", () => {
  it("applies the change before the server answers", async () => {
    const saving = changeWeeklyGoal();
    await requestSent(requests);

    expect(cached()).toEqual({ ...profile, settings: { weeklyTarget: 4 } });
    requests[0].respond(200, { settings: { weeklyTarget: 4 } });
    await saving;
  });

  it("restores the profile when the save fails", async () => {
    const saving = changeWeeklyGoal();
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(cached()).toEqual(profile);
  });
  it("sends saves one at a time, so the last one typed is the one kept", async () => {
    const save = (dateOfBirth: string) =>
      mutate(queryClient, updateProfileMutationOptions(queryClient), { dateOfBirth });
    const first = save("1994-01-12");
    const second = save("1994-12-12");
    await requestSent(requests);
    await new Promise((r) => setTimeout(r, 20));
    expect(requests).toHaveLength(1);

    requests[0].respond(200, { dateOfBirth: "1994-01-12T00:00:00.000Z" });
    (await requestSent(requests, 2)).respond(200, { dateOfBirth: "1994-12-12T00:00:00.000Z" });
    await Promise.all([first, second]);
    expect(JSON.parse(requests[1].init!.body as string)).toEqual({ dateOfBirth: "1994-12-12" });
    expect(cached()?.dateOfBirth).toBe("1994-12-12T00:00:00.000Z");
  });
});
