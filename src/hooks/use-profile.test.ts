import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import { updateProfileMutationOptions, type UserProfile } from "./use-profile";

const profile = { id: "u1", name: "Sam", heightCm: 180, settings: { showAICoach: true } } as UserProfile;

let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;
const cached = () => queryClient.getQueryData<UserProfile>(["profile"]);
const turnOffCoach = () =>
  mutate(queryClient, updateProfileMutationOptions(queryClient), {
    settings: { showAICoach: false },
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
    const saving = turnOffCoach();
    await requestSent(requests);

    expect(cached()).toEqual({ ...profile, settings: { showAICoach: false } });
    requests[0].respond(200, { settings: { showAICoach: false } });
    await saving;
  });

  it("restores the profile when the save fails", async () => {
    const saving = turnOffCoach();
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(cached()).toEqual(profile);
  });
});
