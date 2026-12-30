import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), measurements: vi.fn(), categories: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    bodyMeasurement: { findMany: m.measurements },
    measurementCategory: { findMany: m.categories },
  },
}));

import { GET } from "./route";

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.measurements.mockResolvedValue([]);
  m.categories.mockResolvedValue([]);
});

describe("GET /api/export/measurements", () => {
  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(m.measurements).not.toHaveBeenCalled();
  });

  it("reads only the user's own measurements and names them by category", async () => {
    m.measurements.mockResolvedValue([
      { date: day("2026-12-01"), type: "weight", value: 180.5, unit: "lb" },
      { date: day("2026-12-02"), type: "old_key", value: 40, unit: "cm" },
    ]);
    m.categories.mockResolvedValue([{ key: "weight", label: "Weight, morning" }]);
    const res = await GET();
    expect(m.measurements.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID });
    expect(m.categories.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID });
    expect((await res.text()).trim().split("\r\n")).toEqual([
      "Date,Measurement,Value,Unit",
      '2026-12-01,"Weight, morning",180.5,lb',
      "2026-12-02,old_key,40,cm",
    ]);
  });
});
