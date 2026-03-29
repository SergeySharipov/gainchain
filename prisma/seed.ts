import { PrismaClient, MuscleGroup } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const exercises: { name: string; muscleGroup: MuscleGroup; icon: string }[] = [
  // Chest
  { name: "Barbell Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Incline Barbell Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Decline Barbell Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Dumbbell Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Incline Dumbbell Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Decline Dumbbell Bench Press", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Barbell Pullover", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Dumbbell Pullover", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Parallel Bar Chest Dips", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Push Up", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Dumbbell Flyes", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Incline Dumbbell Flyes", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Pec Dec", muscleGroup: "CHEST", icon: "🫁" },
  { name: "Cable Crossover", muscleGroup: "CHEST", icon: "🫁" },

  // Biceps
  { name: "Barbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Seated Incline Dumbbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Standing Dumbbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Supinating Dumbbell Biceps Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Hammer Dumbbell Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Dumbbell Concentration Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "EZ Bar Preacher Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Cable Preacher Curl", muscleGroup: "BICEPS", icon: "💪" },
  { name: "Cable Curl", muscleGroup: "BICEPS", icon: "💪" },

  // Legs
  { name: "Deadlift", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Romanian Deadlift", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Stiff-Legged Dumbbell Deadlifts", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Single Leg Deadlift", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Leg Press", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Barbell Squat", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Front Barbell Squat", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Dumbbell Squat", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Smith Machine Squat", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Dumbbell Lunges", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Barbell Lunges", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Dumbbell Step Up", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Leg Curl", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Lying Leg Curl", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Leg Extension", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Hip Adductor", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Hip Abduction", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Side-Lying Adductor", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Side-Lying Abductor", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Jump Squats", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Burpee", muscleGroup: "LEGS", icon: "🦵" },
  { name: "Mountain Climber", muscleGroup: "LEGS", icon: "🦵" },

  // Shoulders
  { name: "Overhead Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Seated Dumbbell Shoulder Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Standing Dumbbell Overhead Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Arnold Dumbbell Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Seated Barbell Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Smith Machine Shoulder Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Smith Machine Overhead Shoulder Press", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Barbell Upright Row", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Dumbbell Lateral Raise", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Bent Over Dumbbell Reverse Fly", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Cable Rope Rear-Delt Rows", muscleGroup: "SHOULDERS", icon: "🙆" },
  { name: "Barbell Front Raise", muscleGroup: "SHOULDERS", icon: "🙆" },

  // Abs
  { name: "Crunch", muscleGroup: "ABS", icon: "🔥" },
  { name: "Reverse Crunch", muscleGroup: "ABS", icon: "🔥" },
  { name: "Lying Leg Raise", muscleGroup: "ABS", icon: "🔥" },
  { name: "Chair Leg Raise", muscleGroup: "ABS", icon: "🔥" },
  { name: "Cable Crunch", muscleGroup: "ABS", icon: "🔥" },
  { name: "Plank", muscleGroup: "ABS", icon: "🔥" },
  { name: "Side Plank", muscleGroup: "ABS", icon: "🔥" },
  { name: "Dumbbell Side Bends", muscleGroup: "ABS", icon: "🔥" },

  // Triceps
  { name: "Close Grip Barbell Bench Press", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Seated Dumbbell Overhead Triceps Extension", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Parallel Bar Triceps Dips", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Bench Dips", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Dumbbell One-Arm Triceps Extension", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Lying Barbell Extension", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Lying Dumbbell Extension", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Seated French Press", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Triceps Dumbbell Kickback", muscleGroup: "TRICEPS", icon: "💥" },
  { name: "Cable Triceps Extension", muscleGroup: "TRICEPS", icon: "💥" },

  // Calves
  { name: "Standing Calf Raise", muscleGroup: "CALVES", icon: "🦶" },
  { name: "Seated Calf Raise", muscleGroup: "CALVES", icon: "🦶" },
  { name: "Calf Press", muscleGroup: "CALVES", icon: "🦶" },

  // Forearms
  { name: "Standing Barbell Wrist Curl Behind Back", muscleGroup: "FOREARMS", icon: "🤜" },
  { name: "Seated Barbell Wrist Curl", muscleGroup: "FOREARMS", icon: "🤜" },
  { name: "Reverse Barbell Curl", muscleGroup: "FOREARMS", icon: "🤜" },

  // Traps
  { name: "Dumbbell Shrugs", muscleGroup: "TRAPS", icon: "🏔️" },

  // Cardio
  { name: "Bicycle", muscleGroup: "CARDIO", icon: "🚴" },
  { name: "Treadmill", muscleGroup: "CARDIO", icon: "🚴" },
  { name: "Stepper", muscleGroup: "CARDIO", icon: "🚴" },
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
