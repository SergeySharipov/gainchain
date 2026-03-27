import { PrismaClient, MuscleGroup } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const exercises: { name: string; muscleGroup: MuscleGroup; icon: string }[] = [
  // Back
  { name: "Pull Up", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Lat Pull Down", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Seated Cable Row", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Barbell Row", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Dumbbell Row", muscleGroup: "BACK", icon: "🏋️" },
  { name: "T-Bar Row", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Hyperextension", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Deadlift", muscleGroup: "BACK", icon: "🏋️" },
  { name: "Face Pull", muscleGroup: "BACK", icon: "🏋️" },

  // Biceps
  { name: "Barbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Dumbbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Hammer Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Preacher Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Cable Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Incline Dumbbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Concentration Curl", muscleGroup: "BICEPS", icon: "💪" },

  // Chest
  { name: "Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Incline Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Dumbbell Fly", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Cable Crossover", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Push Up", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Dips", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Incline Dumbbell Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Machine Chest Press", muscleGroup: "CHEST", icon: "🫁" },

  // Legs
  { name: "Squat", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Leg Press", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Romanian Deadlift", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Leg Extension", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Leg Curl", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Calf Raise", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Lunge", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Bulgarian Split Squat", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Hip Thrust", muscleGroup: "LEGS", icon: "🦵" },

  // Shoulders
  { name: "Overhead Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Lateral Raise", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Front Raise", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Rear Delt Fly", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Arnold Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Upright Row", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Shrug", muscleGroup: "SHOULDERS", icon: "🙆" },

  // Abs
  { name: "Crunch", muscleGroup: "ABS", icon: "🔥" },
  { name: "Plank", muscleGroup: "ABS", icon: "🔥" },
  { name: "Hanging Leg Raise", muscleGroup: "ABS", icon: "🔥" },
  { name: "Cable Crunch", muscleGroup: "ABS", icon: "🔥" },
  { name: "Ab Wheel Rollout", muscleGroup: "ABS", icon: "🔥" },
  { name: "Russian Twist", muscleGroup: "ABS", icon: "🔥" },
];

async function main() {
  console.log("Seeding exercises...");

  for (const exercise of exercises) {
    await prisma.exercise.upsert({
      where: {
        name_muscleGroup: {
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
        },
      },
      update: {},
      create: exercise,
    });
  }

  console.log(`Seeded ${exercises.length} exercises.`);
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
