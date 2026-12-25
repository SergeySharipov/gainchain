/** Ready-made aims for "My focus". Each goes on a line of its own, most important first. */
export const FOCUS_CHOICES = ["Build muscle", "Get stronger", "Lose fat", "Stay healthy"] as const;

export type FocusChoice = (typeof FOCUS_CHOICES)[number];

const aims = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

const bare = (line: string) => line.replace(/\.$/, "").toLowerCase();

/** Whether a line starts with the choice, alone or with the user's own words after it. */
function isAbout(line: string, choice: FocusChoice): boolean {
  const start = choice.toLowerCase();
  return line.toLowerCase().startsWith(start) && !/^[\p{L}\p{N}]/u.test(line.slice(start.length));
}

/** The choice's place among the lines, from 1, or null when it isn't there. */
export function focusRank(text: string, choice: FocusChoice): number | null {
  const index = aims(text).findIndex((line) => isAbout(line, choice));
  return index === -1 ? null : index + 1;
}

/**
 * Adds the choice as the last line, or takes it out when it is there. Null when
 * neither can be done: the user added words to its line, which removing it
 * would lose, or the text would get longer than maxLength.
 */
export function toggleFocusChoice(text: string, choice: FocusChoice, maxLength: number): string | null {
  if (focusRank(text, choice) != null) {
    const lines = text.split("\n");
    const kept = lines.filter((line) => bare(line.trim()) !== choice.toLowerCase());
    return kept.length === lines.length ? null : kept.join("\n");
  }
  const before = text.trimEnd();
  const next = before ? `${before}\n${choice}` : choice;
  return next.length > maxLength ? null : next;
}
