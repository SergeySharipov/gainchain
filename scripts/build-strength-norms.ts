/**
 * Builds src/lib/strength-norms.json, the percentile tables behind strength
 * comparisons, from an OpenPowerlifting bulk CSV.
 *
 *   curl -LO https://openpowerlifting.gitlab.io/opl-csv/files/openpowerlifting-latest.zip
 *   unzip openpowerlifting-latest.zip
 *   npx tsx scripts/build-strength-norms.ts openpowerlifting-YYYY-MM-DD/openpowerlifting-YYYY-MM-DD-<hash>.csv
 *
 * The dataset date is read from the file name and written into the JSON, so
 * the norms only change when this is rerun on a newer file and committed.
 *
 * Who is counted:
 * - Raw (unequipped) results from 2015 on, male and female, with a bodyweight
 *   and an age. Disqualified results are skipped.
 * - An approximate age (23.5 means 23 or 24) is kept only when both ages fall
 *   in the same age band.
 * - Each lifter counts once per lift and group, with their best result there,
 *   so people who compete often don't outweigh those who compete once.
 */
import { createReadStream, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { createInterface } from "node:readline";
import {
  ageBand,
  groupKey,
  MIN_GROUP_SIZE,
  NORM_PERCENTILES,
  weightClass,
  type ReferenceLift,
  type Sex,
} from "../src/lib/strength-groups";

const FROM_DATE = "2015-01-01";
const OUTPUT = new URL("../src/lib/strength-norms.json", import.meta.url);

const LIFT_COLUMNS: Record<ReferenceLift, { event: string; column: string }> = {
  squat: { event: "S", column: "Best3SquatKg" },
  bench: { event: "B", column: "Best3BenchKg" },
  deadlift: { event: "D", column: "Best3DeadliftKg" },
};

/** Splits one CSV line, honouring double-quoted fields. */
function parseLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      fields.push(field);
      field = "";
    } else field += c;
  }
  fields.push(field);
  return fields;
}

/** Linear-interpolated quantile of sorted values, p in 0-100. */
function quantile(sorted: number[], p: number): number {
  const pos = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

async function main() {
  const path = process.argv[2];
  const datasetDate = path ? basename(path).match(/\d{4}-\d{2}-\d{2}/)?.[0] : undefined;
  if (!path || !datasetDate) {
    console.error("Usage: npx tsx scripts/build-strength-norms.ts <openpowerlifting-YYYY-MM-DD-*.csv>");
    process.exit(1);
  }

  // Best result per lifter, keyed by group then lifter.
  const best = new Map<string, Map<string, number>>();
  let header: Record<string, number> | null = null;
  let rows = 0;
  let kept = 0;

  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  for await (const line of lines) {
    const fields = parseLine(line);
    if (!header) {
      header = Object.fromEntries(fields.map((name, i) => [name, i]));
      continue;
    }
    rows++;
    const get = (name: string) => fields[header![name]];

    if (get("Equipment") !== "Raw") continue;
    if (get("Date") < FROM_DATE) continue;
    if (get("Place") === "DQ" || get("Place") === "DD") continue;
    const sex: Sex | null = get("Sex") === "M" ? "MALE" : get("Sex") === "F" ? "FEMALE" : null;
    if (!sex) continue;
    const bodyweight = Number(get("BodyweightKg"));
    if (!(bodyweight > 0)) continue;
    const age = get("Age") === "" ? NaN : Number(get("Age"));
    if (!Number.isFinite(age)) continue;
    const band = ageBand(Math.floor(age));
    if (!band || ageBand(Math.ceil(age))?.from !== band.from) continue;
    const cls = weightClass(sex, bodyweight);

    for (const [lift, { event, column }] of Object.entries(LIFT_COLUMNS) as [ReferenceLift, (typeof LIFT_COLUMNS)[ReferenceLift]][]) {
      if (!get("Event").includes(event)) continue;
      const kg = Number(get(column));
      if (!(kg > 0)) continue;
      const key = groupKey(lift, sex, band, cls);
      let lifters = best.get(key);
      if (!lifters) best.set(key, (lifters = new Map()));
      const lifter = get("Name");
      if (kg > (lifters.get(lifter) ?? 0)) lifters.set(lifter, kg);
      kept++;
    }
  }

  const groups: Record<string, { n: number; kg: number[] }> = {};
  for (const key of [...best.keys()].sort()) {
    const values = [...best.get(key)!.values()].sort((a, b) => a - b);
    if (values.length < MIN_GROUP_SIZE) continue;
    groups[key] = {
      n: values.length,
      kg: NORM_PERCENTILES.map((p) => Math.round(quantile(values, p) * 2) / 2),
    };
  }

  const norms = {
    source: "OpenPowerlifting",
    datasetDate,
    population: `Raw competition results since ${FROM_DATE.slice(0, 4)}, each lifter counted once per group`,
    percentiles: NORM_PERCENTILES,
    groups,
  };
  writeFileSync(OUTPUT, JSON.stringify(norms) + "\n");
  console.log(
    `${rows} rows, ${kept} lift results kept, ${Object.keys(groups).length} of ${best.size} groups with ${MIN_GROUP_SIZE}+ lifters`,
  );
}

main();
