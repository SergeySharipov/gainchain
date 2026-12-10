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
});
