import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QueryClient } from "@tanstack/react-query";
import { makeQueryClient, mutate, requestSent, stubFetch } from "../../test/mutation-helpers";
import {
  addExerciseMutationOptions,
  addPlanMutationOptions,
  addSetMutationOptions,
  deleteExerciseMutationOptions,
  deleteSetMutationOptions,
  reorderExercisesMutationOptions,
  replaceExerciseMutationOptions,
  setAttendedMutationOptions,
  updateExerciseNotesMutationOptions,
  updateSetMutationOptions,
} from "./use-workout-session";
import type { ExerciseLogWithDetails, ExerciseSet, WorkoutSessionWithDetails } from "@/types";

const DAY = "2026-12-09";
const KEY = ["workout-session", DAY];

const set = (id: string, setNumber: number, overrides: Partial<ExerciseSet> = {}) =>
  ({
    id,
    exerciseLogId: "log1",
    setNumber,
    weight: 30,
    reps: 10,
    difficulty: null,
    completed: false,
    timestamp: "2026-12-09T10:00:00.000Z",
    ...overrides,
  }) as unknown as ExerciseSet;

const log = (id: string, order: number, sets: ExerciseSet[] = []) =>
  ({
    id,
    sessionId: "s1",
    exerciseId: `ex-${id}`,
    order,
    notes: null,
    exercise: { id: `ex-${id}`, name: `Exercise ${id}` },
    sets,
  }) as unknown as ExerciseLogWithDetails;

const session = (overrides: Partial<WorkoutSessionWithDetails> = {}) =>
  ({
    id: "s1",
    date: DAY,
    attended: false,
    exerciseLogs: [
      log("log1", 0, [set("set1", 1), set("set2", 2, { difficulty: "HARD", completed: true })]),
      log("log2", 1),
      log("log3", 2),
    ],
    ...overrides,
  }) as unknown as WorkoutSessionWithDetails;

let queryClient: QueryClient;
let requests: ReturnType<typeof stubFetch>;
const cached = (key = KEY) => queryClient.getQueryData<WorkoutSessionWithDetails>(key);
const sets = () => cached()!.exerciseLogs[0].sets;
const logIds = () => cached()!.exerciseLogs.map((l) => l.id);

beforeEach(() => {
  queryClient = makeQueryClient();
  queryClient.setQueryData(KEY, session());
  requests = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("updateSet", () => {
  const update = (variables: { weight: number; reps: number; difficulty?: string | null }) =>
    mutate(queryClient, updateSetMutationOptions(queryClient, "s1"), {
      exerciseLogId: "log1",
      setId: "set1",
      ...variables,
    });

  it("shows the edit before the server answers", async () => {
    const saving = update({ weight: 35, reps: 8, difficulty: "NORMAL" });
    const request = await requestSent(requests);

    expect(sets()[0]).toMatchObject({ weight: 35, reps: 8, difficulty: "NORMAL", completed: true });

    request.respond(200);
    await saving;
  });

  it("refetches analytics after any edit, including one that makes a set planned", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const saving = update({ weight: 35, reps: 8, difficulty: null });
    (await requestSent(requests)).respond(200);
    await saving;

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["analytics"] });
  });

  it("marks a set saved without a difficulty as planned, like the route does", async () => {
    const saving = mutate(queryClient, updateSetMutationOptions(queryClient, "s1"), {
      exerciseLogId: "log1",
      setId: "set2",
      weight: 30,
      reps: 10,
      difficulty: null,
    });
    const request = await requestSent(requests);

    expect(sets()[1]).toMatchObject({ difficulty: null, completed: false });

    request.respond(200);
    await saving;
  });

  it("puts the set back when the save fails", async () => {
    const before = cached();
    const saving = update({ weight: 35, reps: 8, difficulty: "NORMAL" });
    (await requestSent(requests)).respond(500, { error: "boom" });

    await expect(saving).rejects.toThrow("boom");
    expect(cached()).toEqual(before);
  });

  it("leaves a cached copy of another session alone", async () => {
    const otherKey = ["workout-session", "2026-12-08"];
    const other = session({ id: "s0" });
    queryClient.setQueryData(otherKey, other);

    const saving = update({ weight: 35, reps: 8, difficulty: "NORMAL" });
    await requestSent(requests);

    expect(cached(otherKey)).toBe(other);
    requests[0].respond(200);
    await saving;
  });
});

