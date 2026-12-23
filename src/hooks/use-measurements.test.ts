import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import { deleteMeasurementMutationOptions, type MeasurementsData } from "./use-measurements";

const point = (id: string) => ({ id, date: "2026-12-01", value: 80, unit: "kg" });

let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;
const cached = () => queryClient.getQueryData<MeasurementsData>(["measurements"]);

beforeEach(() => {
  queryClient = makeQueryClient();
  queryClient.setQueryData<MeasurementsData>(["measurements"], {
    weight: [point("m1"), point("m2")],
    waist: [point("m3")],
  });
  requests = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("deleteMeasurement", () => {
  it("removes the entry from its category before the server answers", async () => {
    const saving = mutate(queryClient, deleteMeasurementMutationOptions(queryClient), "m1");
    await requestSent(requests);

    expect(cached()).toEqual({ weight: [point("m2")], waist: [point("m3")] });
    requests[0].respond(200);
    await saving;
  });

  it("sends a request that outlives the page, and accepts an entry already gone", async () => {
    const saving = mutate(queryClient, deleteMeasurementMutationOptions(queryClient), "m1");
    const request = await requestSent(requests);
    expect(request.init).toMatchObject({ method: "DELETE", keepalive: true });

    request.respond(404);
    await saving;
    expect(cached()?.weight).toEqual([point("m2")]);
  });

  it("brings the entry back when the delete fails", async () => {
    const before = cached();
    const saving = mutate(queryClient, deleteMeasurementMutationOptions(queryClient), "m1");
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(cached()).toEqual(before);
  });
});
