/** Ready-made aims for "My focus". */
export const FOCUS_CHOICES = ["Build muscle", "Get stronger", "Lose fat", "Stay healthy"] as const;

export type FocusChoice = (typeof FOCUS_CHOICES)[number];

/** The picked aims, most important first, and what the user added in their own words. */
export type Focus = { aims: FocusChoice[]; note: string };

const isChoice = (line: string): line is FocusChoice => (FOCUS_CHOICES as readonly string[]).includes(line);

/** Reads a saved focus: the aims are its first lines, the note is everything after them. */
export function parseFocus(text: string | null): Focus {
  const lines = (text ?? "").split("\n");
  const aims: FocusChoice[] = [];
  for (const line of lines) {
    if (!isChoice(line) || aims.includes(line)) break;
    aims.push(line);
  }
  return { aims, note: lines.slice(aims.length).join("\n").trim() };
}

/** The focus as it is saved and sent to the AI, or null when there is none. */
export function formatFocus({ aims, note }: Focus): string | null {
  return [...aims, note.trim()].filter(Boolean).join("\n") || null;
}

/** Adds the aim as the least important one, or takes it out so the ones after it move up. */
export function toggleAim(aims: FocusChoice[], choice: FocusChoice): FocusChoice[] {
  return aims.includes(choice) ? aims.filter((aim) => aim !== choice) : [...aims, choice];
}