describe("overlapping session edits", () => {
  it("refetch the session only once the last one settles", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const sessionRefetches = () =>
      invalidate.mock.calls.filter(([filters]) => filters?.queryKey?.[0] === "workout-session");
    const options = updateSetMutationOptions(queryClient, "s1");

    const first = mutate(queryClient, options, { exerciseLogId: "log1", setId: "set1", weight: 35, reps: 8 });
    const second = mutate(queryClient, options, { exerciseLogId: "log1", setId: "set2", weight: 40, reps: 6 });
    await requestSent(requests, 2);

    requests[0].respond(200);
    await first;
    // A refetch now could land before the second save and undo it on screen.
    expect(sessionRefetches()).toHaveLength(0);
    expect(sets()[1]).toMatchObject({ weight: 40, reps: 6 });

    requests[1].respond(200);
    await second;
    expect(sessionRefetches()).toHaveLength(1);
  });
});

describe("deleteSet", () => {
  const remove = () =>
    mutate(queryClient, deleteSetMutationOptions(queryClient, "s1"), {
      exerciseLogId: "log1",
      setId: "set1",
    });

  it("removes the set before the server answers", async () => {
    const saving = remove();
    await requestSent(requests);

    expect(sets().map((s) => s.id)).toEqual(["set2"]);
    requests[0].respond(200);
    await saving;
  });

  it("brings the set back when the delete fails", async () => {
    const saving = remove();
    await requestSent(requests);
    expect(sets().map((s) => s.id)).toEqual(["set2"]);

    requests[0].respond(500);
    await expect(saving).rejects.toThrow();
    expect(sets().map((s) => s.id)).toEqual(["set1", "set2"]);
  });
});

describe("reorderExercises", () => {
  const reorder = (orderedIds: string[]) =>
    mutate(queryClient, reorderExercisesMutationOptions(queryClient, "s1"), orderedIds);

  it("moves the cards and renumbers them before the server answers", async () => {
    const saving = reorder(["log3", "log1", "log2"]);
    await requestSent(requests);

    expect(logIds()).toEqual(["log3", "log1", "log2"]);
    expect(cached()!.exerciseLogs.map((l) => l.order)).toEqual([0, 1, 2]);

    requests[0].respond(200);
    await saving;
  });

  it("keeps logs missing from the new order after the ones in it", async () => {
    const saving = reorder(["log2", "log1"]);
    await requestSent(requests);

    expect(logIds()).toEqual(["log2", "log1", "log3"]);
    requests[0].respond(200);
    await saving;
  });

  it("restores the old order when the save fails", async () => {
    const saving = reorder(["log3", "log1", "log2"]);
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(logIds()).toEqual(["log1", "log2", "log3"]);
  });
});

describe("updateExerciseNotes", () => {
  const save = (notes: string) =>
    mutate(queryClient, updateExerciseNotesMutationOptions(queryClient, "s1"), {
      exerciseLogId: "log1",
      notes,
    });

  it("shows the trimmed note before the server answers", async () => {
    const saving = save("  felt strong  ");
    await requestSent(requests);

    expect(cached()!.exerciseLogs[0].notes).toBe("felt strong");
    requests[0].respond(200);
    await saving;
  });

  it("clears the note when it is only whitespace, like the route does", async () => {
    queryClient.setQueryData(KEY, session({ exerciseLogs: [{ ...log("log1", 0), notes: "old" }] }));
    const saving = save("   ");
    await requestSent(requests);

    expect(cached()!.exerciseLogs[0].notes).toBeNull();
    requests[0].respond(200);
    await saving;
  });
});

describe("deleteExercise", () => {
  const remove = () => mutate(queryClient, deleteExerciseMutationOptions(queryClient, "s1"), "log2");

  it("removes the card before the server answers", async () => {
    const saving = remove();
    await requestSent(requests);

    expect(logIds()).toEqual(["log1", "log3"]);
    requests[0].respond(200);
    await saving;
  });

  it("refetches analytics and goals once the exercise is gone", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const saving = remove();
    (await requestSent(requests)).respond(200);
    await saving;

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["analytics"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["goals"] });
  });

  it("brings the card back when the delete fails", async () => {
    const saving = remove();
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(logIds()).toEqual(["log1", "log2", "log3"]);
  });
});

describe("replaceExercise", () => {
  it("refetches the goals its sets counted toward", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const saving = mutate(queryClient, replaceExerciseMutationOptions(queryClient, "s1"), {
      exerciseLogId: "log1",
      newExerciseId: "ex-new",
    });
    (await requestSent(requests)).respond(200);
    await saving;

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["goals"] });
  });
});

