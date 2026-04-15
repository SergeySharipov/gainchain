"use client";

import { motion } from "framer-motion";

// ─── SVG coordinate system ────────────────────────────────────────────────────
// viewBox "0 0 100 220", center x = 50
const CX = 50;

// Fixed Y levels
const HEAD_CY = 13;
const HEAD_R = 10;
const NECK_TOP_Y = 23;
const NECK_BOT_Y = 33;
const NECK_HALF = 4.5;
const SHOULDER_Y = 42;
const CHEST_MID_Y = 56;
const WAIST_Y = 86;
const HIP_Y = 108;
const CROTCH_Y = 122;
const ANKLE_Y = 208;

// ─── Reference measurements → SVG half-widths ─────────────────────────────────
// At reference body (90cm chest / 74cm waist / 96cm hips), the SVG half-widths
// (distance from center to silhouette edge) are the values below.
const REF = {
  chest: { cm: 90, half: 21 },
  waist: { cm: 74, half: 12 },
  hips:  { cm: 96, half: 19 },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function toHalf(
  measuredCm: number | undefined,
  ref: { cm: number; half: number },
  min: number,
  max: number,
): number {
  if (!measuredCm || measuredCm <= 0) return ref.half;
  return clamp((measuredCm / ref.cm) * ref.half, min, max);
}

// ─── Unit normalisation ────────────────────────────────────────────────────────
function toCm(value: number, unit: string): number {
  if (unit === "in") return value * 2.54;
  return value; // assume cm
}

// ─── Measurement key → body part fuzzy match ───────────────────────────────────
const ALIASES: Record<"chest" | "waist" | "hips", string[]> = {
  chest: ["chest", "bust", "pectoral", "breast"],
  waist: ["waist", "abdomen", "belly", "stomach", "mid"],
  hips:  ["hip",   "pelvis", "glute",  "buttock"],
};

function findBodyMeasurements(data: Record<string, { value: number; unit: string }>): {
  chestCm?: number;
  waistCm?: number;
  hipsCm?:  number;
} {
  const result: { chestCm?: number; waistCm?: number; hipsCm?: number } = {};
  for (const [key, { value, unit }] of Object.entries(data)) {
    const lk = key.toLowerCase();
    for (const [part, aliases] of Object.entries(ALIASES) as [
      keyof typeof ALIASES,
      string[],
    ][]) {
      const propKey = `${part}Cm` as "chestCm" | "waistCm" | "hipsCm";
      if (result[propKey] === undefined && aliases.some((a) => lk.includes(a))) {
        result[propKey] = toCm(value, unit);
      }
    }
  }
  return result;
}

// ─── SVG path builder ─────────────────────────────────────────────────────────
// Always produces exactly 17 commands (M L C C L L L L C L L L L C C L Z)
// so Framer Motion can interpolate between paths if needed.
function buildBodyPath(
  shoulderHalf: number,
  waistHalf: number,
  hipHalf: number,
): string {
  const f = (n: number) => n.toFixed(1);

  // Leg geometry derived from hipHalf
  const legOuterX  = hipHalf * 0.88; // outer thigh edge
  const legInnerX  = hipHalf * 0.22; // inner thigh edge (gap between legs)
  const ankleOuterX = hipHalf * 0.72; // outer ankle (slight taper)
  const ankleInnerX = legInnerX;      // inner ankle stays parallel

  return [
    // ── Left side, top → bottom ─────────────────────────────────────────────
    `M ${f(CX - NECK_HALF)} ${NECK_BOT_Y}`,              // top-left neck junction
    `L ${f(CX - shoulderHalf)} ${SHOULDER_Y}`,            // left shoulder peak
    // shoulder → waist (hourglass in)
    `C ${f(CX - shoulderHalf)} ${CHEST_MID_Y} ${f(CX - waistHalf)} ${WAIST_Y - 10} ${f(CX - waistHalf)} ${WAIST_Y}`,
    // waist → hip (flare out)
    `C ${f(CX - waistHalf)} ${WAIST_Y + 10} ${f(CX - hipHalf)} ${HIP_Y - 6} ${f(CX - hipHalf)} ${HIP_Y}`,
    `L ${f(CX - legOuterX)} ${CROTCH_Y}`,                // hip → outer thigh
    `L ${f(CX - ankleOuterX)} ${ANKLE_Y}`,               // outer leg → ankle
    `L ${f(CX - ankleInnerX)} ${ANKLE_Y}`,               // left foot inner
    `L ${f(CX - legInnerX)} ${CROTCH_Y}`,                // inner leg → crotch
    // ── Crotch curve (left inner → right inner) ─────────────────────────────
    `C ${f(CX - legInnerX)} ${CROTCH_Y + 7} ${f(CX + legInnerX)} ${CROTCH_Y + 7} ${f(CX + legInnerX)} ${CROTCH_Y}`,
    // ── Right side, bottom → top ─────────────────────────────────────────────
    `L ${f(CX + ankleInnerX)} ${ANKLE_Y}`,               // inner leg → ankle
    `L ${f(CX + ankleOuterX)} ${ANKLE_Y}`,               // right foot outer
    `L ${f(CX + legOuterX)} ${CROTCH_Y}`,                // outer leg → crotch
    `L ${f(CX + hipHalf)} ${HIP_Y}`,                     // outer thigh → hip
    // hip → waist (narrow in)
    `C ${f(CX + hipHalf)} ${HIP_Y - 6} ${f(CX + waistHalf)} ${WAIST_Y + 10} ${f(CX + waistHalf)} ${WAIST_Y}`,
    // waist → shoulder (flare out)
    `C ${f(CX + waistHalf)} ${WAIST_Y - 10} ${f(CX + shoulderHalf)} ${CHEST_MID_Y} ${f(CX + shoulderHalf)} ${SHOULDER_Y}`,
    `L ${f(CX + NECK_HALF)} ${NECK_BOT_Y}`,              // right shoulder → neck
    `Z`,
  ].join(" ");
}

// ─── Component ────────────────────────────────────────────────────────────────
export type SilhouetteMeasurements = Record<
  string,
  { value: number; unit: string }
>;

type Props = {
  measurements: SilhouetteMeasurements;
  /** "solid" = filled shape (after); "ghost" = dashed outline (before) */
  variant?: "solid" | "ghost";
  color?: string;
};

export function BodySilhouette({
  measurements,
  variant = "solid",
  color = "#a78bfa",
}: Props) {
  const { chestCm, waistCm, hipsCm } = findBodyMeasurements(measurements);

  const shoulderHalf = toHalf(chestCm, REF.chest, 14, 27);
  const waistHalf    = toHalf(waistCm, REF.waist,  7, 20);
  const hipHalf      = toHalf(hipsCm,  REF.hips,  12, 26);

  const path = buildBodyPath(shoulderHalf, waistHalf, hipHalf);
  const isSolid = variant === "solid";

  const fillProps = isSolid
    ? { fill: color, stroke: "none", strokeDasharray: undefined, opacity: 0.82 }
    : {
        fill: "none",
        stroke: color,
        strokeWidth: 1.5,
        strokeDasharray: "3 2",
        opacity: 0.45,
      };

  return (
    <motion.svg
      viewBox="0 0 100 220"
      className="w-full"
      style={{ maxWidth: 110 }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      {/* Head */}
      <circle
        cx={CX}
        cy={HEAD_CY}
        r={HEAD_R}
        fill={fillProps.fill}
        stroke={fillProps.stroke ?? "none"}
        strokeWidth={fillProps.strokeWidth}
        strokeDasharray={fillProps.strokeDasharray}
        opacity={fillProps.opacity}
      />
      {/* Neck */}
      <rect
        x={CX - NECK_HALF}
        y={NECK_TOP_Y}
        width={NECK_HALF * 2}
        height={NECK_BOT_Y - NECK_TOP_Y}
        fill={fillProps.fill}
        stroke={fillProps.stroke ?? "none"}
        strokeWidth={fillProps.strokeWidth}
        strokeDasharray={fillProps.strokeDasharray}
        opacity={fillProps.opacity}
      />
      {/* Body */}
      <path
        d={path}
        fill={fillProps.fill}
        stroke={fillProps.stroke ?? "none"}
        strokeWidth={fillProps.strokeWidth}
        strokeDasharray={fillProps.strokeDasharray}
        strokeLinejoin="round"
        opacity={fillProps.opacity}
      />
    </motion.svg>
  );
}
