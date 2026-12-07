# GainChain

**Train. Earn. Evolve.**

An AI-powered gym tracking PWA built with Next.js. Log workouts, track progress, hit goals, and get real-time coaching backed by exercise-science principles.

## Features

- **Workout logging** — build a session by adding exercises, sets, reps, weight, and difficulty (warmup/easy/normal/hard). Drag-and-drop to reorder exercises, jump between days with a calendar picker, and copy a previous day's session as a starting point.
- **Exercise library** — exercises organized by muscle group (chest, back, legs, shoulders, arms, abs, calves, forearms, traps, cardio) with instructional video thumbnails.
- **AI Coach** (Gemini) — short, science-backed coaching tips generated after each set, referencing progressive overload, recovery, and hypertrophy principles.
- **AI workout generation** — describe a workout in plain text (or paste a table of sets) and have it converted into a structured session, or let auto-plan build one from your recent training history.
- **Analytics** — a GitHub-style yearly training heatmap, monthly session summaries, muscle-group recency tracking, recent PRs, and training momentum.
- **Goals** — set targets on exercises (weight/reps) or body measurements, with progress tracking and deadlines.
- **Body measurements** — log custom measurement categories (weight, body fat, limb sizes, etc.) with trend charts.
- **Auth** — email/password and Google OAuth sign-in, with email-based password reset.
- **Onboarding** — guided setup flow for new users.
- **PWA** — installable on mobile. Requires a connection: there is no offline mode yet, and changes made without one are not saved.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router) + React 19 + TypeScript
- [Prisma 7](https://www.prisma.io) + PostgreSQL
- [Auth.js v5](https://authjs.dev) (credentials + Google OAuth)
- [TanStack Query](https://tanstack.com/query) for data fetching/caching
- [Tailwind CSS v4](https://tailwindcss.com)
- [dnd-kit](https://dndkit.com) for drag-and-drop reordering
- [Recharts](https://recharts.org) for charts
- [Google Gemini API](https://ai.google.dev) for AI coaching and workout generation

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

## Set completion rule

A set is **completed** only if it has a difficulty (`WARMUP`, `EASY`, `NORMAL` or `HARD`); a set with no difficulty is **planned**. The sets API enforces this (`completed = !!difficulty`), and the set sheet saves a set with no difficulty pill selected as planned. Volume, PRs, pacing, the rest timer and the AI planner all read `completed`.

Because of this, anything that writes sets directly (import scripts, migrations, one-off SQL) must set a difficulty on completed sets, usually `NORMAL`. A completed set with no difficulty looks unrated in the sheet, and editing it silently turns it back into a planned set. Migration `20261206020000_backfill_normal_difficulty` set `NORMAL` on all existing completed sets that lacked one.
