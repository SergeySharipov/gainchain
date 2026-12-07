import { PrismaClient, MuscleGroup } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import path from "path";
import bcryptjs from "bcryptjs";

// Load environment variables from .env.local and .env
config({ path: path.join(__dirname, "..", ".env.local") });
config({ path: path.join(__dirname, "..", ".env") });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

function yt(videoId: string) {
  return {
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

const exercises: {
  name: string;
  muscleGroup: MuscleGroup;
  videoUrl: string;
  thumbnailUrl: string;
  isTimeBased?: boolean;
}[] = [
  // Chest
  { name: "Barbell Bench Press", muscleGroup: "CHEST", ...yt("bScKr2HQ47g") },
  {
    name: "Incline Barbell Bench Press",
    muscleGroup: "CHEST",
    ...yt("p_I49vPwgjM"),
  },
  {
    name: "Decline Barbell Bench Press",
    muscleGroup: "CHEST",
    ...yt("msxFWcvV24w"),
  },
  { name: "Dumbbell Bench Press", muscleGroup: "CHEST", ...yt("FymkWalUino") },
  {
    name: "Incline Dumbbell Bench Press",
    muscleGroup: "CHEST",
    ...yt("csSW2-I5XzM"),
  },
  {
    name: "Decline Dumbbell Bench Press",
    muscleGroup: "CHEST",
    ...yt("2_hBzCHjIo8"),
  },
  { name: "Barbell Pullover", muscleGroup: "CHEST", ...yt("QQfYc2gDC1w") },
  { name: "Dumbbell Pullover", muscleGroup: "CHEST", ...yt("BdifbiOArvo") },
  {
    name: "Parallel Bar Chest Dips",
    muscleGroup: "CHEST",
    ...yt("zl7p1JoRpx4"),
  },
  { name: "Push Up", muscleGroup: "CHEST", ...yt("VHH05Wq-Q94") },
  { name: "Dumbbell Flyes", muscleGroup: "CHEST", ...yt("sv-pGiNXGLQ") },
  {
    name: "Incline Dumbbell Flyes",
    muscleGroup: "CHEST",
    ...yt("haI_xGe92U0"),
  },
  { name: "Pec Dec", muscleGroup: "CHEST", ...yt("z9GlJby0WOI") },
  { name: "Cable Crossover", muscleGroup: "CHEST", ...yt("9GBk0xZA8Mo") },

  // Back
  { name: "Pull Up", muscleGroup: "BACK", ...yt("0hp113mARo4") },
  { name: "Chin Up", muscleGroup: "BACK", ...yt("skRWYYBju3Q") },
  { name: "Lat Pull Down", muscleGroup: "BACK", ...yt("tTB2bvHsUdU") },
  {
    name: "Behind The Neck Lat Pull Down",
    muscleGroup: "BACK",
    ...yt("tTB2bvHsUdU"),
  },
  { name: "Bent Over Row", muscleGroup: "BACK", ...yt("_xfyB49-wuY") },
  { name: "One Arm Dumbbell Row", muscleGroup: "BACK", ...yt("EhblQZefBVU") },
  { name: "Seated Cable Row", muscleGroup: "BACK", ...yt("Ma_1UuJ2yGU") },
  { name: "Hyperextension", muscleGroup: "BACK", ...yt("US2w6-B3DDw") },
  { name: "Deadlift", muscleGroup: "BACK", ...yt("gBV_lTXoG5c") },
  { name: "T-Bar Row", muscleGroup: "BACK", ...yt("600FkgKKW1c") },
  { name: "Machine Row", muscleGroup: "BACK", ...yt("XoKTLWLeQjw") },
  { name: "Incline Dumbbell Row", muscleGroup: "BACK", ...yt("Y5UPFpiv7R4") },

  // Biceps
  { name: "Barbell Curl", muscleGroup: "BICEPS", ...yt("j9PQzei6B9M") },
  {
    name: "Seated Incline Dumbbell Curl",
    muscleGroup: "BICEPS",
    ...yt("DfEoNZzdDEQ"),
  },
  {
    name: "Standing Dumbbell Curl",
    muscleGroup: "BICEPS",
    ...yt("mXHppWHOEXI"),
  },
  {
    name: "Supinating Dumbbell Biceps Curl",
    muscleGroup: "BICEPS",
    ...yt("ixXGg47AMpA"),
  },
  { name: "Hammer Dumbbell Curl", muscleGroup: "BICEPS", ...yt("3cLGtAvdLuI") },
  {
    name: "Dumbbell Concentration Curl",
    muscleGroup: "BICEPS",
    ...yt("bEcwNRJh_6g"),
  },
  { name: "EZ Bar Preacher Curl", muscleGroup: "BICEPS", ...yt("Q9NuzR7o-H4") },
  { name: "Cable Preacher Curl", muscleGroup: "BICEPS", ...yt("LWU9LssGNd8") },
  { name: "Cable Curl", muscleGroup: "BICEPS", ...yt("bJf8SgpmbVM") },

  // Legs
  { name: "Romanian Deadlift", muscleGroup: "LEGS", ...yt("BJKya_6nFvs") },
  {
    name: "Stiff-Legged Dumbbell Deadlifts",
    muscleGroup: "LEGS",
    ...yt("BjZ4aFL8-r0"),
  },
  { name: "Single Leg Deadlift", muscleGroup: "LEGS", ...yt("1hO4aZJXC9g") },
  { name: "Leg Press", muscleGroup: "LEGS", ...yt("cPgwS1YFGAk") },
  { name: "Barbell Squat", muscleGroup: "LEGS", ...yt("7F-q9-EQifE") },
  { name: "Front Barbell Squat", muscleGroup: "LEGS", ...yt("XOYyQDoeCr0") },
  { name: "Dumbbell Squat", muscleGroup: "LEGS", ...yt("oiqjQuMpG7c") },
  { name: "Smith Machine Squat", muscleGroup: "LEGS", ...yt("1jKELUHTL9c") },
  { name: "Dumbbell Lunges", muscleGroup: "LEGS", ...yt("FOYzqQ3eopQ") },
  { name: "Barbell Lunges", muscleGroup: "LEGS", ...yt("fUJnpON-FNY") },
  { name: "Dumbbell Step Up", muscleGroup: "LEGS", ...yt("yoquxWRdJO0") },
  { name: "Seated Leg Curl", muscleGroup: "LEGS", ...yt("se2txMEXqNM") },
  { name: "Lying Leg Curl", muscleGroup: "LEGS", ...yt("UG-J_ElK73A") },
  { name: "Leg Extension", muscleGroup: "LEGS", ...yt("qLzCjZOuP40") },
  { name: "Hip Adduction", muscleGroup: "LEGS", ...yt("rp-HZ7MXVLo") },
  { name: "Hip Abduction", muscleGroup: "LEGS", ...yt("P_ZyppA_zwA") },
  { name: "Side-Lying Adductor", muscleGroup: "LEGS", ...yt("e_MbTU3_fxY") },
  { name: "Jump Squats", muscleGroup: "LEGS", ...yt("IvfegbxOhHc") },
  { name: "Burpee", muscleGroup: "LEGS", ...yt("QgfHWsjpFts") },
  { name: "Mountain Climber", muscleGroup: "LEGS", ...yt("XY59LUt1mO8") },

  // Shoulders
  { name: "Overhead Press", muscleGroup: "SHOULDERS", ...yt("u1iXpBkXIew") },
  {
    name: "Seated Dumbbell Shoulder Press",
    muscleGroup: "SHOULDERS",
    ...yt("RSNZXf7dFrw"),
  },
  {
    name: "Standing Dumbbell Overhead Press",
    muscleGroup: "SHOULDERS",
    ...yt("uaw3WW2Byzw"),
  },
  {
    name: "Arnold Dumbbell Press",
    muscleGroup: "SHOULDERS",
    ...yt("LgBSUbp0TzE"),
  },
  {
    name: "Seated Barbell Press",
    muscleGroup: "SHOULDERS",
    ...yt("oekpRqMzZoQ"),
  },
  {
    name: "Smith Machine Shoulder Press",
    muscleGroup: "SHOULDERS",
    ...yt("pWVkHJsL6E4"),
  },
  {
    name: "Barbell Upright Row",
    muscleGroup: "SHOULDERS",
    ...yt("1b1WGxFNmis"),
  },
  {
    name: "Dumbbell Lateral Raise",
    muscleGroup: "SHOULDERS",
    ...yt("hnT7soU3f64"),
  },
  {
    name: "Bent Over Dumbbell Reverse Fly",
    muscleGroup: "SHOULDERS",
    ...yt("M_XTsbsXrkM"),
  },
  {
    name: "Cable Rope Rear-Delt Rows",
    muscleGroup: "SHOULDERS",
    ...yt("yb9Is6D-8as"),
  },
  {
    name: "Barbell Front Raise",
    muscleGroup: "SHOULDERS",
    ...yt("EIkcEM9PACc"),
  },

  // Abs
  { name: "Crunch", muscleGroup: "ABS", ...yt("fayw8A7-w6s") },
  { name: "Reverse Crunch", muscleGroup: "ABS", ...yt("nHVurpS8aZ4") },
  { name: "Lying Leg Raise", muscleGroup: "ABS", ...yt("YSbcuhtLJTo") },
  { name: "Chair Leg Raise", muscleGroup: "ABS", ...yt("-nfvJ5Hh1ZE") },
  { name: "Cable Crunch", muscleGroup: "ABS", ...yt("hTdyAvT9k4g") },
  { name: "Plank", muscleGroup: "ABS", ...yt("fldSXH9ZCtI"), isTimeBased: true },
  { name: "Side Plank", muscleGroup: "ABS", ...yt("7BJAp7BWxA8"), isTimeBased: true },
  { name: "Dumbbell Side Bends", muscleGroup: "ABS", ...yt("PIyzgvKc7EI") },

  // Triceps
  {
    name: "Close Grip Barbell Bench Press",
    muscleGroup: "TRICEPS",
    ...yt("4P_f4T8qTZQ"),
  },
  {
    name: "Seated Dumbbell Overhead Triceps Extension",
    muscleGroup: "TRICEPS",
    ...yt("iSrBs1kyKkA"),
  },
  {
    name: "Parallel Bar Triceps Dips",
    muscleGroup: "TRICEPS",
    ...yt("nuXBVQP0vCo"),
  },
  { name: "Bench Dips", muscleGroup: "TRICEPS", ...yt("1mOhtW6IVsI") },
  {
    name: "Dumbbell One-Arm Triceps Extension",
    muscleGroup: "TRICEPS",
    ...yt("r6ziRqwjG9E"),
  },
  {
    name: "Lying Barbell Extension",
    muscleGroup: "TRICEPS",
    ...yt("YIUxnAqyOkw"),
  },
  {
    name: "Lying Dumbbell Extension",
    muscleGroup: "TRICEPS",
    ...yt("T20j26GxfQ0"),
  },
  { name: "Seated French Press", muscleGroup: "TRICEPS", ...yt("pGbPpVsw-aw") },
  {
    name: "Triceps Dumbbell Kickback",
    muscleGroup: "TRICEPS",
    ...yt("i__ebQzDgmI"),
  },
  {
    name: "Cable Triceps Extension",
    muscleGroup: "TRICEPS",
    ...yt("3AaoXJ5A5ik"),
  },

  // Calves
  { name: "Standing Calf Raise", muscleGroup: "CALVES", ...yt("cC2IsZTeAAQ") },
  { name: "Seated Calf Raise", muscleGroup: "CALVES", ...yt("NKQrzl3ttWo") },
  { name: "Calf Press", muscleGroup: "CALVES", ...yt("QkOxqaTSGXE") },

  // Forearms
  {
    name: "Standing Barbell Wrist Curl Behind Back",
    muscleGroup: "FOREARMS",
    ...yt("2Q7Wub9l8PQ"),
  },
  {
    name: "Seated Barbell Wrist Curl",
    muscleGroup: "FOREARMS",
    ...yt("6A1Mtz8rgb0"),
  },
  {
    name: "Reverse Barbell Curl",
    muscleGroup: "FOREARMS",
    ...yt("qhrPX84GMT0"),
  },

  // Traps
  { name: "Dumbbell Shrugs", muscleGroup: "TRAPS", ...yt("xqATasgp6j4") },

  // Cardio
  { name: "Bicycle", muscleGroup: "CARDIO", ...yt("HIzrKDY-OaQ") },
  { name: "Treadmill", muscleGroup: "CARDIO", ...yt("ACxd7PICkAo") },
  { name: "Stepper", muscleGroup: "CARDIO", ...yt("BQINTFLUKEk") },
];

async function main() {
  console.log("Seeding exercises...");

  const existingExercises = await prisma.exercise.findMany({
    select: { id: true, name: true, muscleGroup: true },
  });

  const exactExerciseIndex = new Map(
    existingExercises.map((ex) => [`${ex.name}||${ex.muscleGroup}`, ex]),
  );
  const nameExerciseIndex = existingExercises.reduce((map, ex) => {
    const list = map.get(ex.name) ?? [];
    list.push(ex);
    map.set(ex.name, list);
    return map;
  }, new Map<string, Array<(typeof existingExercises)[number]>>());

  for (const exercise of exercises) {
    const exactKey = `${exercise.name}||${exercise.muscleGroup}`;
    const existingExact = exactExerciseIndex.get(exactKey);

    if (existingExact) {
      await prisma.exercise.update({
        where: { id: existingExact.id },
        data: {
          thumbnailUrl: exercise.thumbnailUrl,
          videoUrl: exercise.videoUrl,
          isTimeBased: exercise.isTimeBased ?? false,
        },
      });
      continue;
    }

    const sameName = nameExerciseIndex.get(exercise.name) ?? [];
    if (sameName.length === 1) {
      const existing = sameName[0];
      await prisma.exercise.update({
        where: { id: existing.id },
        data: {
          muscleGroup: exercise.muscleGroup,
          thumbnailUrl: exercise.thumbnailUrl,
          videoUrl: exercise.videoUrl,
          isTimeBased: exercise.isTimeBased ?? false,
        },
      });
      continue;
    }

    await prisma.exercise.create({
      data: { ...exercise, isTimeBased: exercise.isTimeBased ?? false },
    });
  }

  // Cleanup old exercises not in the seed list.
  // Use the same composite key as the unique index so moved exercises
  // are treated correctly when only the muscle group changes.
  const seedExerciseKeys = exercises.map((e) => `${e.name}||${e.muscleGroup}`);
  const existingExercisesAfterSeed = await prisma.exercise.findMany({
    select: { id: true, name: true, muscleGroup: true },
  });

  for (const dbEx of existingExercisesAfterSeed) {
    const exerciseKey = `${dbEx.name}||${dbEx.muscleGroup}`;
    if (!seedExerciseKeys.includes(exerciseKey)) {
      try {
        console.log(
          `Deleting removed exercise: ${dbEx.name} (${dbEx.muscleGroup})...`,
        );
        await prisma.exercise.delete({ where: { id: dbEx.id } });
      } catch {
        console.warn(
          `Could not delete ${dbEx.name} (${dbEx.muscleGroup})` +
            " (it might be referenced by existing logs).",
        );
      }
    }
  }

  console.log(`Seeded ${exercises.length} exercises.`);

  // Seed test user from environment variables
  console.log("Seeding test user...");

  const testUserEmail = process.env.TEST_USER_EMAIL;
  const testUserName = process.env.TEST_USER_NAME;
  const testUserPassword = process.env.TEST_USER_PASSWORD;
  const testUserAge = process.env.TEST_USER_AGE
    ? parseInt(process.env.TEST_USER_AGE)
    : undefined;
  const testUserWeightKg = process.env.TEST_USER_WEIGHT_KG
    ? parseFloat(process.env.TEST_USER_WEIGHT_KG)
    : undefined;
  const testUserHeightCm = process.env.TEST_USER_HEIGHT_CM
    ? parseFloat(process.env.TEST_USER_HEIGHT_CM)
    : undefined;

  if (testUserEmail && testUserName) {
    const hashedPassword = testUserPassword
      ? await bcryptjs.hash(testUserPassword, 10)
      : undefined;

    await prisma.user.upsert({
      where: { email: testUserEmail },
      update: {
        name: testUserName,
        age: testUserAge,
        weightKg: testUserWeightKg,
        heightCm: testUserHeightCm,
        ...(hashedPassword && { password: hashedPassword }),
      },
      create: {
        email: testUserEmail,
        name: testUserName,
        age: testUserAge,
        weightKg: testUserWeightKg,
        heightCm: testUserHeightCm,
        ...(hashedPassword && { password: hashedPassword }),
      },
    });
    console.log(`Seeded test user: ${testUserEmail}`);
  } else {
    console.warn(
      "TEST_USER_EMAIL or TEST_USER_NAME not found in environment variables. Skipping test user seeding.",
    );
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
