# Product guide

## Features

- **Workout logging** — build a session by adding exercises, sets, reps, weight, and difficulty (warmup/normal/hard). Drag-and-drop to reorder exercises, jump between days with a calendar picker, and copy a previous day's session as a starting point.
- **Exercise library** — exercises organized by muscle group (chest, back, legs, shoulders, arms, abs, calves, forearms, traps, cardio) with instructional video thumbnails.
- **AI workout generation** — describe a workout in plain text (or paste a table of sets) and have it converted into a structured session, or let auto-plan build one from your recent training history and your focus.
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
/sign-in ──► /workout (or the page asked for)          /forgot-password ──► email ──► /reset-password ──► /sign-in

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
| `/sign-up`, `/sign-in` | Email/password or Google. Sign-up needs the "18 or older and agree to the terms" box ticked, and lands on onboarding; sign-in lands on the page the visitor asked for, or else Workout. Someone new who uses Google on sign-in is sent to sign-up to tick it. |
| `/forgot-password`, `/reset-password` | Emails a one-hour reset link. Resetting invalidates sessions signed in before it. |
| `/onboarding` | Picks the weekly goal (days a week to train, 3 preselected). It can be changed any time on Profile. |

### Workout (`/workout`, the home screen)

The day-by-day logger. Everything else feeds into or reads from what is logged here.

- **Header:** previous/next day arrows, a calendar sheet to jump to any day, an AI coach button (a detailed review of your week, lifts, training volume and goals with a plan for the next sessions, or a question about this workout), and the rest-timer duration picker.
- **Empty day:** the *Today panel* shows the weekly-goal habit card, a one-tap "add your most overdue past workout" suggestion (the past session that trains your longest-untrained muscle group), and the goal you're closest to. You can also mark the day (today or a past one) as *attended* (a gym day without logged sets), which still counts toward the streak.
- **Adding exercises:** the **+** button offers *From list* (exercise picker by muscle group and part, with video previews), *From a day* (copy exercises from a previous session), *Plan today's workout* (auto-plan from history) and *Enter an AI prompt* (free text or a pasted table of sets becomes a structured session).
- **Ask about this workout:** in the AI coach button's menu, once today or a planned day has exercises. Ask the AI coach in your own words or tap a ready-made question (what's missing, whether to add an exercise). It sees what is done, what is still planned, your recent sessions and your focus, answers in a few sentences, and can suggest up to two exercises to add with one tap.
- **Exercise cards:** drag to reorder, tap a set to open the set sheet (weight in 1 lb steps or typed on the number pad, reps or seconds, difficulty warmup/normal/hard, defaults to the last values, plus a one-tap "Beat it" that fills in last time's weight with one more rep; barbell and plate-loaded lifts also show which plates to load), complete all planned sets at once, add a note that shows every day you do the exercise (machine name, seat setting, tips), watch the exercise video, or open the exercise's stats chart. Deletes can be undone from a toast. Logging a set starts the rest timer.
- **Week line:** on any day that has exercises, a one-line "2 of 4 this week · 5 weeks" keeps the weekly goal and streak in view.
- **Finish workout:** opens the summary sheet: this week's progress, the streak and the day to train again by, then volume, top sets, PRs (a heavier weight, or more reps at a weight), pacing and copyable text.

### Analytics (`/analytics`)

- **Progress** over 1M/3M/6M/1Y: totals compared with the previous period, lift trends and muscle-group recency (core groups always listed, so a skipped one stands out). Chest, back, shoulders and legs open to show the same for each part. Deadlifts, good mornings and hyperextensions are back exercises but count for hamstrings and glutes too, and rack pulls for glutes. Chest parts are never red: every chest exercise works most of the chest, and the angle only shifts the emphasis. That is also why the Workout screen doesn't show parts missing from a day. Tapping a lift opens the same exercise stats sheet used on the Workout screen.
- **All-time bests** (in the exercise stats sheet): best estimated 1RM with the set it comes from, workout volume, weight and reps, whatever period the chart shows.
- **Strength comparison** (in the exercise stats sheet): the best estimated 1RM from sets of 15 reps or fewer in the last 90 days, as a percentile among raw competitive lifters of the same sex, five-year age band and IPF weight class. Barbell Squat, Barbell Bench Press, Deadlift and Sumo Deadlift are compared directly, with the group size shown. Other weighted exercises are converted to one of those lifts by a rule-of-thumb ratio (incline bench ≈ 0.85 × bench, dumbbell bench ≈ 0.37 × bench per dumbbell) and shown as an estimate rounded to 5. Machine and cable isolation, bodyweight, assisted and timed exercises aren't compared. It needs sex and date of birth on Profile and a weight entry on Body, and says which is missing. Groups with fewer than 200 lifters aren't compared.
- **Training heatmap:** a GitHub-style yearly view of gym days.

### Body (`/measurements`)

On the first visit, a new user ticks what to track from a ready-made list and picks lb or kg and cm or in. Weight is always on and can't be removed, since strength comparisons read it. Any other category can be removed from its edit sheet, along with its entries and goals, and **New category** suggests the ready-made ones not in use.

User-defined categories (weight, body fat, limbs, any unit, and whether going up or down is good) each with a trend chart and the change since the last entry. Tap a category to see and edit its entries; the **+** buttons open the entry and category sheets. A category with a goal shows it under the latest value (target, time left, how far to go), linking to Goals.

### Goals (`/goals`)

Two kinds: **exercise** goals (a weight or reps target on a lift) and **measurement** goals (a target for a Body category), each with an optional deadline. Progress is computed from the logged data: exercise goals from your best completed sets since the start date, measurement goals from the latest entry (direction is inferred, so 90 → 80 kg counts as a decline). Goals show as active, due soon, overdue or achieved.

### Profile (`/profile`)

Name and email, **My focus** (common aims to tap in order of importance, and an optional note; it shapes AI feedback, workout advice and auto-plan), **About you** (sex and date of birth, 18+, for strength comparisons), the **weekly goal** (1 to 7 workouts a week) with this week's progress and the current streak, **export data** (CSV files of every completed set and every body measurement), sign out (which also clears the local query cache), and **delete account**, which asks you to type "gain" and then permanently removes the account and everything logged in it.

### How it all fits together

- **Workout is the source of data.** Sets logged there drive PRs and progress (Analytics), exercise goals (Goals), the rest timer and the AI features.
- **Gym days → streak.** Any day with a completed set, or one marked attended, is a gym day. Gym days feed the heatmap and the weekly-goal streak. The target is set on Profile and shown as the habit card on an empty Workout day; a change takes effect from the next Sunday (`WeeklyGoalChange`), so the current week isn't rewritten.
- **Body → Goals.** Measurement goals read the entries logged on Body, and Body shows each goal on its category.
- **Goals → Workout.** The goal you're closest to appears on the empty Today panel and under its exercise card in the logger.
- **AI** (optional; DeepSeek through OpenRouter, with Mistral as the backup; 20 requests a day per user and 200 across all users): feedback (consistency, overload, volume per muscle group and goals, in that order, from your weekly goal, streak, recent sets, PRs and goals), advice on the current workout, prompt-to-workout and auto-plan, all built from your history. Without `OPENROUTER_API_KEY` these features are unavailable and the rest of the app works.
