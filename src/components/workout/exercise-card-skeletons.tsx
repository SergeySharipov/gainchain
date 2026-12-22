import { Skeleton } from "@/components/ui/skeleton";

/** Shaped like exercise cards, while a day loads. */
export function ExerciseCardSkeletons() {
  return (
    <div role="status" aria-label="Loading workout" className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-card rounded-xl p-2 space-y-1.5">
          <div className="flex items-center gap-3 pl-6">
            <Skeleton className="m-1 h-10 w-12 rounded-lg" />
            <Skeleton className="h-4 w-36" />
          </div>
          <div className="flex gap-2">
            {Array.from({ length: 3 }).map((_, j) => (
              <Skeleton key={j} className="h-11 w-16 rounded-lg" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
