import { loadBar, platesText, STANDARD_BAR, type Plate } from "@/lib/plates";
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
        "flex min-w-0 flex-1 items-center gap-[0.15em]",
        side === "left" && "flex-row-reverse",
      )}
    >
      <span className="h-[1.5em] w-[0.5em] shrink-0 rounded-[0.15em] bg-[#8e8e93]" />
      {plates.map((plate, i) => (
        <span
          // A plate that stays put keeps its key, so only new ones slide on.
          key={`${i}-${plate}`}
          className={cn(
            "shrink-0 rounded-[0.25em]",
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
 * Which plates to put on each end of the bar for `weight`, drawn and written
 * out. `bar` is the user's saved empty bar, or 0 for a standard one.
 */
export function PlateGuide({
  weight,
  bar = 0,
  drawing = true,
  demoReps,
  className,
}: {
  weight: number;
  bar?: number;
  /** False leaves just the line of text, where space is short. */
  drawing?: boolean;
  /** For the landing page: slides new plates on, and lifts the bar each time this goes up. */
  demoReps?: number;
  className?: string;
}) {
  const animated = demoReps != null;
  const barWeight = bar > 0 ? bar : STANDARD_BAR;
  const load = loadBar(weight, barWeight);
  const plates = load?.plates ?? [];

  return (
    <div className={cn("space-y-2 text-[7px]", className)}>
      {drawing && (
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
        {!load ? (
          `Lighter than a ${barWeight} lb bar`
        ) : plates.length === 0 ? (
          `Just the ${barWeight} lb bar`
        ) : (
          <>
            {barWeight} lb bar, each side:{" "}
            <span className="font-semibold text-foreground tabular-nums">{platesText(plates)}</span>
          </>
        )}
        {load && load.short > 0 && ` (${load.short} lb short)`}
      </p>
    </div>
  );
}
