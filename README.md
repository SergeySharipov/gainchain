# GainChain

**Train. Earn. Evolve.**

A gym log that helps you show up, lift a bit more and reach your goals.

[![CI](https://github.com/SergeySharipov/gainchain/actions/workflows/ci.yml/badge.svg)](https://github.com/SergeySharipov/gainchain/actions/workflows/ci.yml)

**[Try it live](https://gain-chain.vercel.app)**

<table>
  <tr>
    <th>Show up</th>
    <th>Lift a bit more</th>
    <th>Reach your goal</th>
    <th>See your progress</th>
  </tr>
  <tr valign="top">
    <td width="25%"><img src="src/assets/landing/today.webp" alt="The home screen: two of three workouts done this week, a 19-week streak, and a suggested chest and triceps workout to add."></td>
    <td width="25%"><img src="src/assets/landing/workout.webp" alt="A logged workout: four exercises with every set's weight and reps, green marks where the weight went up by 5 lb, and a 20-week streak."></td>
    <td width="25%"><img src="src/assets/landing/goals.webp" alt="Three goals in progress, for waist, bench press and pull-ups, each with a progress bar, the amount left and the time left."></td>
    <td width="25%"><img src="src/assets/landing/analytics.webp" alt="Analytics for three months: 39 workouts, 34 personal records, strength trends for five lifts, and sets per muscle group."></td>
  </tr>
</table>

## Features

- **Fast workout logging** with your last sets, a rest timer and a plate guide
- **AI coaching and workout plans** built from your training history
- **Strength percentiles** against competitive lifters of your sex, age and bodyweight
- **Weekly streaks, goals, body measurements and progress charts**

## Tech stack

Next.js 16, React 19, TypeScript, PostgreSQL, Prisma 7, Auth.js, TanStack Query, Tailwind CSS 4, Gemini API, OpenRouter, Vitest.

## Run it locally

You need Node.js and a PostgreSQL database. Use any one of these:

- **Docker:** run `docker compose up -d`.
- **Your own PostgreSQL** (for example from Homebrew): create the user and database that [example.env](example.env) expects. Migrations need `CREATEDB`.

  ```bash
  psql -d postgres -c "CREATE ROLE gainchain LOGIN PASSWORD 'gainchain' CREATEDB" -c "CREATE DATABASE gainchain OWNER gainchain"
  ```

- **Hosted PostgreSQL** (for example Neon): put its address in `DATABASE_URL`. If it is a pooled address, also set `DIRECT_URL` to the direct one. Use a development database, not production.

Then:

```bash
cp example.env .env   # then set AUTH_SECRET
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Google sign-in, emails and AI are optional; their keys are listed in [example.env](example.env).

Run the checks with `npm run lint` and `npm test`.

## More

- [Product guide](docs/product.md): every screen and how they connect
- [Development notes](docs/development.md): scripts, adding exercises and data rules

## License

[MIT](LICENSE)
