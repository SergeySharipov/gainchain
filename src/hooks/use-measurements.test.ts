import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import {
  createMeasurementMutationOptions,
  deleteMeasurementMutationOptions,
  updateMeasurementMutationOptions,
  type MeasurementsData,
} from "./use-measurements";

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

describe("saving while a delete is on its way", () => {
  const entry = { type: "weight", value: 81, unit: "kg", date: "2026-12-01" };
  const saves = [
    ["a new entry", "POST", () => mutate(queryClient, createMeasurementMutationOptions(queryClient), entry)],
    ["a moved entry", "PUT", () => mutate(queryClient, updateMeasurementMutationOptions(queryClient), { id: "m2", date: "2026-12-01" })],
  ] as const;

  // A failed delete leaves the old entry: a new one replaces it, a moved one is refused.
  it.each(saves.flatMap(([name, method, save]) => [
    { name, method, save, status: 200 },
    { name, method, save, status: 500 },
  ]))("sends $name only after the delete was answered with $status", async ({ method, save, status }) => {
    const deleting = mutate(queryClient, deleteMeasurementMutationOptions(queryClient), "m1").catch(() => {});
    const saving = save();
    await requestSent(requests);
    // Long enough for the save to go out if nothing held it back.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(requests.map((r) => r.init?.method)).toEqual(["DELETE"]);

    requests[0].respond(status);
    await deleting;
    const request = await requestSent(requests, 2);
    expect(request.init?.method).toBe(method);
    request.respond(200);
    await saving;
  });
});
