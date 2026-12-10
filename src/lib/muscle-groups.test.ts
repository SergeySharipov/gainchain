import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_MUSCLE_GROUPS, MUSCLE_GROUP_CONFIG, MUSCLE_TARGETS } from "./muscle-groups";

function prismaMuscleGroups(): string[] {
  const schema = readFileSync(join(process.cwd(), "prisma/schema.prisma"), "utf8");
  const body = /enum MuscleGroup \{([^}]*)\}/.exec(schema)?.[1];
  if (!body) throw new Error("enum MuscleGroup not found in schema.prisma");
  return body.split("\n").map((l) => l.trim()).filter(Boolean);
}

describe("muscle groups", () => {
  it("lists exactly the groups in the Prisma enum", () => {
    expect([...ALL_MUSCLE_GROUPS].sort()).toEqual(prismaMuscleGroups().sort());
  });

  it("has no duplicates", () => {
    expect(new Set(ALL_MUSCLE_GROUPS).size).toBe(ALL_MUSCLE_GROUPS.length);
  });

  it("has a display config and a weekly target for every group", () => {
    for (const group of ALL_MUSCLE_GROUPS) {
      expect(MUSCLE_GROUP_CONFIG[group].label, group).toBeTruthy();
      expect(MUSCLE_TARGETS[group], group).toBeGreaterThanOrEqual(0);
    }
    expect(Object.keys(MUSCLE_GROUP_CONFIG)).toHaveLength(ALL_MUSCLE_GROUPS.length);
    expect(Object.keys(MUSCLE_TARGETS)).toHaveLength(ALL_MUSCLE_GROUPS.length);
  });
});
