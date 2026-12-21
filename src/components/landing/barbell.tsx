import { platesPerSide, type Plate } from "@/lib/plates";
import { cn } from "@/lib/utils";

const PLATE_STYLE: Record<Plate, string> = {
  45: "h-32 w-5 bg-muscle-back",
  25: "h-24 w-4 bg-muscle-legs",
  10: "h-20 w-3.5 bg-muscle-abs",
  5: "h-16 w-3 bg-muscle-shoulders",
  2.5: "h-12 w-2.5 bg-muscle-chest",
  1: "h-9 w-2 bg-muscle-forearms",
  0.5: "h-7 w-1.5 bg-muscle-traps",
};

function Side({ plates, side }: { plates: Plate[]; side: "left" | "right" }) {
  return (
    <div className={cn("flex flex-1 items-center gap-0.5", side === "left" && "flex-row-reverse")}>
      <span className="h-6 w-2 shrink-0 rounded-sm bg-[#8e8e93]" />
      {plates.map((plate, i) => (
        <span
          // A plate that stays put keeps its key, so only new ones slide on.
          key={`${i}-${plate}`}
          className={cn(
            "shrink-0 rounded-sm animate-in fade-in duration-300 motion-reduce:animate-none",
            side === "left" ? "slide-in-from-left-16" : "slide-in-from-right-16",
            PLATE_STYLE[plate],
          )}
        />
      ))}
      <span className="h-3 min-w-3 flex-1 rounded-sm bg-[#8e8e93]" />
    </div>
  );
}

/** A drawn barbell loaded to `weight`. It does one rep each time `rep` goes up. */
export function Barbell({ weight, rep }: { weight: number; rep: number }) {
  const plates = platesPerSide(weight);
  return (
    <div aria-hidden className="flex h-44 items-end overflow-hidden">
      <div key={rep} className={cn("flex h-32 w-full items-center", rep > 0 && "barbell-rep")}>
        <Side plates={plates} side="left" />
        <span className="h-2 w-[30%] shrink-0 bg-[#8e8e93]" />
        <Side plates={plates} side="right" />
      </div>
    </div>
  );
}
