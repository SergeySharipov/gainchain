import { describe, expect, it } from "vitest";
import type { WorkoutSessionWithDetails } from "@/types";
import { computePacing } from "./session-summary";

const MIN = 60 * 1000;
const at = (min: number) => new Date(Date.UTC(2026, 11, 10, 18, 0) + min * MIN).toISOString();

// Each log: minutes after 18:00 at which its completed sets were done.
function session(...logs: number[][]): WorkoutSessionWithDetails {
  return {
    exerciseLogs: logs.map((times, i) => ({
      id: `log${i}`,
      sets: times.map((t) => ({ completed: true, timestamp: at(t) })),
    })),
  } as unknown as WorkoutSessionWithDetails;
}

describe("computePacing", () => {
  it("is null with fewer than two completed sets", () => {
    expect(computePacing(session([0]))).toBeNull();
  });

  it("times a normal workout from first to last set", () => {
    const p = computePacing(session([0, 3, 6], [10, 13]))!;
    expect(p.elapsed).toBe(13 * MIN);
    expect(p.avgExercise).toBe(4 * MIN);
  });

  it("ignores a set logged hours later from home", () => {
    const p = computePacing(session([0, 3, 6], [10, 13, 300]))!;
    expect(p.elapsed).toBe(13 * MIN);
    expect(p.avgSet).toBe(13 * MIN / 4);
  });

  it("ignores sets logged hours before", () => {
    expect(computePacing(session([-240], [0, 5, 10]))!.elapsed).toBe(10 * MIN);
  });

  it("keeps long rests inside a workout", () => {
    expect(computePacing(session([0, 30, 60]))!.elapsed).toBe(60 * MIN);
  });
});