describe("addSet", () => {
  const add = () =>
    mutate(queryClient, addSetMutationOptions(queryClient, "s1"), {
      exerciseLogId: "log1",
      weight: 30,
      reps: 10,
      setNumber: 1,
    });

  it("waits for the server's id before drawing the set", async () => {
    queryClient.setQueryData(KEY, session({ exerciseLogs: [log("log1", 0, [set("set2", 2)])] }));
    const saving = add();
    const request = await requestSent(requests);

    expect(sets().map((s) => s.id)).toEqual(["set2"]);

    request.respond(201, set("set-new", 1));
    await saving;
    expect(sets().map((s) => s.id)).toEqual(["set-new", "set2"]);
  });

  it("doesn't draw a set twice if a refetch already brought it in", async () => {
    const saving = add();
    const request = await requestSent(requests);
    queryClient.setQueryData(KEY, session({ exerciseLogs: [log("log1", 0, [set("set-new", 1)])] }));

    request.respond(201, set("set-new", 1));
    await saving;
    expect(sets().map((s) => s.id)).toEqual(["set-new"]);
  });
});

describe("addExercise", () => {
  const add = () =>
    mutate(queryClient, addExerciseMutationOptions(queryClient), {
      sessionId: "s1",
      exerciseId: "ex-log4",
    });

  it("appends the saved log from the response", async () => {
    const saving = add();
    const request = await requestSent(requests);

    expect(logIds()).toEqual(["log1", "log2", "log3"]);

    request.respond(201, log("log4", 3));
    await saving;
    expect(logIds()).toEqual(["log1", "log2", "log3", "log4"]);
  });

  it("doesn't append a log the cache already has", async () => {
    queryClient.setQueryData(KEY, session({ exerciseLogs: [log("log4", 0)] }));
    const saving = add();
    (await requestSent(requests)).respond(201, log("log4", 0));

    await saving;
    expect(logIds()).toEqual(["log4"]);
  });
});

describe("addPlan", () => {
  const plan = [
    { exerciseId: "ex-log4", name: "Exercise log4", muscleGroup: "CHEST", sets: [{ weight: 50, reps: 8 }] },
  ];
  const add = () => mutate(queryClient, addPlanMutationOptions(queryClient), { sessionId: "s1", exercises: plan });

  it("sends only ids and sets, in one request", async () => {
    const saving = add();
    const request = await requestSent(requests);
    expect(request.url).toBe("/api/workout-sessions/s1/plan");
    expect(JSON.parse(String(request.init?.body))).toEqual({
      exercises: [{ exerciseId: "ex-log4", sets: [{ weight: 50, reps: 8 }] }],
    });
    request.respond(201, session());
    await saving;
    expect(requests).toHaveLength(1);
  });

  it("shows the session the server returns", async () => {
    const saving = add();
    const withPlan = session({ exerciseLogs: [...session().exerciseLogs, log("log4", 3)] });
    (await requestSent(requests)).respond(201, withPlan);
    await saving;
    expect(logIds()).toEqual(["log1", "log2", "log3", "log4"]);
  });

  it("leaves the cache alone when the plan fails", async () => {
    const saving = add();
    (await requestSent(requests)).respond(500, { error: "boom" });
    await expect(saving).rejects.toThrow("boom");
    expect(logIds()).toEqual(["log1", "log2", "log3"]);
  });
});

describe("setAttended", () => {
  const markAttended = () =>
    mutate(queryClient, setAttendedMutationOptions(queryClient), { date: DAY, attended: true });

  it("flips the day before the server answers, then takes the server's session", async () => {
    const saving = markAttended();
    const request = await requestSent(requests);

    expect(cached()!.attended).toBe(true);

    const fromServer = session({ attended: true, exerciseLogs: [] });
    request.respond(200, fromServer);
    await saving;
    expect(cached()).toEqual(fromServer);
  });

  it("flips the day back when the save fails", async () => {
    const saving = markAttended();
    (await requestSent(requests)).respond(500);

    await expect(saving).rejects.toThrow();
    expect(cached()!.attended).toBe(false);
  });

  it("with no session cached yet, shows the one the server creates", async () => {
    queryClient.setQueryData(KEY, null);
    const saving = markAttended();
    const request = await requestSent(requests);

    expect(cached()).toBeNull();

    request.respond(201, session({ attended: true }));
    await saving;
    expect(cached()!.attended).toBe(true);
  });
});
