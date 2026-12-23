import { describe, expect, it } from "vitest";
import { z } from "zod";
import { dateOnly, goalTarget, parseBody, setReps } from "./request-body";

const request = (body: string) => new Request("http://localhost/api/test", { method: "POST", body });
const schema = z.object({ reps: z.number().int(), note: z.string().optional() });

describe("parseBody", () => {
  it("returns the checked body, with fields the schema doesn't know dropped", async () => {
    const { data, error } = await parseBody(request('{"reps":5,"userId":"attacker"}'), schema);
    expect(error).toBeNull();
    expect(data).toEqual({ reps: 5 });
  });

  it("answers a body that isn't JSON with a 400", async () => {
    const { data, error } = await parseBody(request("not json"), schema);
    expect(data).toBeNull();
    expect(error?.status).toBe(400);
    expect(await error?.json()).toEqual({ error: "Request body must be JSON" });
  });

  it("names the field that is wrong", async () => {
    const { error } = await parseBody(request('{"reps":"five"}'), schema);
    expect(error?.status).toBe(400);
    expect((await error?.json()).error).toMatch(/^reps: /);
  });
});

describe("field schemas", () => {
  it("setReps refuses a set with no reps", () => {
    expect(setReps.safeParse(1).success).toBe(true);
    expect(setReps.safeParse(0).success).toBe(false);
  });

  it("dateOnly takes only real calendar days", () => {
    expect(dateOnly.safeParse("2026-12-01").success).toBe(true);
    expect(dateOnly.safeParse("2026-02-30").success).toBe(false);
    expect(dateOnly.safeParse("12/01/2026").success).toBe(false);
  });

  it("goalTarget takes a number or a numeric string, but not blank, null or text", () => {
    expect(goalTarget.parse("225")).toBe(225);
    expect(goalTarget.parse(0)).toBe(0);
    for (const bad of ["", "  ", null, "lots", -1, Infinity]) {
      expect(goalTarget.safeParse(bad).success).toBe(false);
    }
  });
});
