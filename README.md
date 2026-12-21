# GainChain

**Train. Earn. Evolve.**

An AI-powered gym tracking PWA built with Next.js. Log workouts, track progress, hit goals, and get real-time coaching backed by exercise-science principles.

## Features

- **Workout logging** — build a session by adding exercises, sets, reps, weight, and difficulty (warmup/normal/hard). Drag-and-drop to reorder exercises, jump between days with a calendar picker, and copy a previous day's session as a starting point.
- **Exercise library** — exercises organized by muscle group (chest, back, legs, shoulders, arms, abs, calves, forearms, traps, cardio) with instructional video thumbnails.
- **AI workout generation** — describe a workout in plain text (or paste a table of sets) and have it converted into a structured session, or let auto-plan build one from your recent training history.
- **Analytics** — a GitHub-style yearly training heatmap, monthly session summaries, muscle-group recency tracking, PR counts (heavier weight or more reps), and strength trends.
- **Strength comparison** — a lift as a percentile among raw competitive lifters of your sex, age and bodyweight: exact for squat, bench and deadlift, estimated for about 80 other weighted exercises.
- **Goals** — set targets on exercises (weight/reps) or body measurements, with progress tracking and deadlines.
- **Body measurements** — log custom measurement categories (weight, body fat, limb sizes, etc.) with trend charts.
- **Auth** — email/password and Google OAuth sign-in, with email-based password reset.
- **Onboarding** — new users pick their weekly workout goal.
- **PWA** — installable on mobile. Requires a connection: there is no offline mode yet, and changes made without one are not saved.

## Product priorities

When deciding what to build, keep, or cut, rank by these, in order:

1. **Consistency of going to the gym.** Showing up is the habit everything else depends on. The weekly goal, the streak, the "time to go" nudges and the one-tap path to start logging all serve this.
2. **Progressive overload.** Doing more reps or lifting more weight over time. Logging, previous sets, PRs and lift trends exist to make the next step up obvious.
3. **Achieving the goals you set.** Exercise and body-measurement goals give the first two a direction and a finish line.

**Less information, more focus.** Every number, chart or option on screen competes with these three. Show only what helps the user show up, progress, or reach a goal; if a screen element serves none of them, remove it or move it out of the way. A feature that adds information without improving one of the priorities is a cost, not a benefit.

## Screens and how they connect

```
/ (landing) ──► /sign-up or /sign-in     signed in: / ──► /workout (home)
/sign-up ──► /onboarding ──► /workout
/sign-in ──► /workout          /forgot-password ──► email ──► /reset-password ──► /sign-in

Bottom nav:  Workout · Analytics · Body · Goals · Profile
```

A proxy (`src/proxy.ts`) shows signed-out visitors the landing page at `/`, sends them to `/sign-in` for any app page (keeping a `callbackUrl`), and sends signed-in visitors from `/` and the auth pages to `/workout`. `/streak` redirects to `/analytics`.

### Landing (`/`)

The public page: what the app does and why each part matters, in the order of the product priorities above, with sign-up links. Its screenshots are in `src/assets/landing` and show a made-up account, never real user data. Two parts can be tried: a set (`playable-set.tsx`) and a week (`playable-week.tsx`). They copy how the set sheet and the habit card behave, so change them together.

### Terms and Privacy (`/terms`, `/privacy`)

Open to everyone, signed in or not. Linked from the landing page footer, sign-up and Profile. The privacy page lists what is stored and which services receive it, so update it (and its date) when adding a field about the user or a third-party service.

### Auth and onboarding

| Screen | What it does |
| --- | --- |
| `/sign-up`, `/sign-in` | Email/password or Google. Sign-up needs the "18 or older and agree to the terms" box ticked, and lands on onboarding; sign-in lands on Workout. Someone new who uses Google on sign-in is sent to sign-up to tick it. |
| `/forgot-password`, `/reset-password` | Emails a one-hour reset link. Resetting invalidates sessions signed in before it. |
| `/onboarding` | Picks the weekly goal (days a week to train, 3 preselected). It can be changed any time on Profile. |

### Workout (`/workout`, the home screen)

The day-by-day logger. Everything else feeds into or reads from what is logged here.

