import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), createMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { measurementCategory: { createMany: m.createMany } },
}));

import { POST } from "./route";

const setup = (body: object) =>
  POST(jsonRequest({ keys: [], weightUnit: "lb", lengthUnit: "cm", ...body }));

beforeEach(() => m.requireAuth.mockResolvedValue(signedIn()));

describe("POST /api/measurements/categories/setup", () => {
  it("returns the auth error and creates nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await setup({})).status).toBe(401);
    expect(m.createMany).not.toHaveBeenCalled();
  });

  it("creates the picked categories in the chosen units, after Weight", async () => {
    expect((await setup({ keys: ["waist", "body_fat"], weightUnit: "kg", lengthUnit: "in" })).status).toBe(200);
    expect(m.createMany.mock.calls[0][0]).toEqual({
      data: [
        { userId: TEST_USER_ID, key: "weight", label: "Weight", unit: "kg", gainDirection: "neutral", sortOrder: 0 },
        { userId: TEST_USER_ID, key: "body_fat", label: "Body fat", unit: "%", gainDirection: "bad", sortOrder: 1 },
        { userId: TEST_USER_ID, key: "waist", label: "Waist", unit: "in", gainDirection: "bad", sortOrder: 2 },
      ],
      skipDuplicates: true,
    });
  });

  it("creates only Weight when nothing is picked or the key is unknown", async () => {
    await setup({ keys: ["wingspan"] });
    expect(m.createMany.mock.calls[0][0].data.map((d: { key: string }) => d.key)).toEqual(["weight"]);
  });

  it.each([[{ weightUnit: "stone" }], [{ lengthUnit: "m" }], [{ keys: "waist" }]])(
    "rejects %j with 400",
    async (body) => {
      expect((await setup(body)).status).toBe(400);
      expect(m.createMany).not.toHaveBeenCalled();
    },
  );
});
