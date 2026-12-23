import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import { deleteGoalMutationOptions, type Goal } from "./use-goals";

const goal = (id: string) => ({ id, type: "EXERCISE", targetValue: 100 }) as Goal;

let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;
const goalIds = () => queryClient.getQueryData<Goal[]>(["goals"])!.map((g) => g.id);

beforeEach(() => {
  queryClient = makeQueryClient();
  queryClient.setQueryData(["goals"], [goal("g1"), goal("g2")]);
  requests = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("deleteGoal", () => {
  it("removes the goal before the server answers", async () => {
    const saving = mutate(queryClient, deleteGoalMutationOptions(queryClient), "g1");
    await requestSent(requests);

    expect(goalIds()).toEqual(["g2"]);
    requests[0].respond(200);
    await saving;
  });

  it("sends a request that outlives the page, and accepts a goal already gone", async () => {
    const saving = mutate(queryClient, deleteGoalMutationOptions(queryClient), "g1");
    const request = await requestSent(requests);
    expect(request.init).toMatchObject({ method: "DELETE", keepalive: true });

    request.respond(404);
    await saving;
    expect(goalIds()).toEqual(["g2"]);
  });

  it("brings the goal back when the delete fails", async () => {
    const saving = mutate(queryClient, deleteGoalMutationOptions(queryClient), "g1");
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(goalIds()).toEqual(["g1", "g2"]);
  });
});
