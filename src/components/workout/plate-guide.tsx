import { describeLoad, platesText, type Plate, type PlateSetup } from "@/lib/plates";
import { cn } from "@/lib/utils";

// Sized in em, so the drawing scales with its font size.
const PLATE_STYLE: Record<Plate, string> = {
  45: "h-[8em] w-[1.25em] bg-muscle-back",
  25: "h-[6.5em] w-[1.1em] bg-muscle-legs",
  10: "h-[5em] w-[1em] bg-muscle-abs",
  5: "h-[4em] w-[0.9em] bg-muscle-shoulders",
  2.5: "h-[3em] w-[0.75em] bg-muscle-chest",
};

function BarEnd({ plates, side, animated }: { plates: Plate[]; side: "left" | "right"; animated?: boolean }) {
  return (
    <div
      className={cn(
        "flex w-0 min-w-0 flex-1 items-center gap-[0.15em] overflow-hidden",
        side === "left" && "flex-row-reverse",
      )}
    >
      <span className="h-[1.5em] w-[0.5em] shrink-0 rounded-[0.15em] bg-[#8e8e93]" />
      {plates.map((plate, i) => (
        <span
          // A plate that stays put keeps its key, so only new ones slide on.
          key={`${i}-${plate}`}
          className={cn(
            // Shrinks rather than running off the bar at very heavy weights.
            "min-w-px rounded-[0.25em]",
            animated && "animate-in fade-in duration-300 motion-reduce:animate-none",
            animated && (side === "left" ? "slide-in-from-left-16" : "slide-in-from-right-16"),
            PLATE_STYLE[plate],
          )}
        />
      ))}
      <span className="h-[0.75em] min-w-[0.75em] flex-1 rounded-[0.15em] bg-[#8e8e93]" />
    </div>
  );
}

/**
 * Which plates to load for `weight`, written out, and drawn when they go on a
 * bar. `empty` is what the user saved for the empty bar or machine, or 0.
 */
export function PlateGuide({
  setup,
  weight,
  empty = 0,
  drawing = true,
  demoReps,
  className,
}: {
  setup: PlateSetup;
  weight: number;
  empty?: number;
  /** False leaves just the line of text, where space is short. */
  drawing?: boolean;
  /** For the landing page: slides new plates on, and lifts the bar each time this goes up. */
  demoReps?: number;
  className?: string;
}) {
  const animated = demoReps != null;
  const { text, plates, short } = describeLoad(setup, weight, empty);

  return (
    <div className={cn("space-y-2 text-[7px]", className)}>
      {drawing && (setup === "barbell" || setup === "smith") && (
        <div
          aria-hidden
          className={cn(
            "mx-auto flex h-[8em] w-full max-w-[36em] items-center",
            // Two names for one animation: swapping them replays it without remounting the plates.
            demoReps ? (demoReps % 2 ? "barbell-rep-odd" : "barbell-rep-even") : null,
          )}
        >
          <BarEnd plates={plates} side="left" animated={animated} />
          <span className="h-[0.5em] w-[28%] shrink-0 bg-[#8e8e93]" />
          <BarEnd plates={plates} side="right" animated={animated} />
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">
        {text}
        {plates.length > 0 && (
          <span className="font-semibold text-foreground tabular-nums"> {platesText(plates)}</span>
        )}
        {short > 0 && ` (${short} lb short)`}
      </p>
    </div>
  );
}
