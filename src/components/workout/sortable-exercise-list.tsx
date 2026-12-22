"use client";

import type { ComponentProps, CSSProperties, ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ExerciseCard } from "@/components/workout/exercise-card";
import type { ExerciseLogWithDetails } from "@/types";

/** An exercise card that can be dragged; goes inside a SortableExerciseList. */
export function SortableExerciseCard({
  log,
  ...cardProps
}: {
  log: ExerciseLogWithDetails;
} & Omit<ComponentProps<typeof ExerciseCard>, "exerciseLog" | "sortableProps">) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: log.id });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <ExerciseCard
      exerciseLog={log}
      sortableProps={{
        setNodeRef,
        style,
        listeners: listeners ?? {},
        attributes: attributes ?? {},
        isDragging,
      }}
      {...cardProps}
    />
  );
}

/** Lets the cards inside be dragged into a new order. */
export function SortableExerciseList({
  allIds,
  visibleIds,
  onReorder,
  children,
}: {
  /** Every exercise of the day, in order. */
  allIds: string[];
  /** The ones on screen: fewer than `allIds` while a muscle filter is on. */
  visibleIds: string[];
  /** Gets every id of the day in the new order. */
  onReorder: (orderedIds: string[]) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const oldIndex = allIds.indexOf(String(active.id));
    const newIndex = allIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    onReorder(arrayMove(allIds, oldIndex, newIndex));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={visibleIds} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
