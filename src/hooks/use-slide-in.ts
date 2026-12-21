import { useState } from "react";

const BASE = "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-180 motion-safe:ease-out";

/**
 * Classes that slide content in from the side it lies on: later values from the
 * right, earlier ones from the left. Empty until the value first changes.
 *
 * `value` must sort chronologically as a string (YYYY-MM-DD, YYYY-MM). Also use
 * it as the element's `key`: the animation only plays when the element mounts.
 */
export function useSlideIn(value: string) {
  const [last, setLast] = useState({ value, className: "" });
  if (last.value === value) return last.className;

  const from =
    value > last.value
      ? "motion-safe:slide-in-from-right-6"
      : "motion-safe:slide-in-from-left-6";
  const className = `${BASE} ${from}`;
  setLast({ value, className });
  return className;
}
