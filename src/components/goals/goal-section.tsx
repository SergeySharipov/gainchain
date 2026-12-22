"use client";

import { useMemo } from "react";
import { ChevronDown, Target } from "lucide-react";
import { GoalRow, type GoalRowHandlers } from "@/components/goals/goal-row";
import type { Goal } from "@/hooks/use-goals";
import { buildGoalCards, type GoalCard, type GoalSection } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

function GoalCardView({ card, ...handlers }: { card: GoalCard } & GoalRowHandlers) {
  if (card.kind === "measurement") {
    return (
      <div className="bg-card rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Target className="h-4 w-4 text-violet-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold">
              {card.goal.measurementLabel ?? card.goal.measurementKey}
            </p>
            <p className="text-xs text-muted-foreground">Measurement goal</p>
          </div>
        </div>
        <GoalRow goal={card.goal} {...handlers} />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Target className="h-4 w-4 text-primary shrink-0" />
        <div>
          <p className="text-sm font-semibold">{card.exerciseName}</p>
          {card.muscleGroup && (
            <p className="text-xs text-muted-foreground capitalize">
              {card.muscleGroup.toLowerCase()}
            </p>
          )}
        </div>
      </div>
      <div className="divide-y divide-white/[0.05]">
        {card.goals.map((goal) => (
          <GoalRow key={goal.id} goal={goal} {...handlers} />
        ))}
      </div>
    </div>
  );
}

const sectionTitles: Record<GoalSection, string> = {
  attention: "Needs attention",
  active: "In progress",
  achieved: "Achieved",
};

/** Goals under one heading, grouped into cards; nothing when there are none. */
export function GoalSectionView({
  section,
  goals,
  collapsed,
  onToggle,
  ...handlers
}: {
  section: GoalSection;
  goals: Goal[];
  /** Set only for a section the user can fold away. */
  collapsed?: boolean;
  onToggle?: () => void;
} & GoalRowHandlers) {
  const cards = useMemo(() => buildGoalCards(goals), [goals]);
  if (goals.length === 0) return null;

  const heading = (
    <>
      {section === "attention" && <span className="h-1.5 w-1.5 rounded-full bg-destructive" />}
      <span>{sectionTitles[section]}</span>
      <span className="tabular-nums">{goals.length}</span>
    </>
  );
  const headingClass =
    "flex items-center gap-1.5 text-xs font-medium text-muted-foreground";

  return (
    <section className="space-y-3">
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          className={cn(headingClass, "w-full py-1 hover:text-foreground")}
        >
          {heading}
          <ChevronDown
            className={cn("ml-auto h-4 w-4 transition-transform", !collapsed && "rotate-180")}
          />
        </button>
      ) : (
        <h2 className={headingClass}>{heading}</h2>
      )}
      {!collapsed &&
        cards.map((card) => <GoalCardView key={card.key} card={card} {...handlers} />)}
    </section>
  );
}
