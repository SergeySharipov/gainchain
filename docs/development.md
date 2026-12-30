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
| `npm run db:seed` | Seed the exercise library, and a test user if the database is on localhost |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client |

## Error reports

Errors go to [Sentry](https://sentry.io) when `NEXT_PUBLIC_SENTRY_DSN` is set, which should only be on Vercel. It is read at build time, so changing it needs a redeploy.

- Uncaught errors are reported on their own. One that the server catches and answers itself has to be passed to `reportError` (`src/lib/report-error.ts`).
- The app holds health data, so `src/lib/sentry-options.ts` turns off everything Sentry would collect about a user or request and cleans error text. Don't put user data in an error's message.
- Set `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` in the build to upload source maps; without them, browser errors point at minified code.

## Adding exercises

1. Add an entry to the exercise list in `prisma/seed.ts`, e.g. `{ name: "Lat Pull Down", muscleGroup: "BACK", ...yt("<youtube-id>") }`. `muscleGroup` must be a value of the `MuscleGroup` enum in `prisma/schema.prisma`; add `isTimeBased: true` for timed exercises.
2. For a chest, back, shoulders or legs exercise, add the parts it emphasizes to `EXERCISE_PARTS` in `src/lib/muscle-parts.ts`, by its exact name (parts of another group are fine, an empty list if none fit). A test fails if one is missing. Labels are read from code, so changing one also changes past workouts.
3. Run `npm run db:seed` to sync the list into the database: new exercises are created, existing ones are updated, and exercises no longer in the list are deleted unless logs reference them. Names are unique per muscle group.
4. Sets added by a script must be `completed: true` **and** `difficulty: "NORMAL"` (or another difficulty). See below.

## Plate guide

The set sheet shows which plates to load on exercises that use them: any with "Barbell" or "Smith Machine" in the name, plus the exact names listed in `src/lib/plates.ts` (deadlifts, leg press, T-bar row and so on). Add a new plate-loaded lift there if its name doesn't say so. If the user has saved a starting weight for the exercise, that's taken off first. Otherwise a barbell counts as 45 lb, and the weight on anything else as plates only, since machines vary.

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