- **Header:** previous/next day arrows, a calendar sheet to jump to any day, an AI feedback button (a short coach review of your week, lifts and goals), and the rest-timer duration picker.
- **Empty day:** the *Today panel* shows the weekly-goal habit card, a one-tap "add your most overdue past workout" suggestion (the past session whose muscle groups have gone untrained longest), and the goal you're closest to. You can also mark the day as *attended* (a gym day without logged sets), which still counts toward the streak.
- **Adding exercises:** the **+** button offers *From list* (exercise picker by muscle group, with video previews), *From a day* (copy exercises from a previous session), *Plan today's workout* (auto-plan from history) and *Enter an AI prompt* (free text or a pasted table of sets becomes a structured session).
- **Exercise cards:** drag to reorder, tap a set to open the set sheet (weight in 1 lb steps or typed on the number pad, reps or seconds, difficulty warmup/normal/hard, defaults to the last values, plus a one-tap "Beat it" that fills in last time's weight with one more rep; barbell lifts also show which plates go on each side), complete all planned sets at once, add notes, watch the exercise video, or open the exercise's stats chart. Deletes can be undone from a toast. Logging a set starts the rest timer.
- **Week line:** on any day that has exercises, a one-line "2 of 4 this week · 5 weeks" keeps the weekly goal and streak in view.
- **Finish workout:** opens the summary sheet: this week's progress, the streak and the day to train again by, then volume, top sets, PRs (a heavier weight, or more reps at a weight), pacing and copyable text.

### Analytics (`/analytics`)

- **Progress** over 1M/3M/6M/1Y: totals compared with the previous period, lift trends and muscle-group recency (core groups always listed, so a skipped one stands out). Tapping a lift opens the same exercise stats sheet used on the Workout screen.
- **Strength comparison** (in the exercise stats sheet): the best estimated 1RM from sets of 15 reps or fewer in the last 90 days, as a percentile among raw competitive lifters of the same sex, five-year age band and IPF weight class. Barbell Squat, Barbell Bench Press, Deadlift and Sumo Deadlift are compared directly, with the group size shown. Other weighted exercises are converted to one of those lifts by a rule-of-thumb ratio (incline bench ≈ 0.85 × bench, dumbbell bench ≈ 0.37 × bench per dumbbell) and shown as an estimate rounded to 5. Machine and cable isolation, bodyweight, assisted and timed exercises aren't compared. It needs sex and date of birth on Profile and a weight entry on Body, and says which is missing. Groups with fewer than 200 lifters aren't compared.
- **Training heatmap:** a GitHub-style yearly view of gym days.

### Body (`/measurements`)

User-defined categories (weight, body fat, limbs, any unit, and whether going up or down is good) each with a trend chart and the change since the last entry. Tap a category to see and edit its entries; the **+** buttons open the entry and category sheets. A category with a goal shows it under the latest value (target, time left, how far to go), linking to Goals.

### Goals (`/goals`)

Two kinds: **exercise** goals (a weight or reps target on a lift) and **measurement** goals (a target for a Body category), each with an optional deadline. Progress is computed from the logged data: exercise goals from your best completed sets since the start date, measurement goals from the latest entry (direction is inferred, so 90 → 80 kg counts as a decline). Goals show as active, due soon, overdue or achieved.

### Profile (`/profile`)

Name and email, **My focus** (for the AI coach), **About you** (sex and date of birth, 18+, for strength comparisons), the **weekly goal** (1 to 7 workouts a week) with this week's progress and the current streak, sign out (which also clears the local query cache), and **delete account**, which asks you to type "gain" and then permanently removes the account and everything logged in it.

### How it all fits together

- **Workout is the source of data.** Sets logged there drive PRs and progress (Analytics), exercise goals (Goals), the rest timer and the AI features.
- **Gym days → streak.** Any day with a completed set, or one marked attended, is a gym day. Gym days feed the heatmap and the weekly-goal streak. The target is set on Profile and shown as the habit card on an empty Workout day; a change takes effect from the next Sunday (`WeeklyGoalChange`), so the current week isn't rewritten.
- **Body → Goals.** Measurement goals read the entries logged on Body, and Body shows each goal on its category.
- **Goals → Workout.** The goal you're closest to appears on the empty Today panel and under its exercise card in the logger.
- **AI** (Gemini, optional): feedback (consistency, overload and goals, in that order, from your weekly goal, streak, PRs and goals), prompt-to-workout and auto-plan, all built from your history. Without `GEMINI_API_KEY` these features are unavailable and the rest of the app works.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router) + React 19 + TypeScript
- [Prisma 7](https://www.prisma.io) + PostgreSQL
- [Auth.js v5](https://authjs.dev) (credentials + Google OAuth)
- [TanStack Query](https://tanstack.com/query) for data fetching/caching
- [Tailwind CSS v4](https://tailwindcss.com)
- [dnd-kit](https://dndkit.com) for drag-and-drop reordering
- [Recharts](https://recharts.org) for charts
- [Google Gemini API](https://ai.google.dev) for AI feedback and workout generation

## Getting started

### 1. Database

Start a local Postgres instance:

```bash
docker compose up -d
```

### 2. Environment variables

```bash
cp example.env .env
```

Fill in `AUTH_SECRET` (generate with `openssl rand -base64 32`), and optionally `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` for Google sign-in, `MAILEROO_API_KEY` for password reset emails, and `GEMINI_API_KEY` for AI features. See `example.env` for the full list.

### 3. Install dependencies and set up the database

```bash
npm install
npm run db:migrate
npm run db:seed
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Run migrations, generate the Prisma client, and build for production |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint and TypeScript checks |
| `npm run db:migrate` | Run Prisma migrations in dev |
| `npm run db:deploy` | Deploy Prisma migrations (production) |
| `npm run db:seed` | Seed the exercise library and a test user |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client |

## Adding exercises

1. Add an entry to the exercise list in `prisma/seed.ts`, e.g. `{ name: "Lat Pull Down", muscleGroup: "BACK", ...yt("<youtube-id>") }`. `muscleGroup` must be a value of the `MuscleGroup` enum in `prisma/schema.prisma`; add `isTimeBased: true` for timed exercises.
2. Run `npm run db:seed` to sync the list into the database: new exercises are created, existing ones are updated, and exercises no longer in the list are deleted unless logs reference them. Names are unique per muscle group.
3. To log past workouts in bulk, see the `prisma/import-*.ts` scripts for examples. Run them with `npx tsx --env-file=.env <script>`.
4. Imported sets must be `completed: true` **and** `difficulty: "NORMAL"` (or another difficulty). See below.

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
