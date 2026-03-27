export function calculateBTCReward(): number {
  return Math.floor(Math.random() * 50) + 1;
}

export function getStreakMultiplier(gymDaysThisWeek: number): number {
  if (gymDaysThisWeek >= 3) return 2;
  if (gymDaysThisWeek >= 2) return 1.5;
  return 1;
}

export type LevelInfo = {
  level: number;
  title: string;
  currentXP: number;
  xpForLevel: number;
  xpForNextLevel: number;
  progress: number;
};

const LEVELS = [
  { min: 0, title: "Motor Unit Rookie" },
  { min: 200, title: "CNS Initiate" },
  { min: 500, title: "Hypertrophy Seeker" },
  { min: 1000, title: "Motor Cortex Warrior" },
  { min: 2000, title: "Henneman's Champion" },
];

export function getLevelInfo(totalBTC: number): LevelInfo {
  let levelIndex = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalBTC >= LEVELS[i].min) {
      levelIndex = i;
      break;
    }
  }

  const current = LEVELS[levelIndex];
  const next = LEVELS[levelIndex + 1];
  const xpForLevel = current.min;
  const xpForNextLevel = next?.min ?? current.min + 1000;

  return {
    level: levelIndex + 1,
    title: current.title,
    currentXP: totalBTC,
    xpForLevel,
    xpForNextLevel,
    progress: Math.min(
      ((totalBTC - xpForLevel) / (xpForNextLevel - xpForLevel)) * 100,
      100
    ),
  };
}
