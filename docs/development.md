# Development notes

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Run migrations, generate the Prisma client, and build for production |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint and TypeScript checks |
| `npm test` | Run the tests |
| `npm run db:migrate` | Run Prisma migrations in dev |
| `npm run db:deploy` | Deploy Prisma migrations (production) |
| `npm run db:seed` | Seed the exercise library and a test user |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client |

## Adding exercises

1. Add an entry to the exercise list in `prisma/seed.ts`, e.g. `{ name: "Lat Pull Down", muscleGroup: "BACK", ...yt("<youtube-id>") }`. `muscleGroup` must be a value of the `MuscleGroup` enum in `prisma/schema.prisma`; add `isTimeBased: true` for timed exercises.
2. Run `npm run db:seed` to sync the list into the database: new exercises are created, existing ones are updated, and exercises no longer in the list are deleted unless logs reference them. Names are unique per muscle group.
3. Sets added by a script must be `completed: true` **and** `difficulty: "NORMAL"` (or another difficulty). See below.

## Plate guide

The set sheet shows the plates for each end of the bar on barbell lifts: any exercise with "Barbell" in its name, plus the exact names listed in `src/lib/plates.ts`. Add a new straight-bar lift there if its name doesn't say "Barbell". It assumes a 45 lb bar unless the user has saved a starting weight for the exercise.

## Strength norms

`src/lib/strength-norms.json` holds the percentile tables behind strength comparisons, built from the public-domain [OpenPowerlifting](https://www.openpowerlifting.org) data: raw results since 2015, each lifter counted once per group. It is committed and pinned to the dataset date inside it, so the benchmarks only change when it is rebuilt:

```bash
curl -LO https://openpowerlifting.gitlab.io/opl-csv/files/openpowerlifting-latest.zip
unzip openpowerlifting-latest.zip
npx tsx scripts/build-strength-norms.ts openpowerlifting-YYYY-MM-DD/openpowerlifting-YYYY-MM-DD-<hash>.csv
```

Age bands, weight classes and the ratio from each exercise to its competition lift are in `src/lib/strength-groups.ts`. The ratios are rough rules of thumb, not measured; to compare a new exercise, add it there by its exact name.

## Set completion rule

A set is **completed** only if it has a difficulty (`WARMUP`, `NORMAL` or `HARD`); a set with no difficulty is **planned**. The sets API enforces this (`completed = !!difficulty`), and the set sheet saves a set with no difficulty pill selected as planned. Volume, PRs, pacing, the rest timer and the AI planner all read `completed`.

Because of this, anything that writes sets directly (import scripts, migrations, one-off SQL) must set a difficulty on completed sets, usually `NORMAL`. A completed set with no difficulty looks unrated in the sheet, and editing it silently turns it back into a planned set. Migration `20261206020000_backfill_normal_difficulty` set `NORMAL` on all existing completed sets that lacked one.
