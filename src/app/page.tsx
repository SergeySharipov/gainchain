import type { Metadata, Viewport } from "next";
import { Anybody } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { FeatureSection, PAGE_WIDTH } from "@/components/landing/feature-section";
import { SiteFooter } from "@/components/layout/site-footer";
import { PhoneShot } from "@/components/landing/phone-shot";
import { PlayableSet } from "@/components/landing/playable-set";
import { PlayableWeek } from "@/components/landing/playable-week";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import analytics from "@/assets/landing/analytics.webp";
import body from "@/assets/landing/body.webp";
import goals from "@/assets/landing/goals.webp";
import liftChart from "@/assets/landing/lift-chart.webp";
import today from "@/assets/landing/today.webp";
import workout from "@/assets/landing/workout.webp";
import year from "@/assets/landing/year.webp";
import appIcon from "../../public/web-app-manifest-512x512.png";

// Variable in weight and width, so the section headings can get heavier down the page.
const display = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anybody" });

const TITLE = "GainChain: a gym log that helps you lift more";
const DESCRIPTION =
  "Log your workouts, see what you lifted last time, keep your weekly streak and reach your strength and body goals.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: "GainChain", type: "website" },
  twitter: { card: "summary_large_image" },
};

// The app turns zoom off; a page people read should allow it.
export const viewport: Viewport = { maximumScale: 5, userScalable: true };

const GITHUB_URL = "https://github.com/SergeySharipov/gainchain";

const MORE_FEATURES = [
  {
    name: "Workouts from a sentence",
    why: "Type what you want to train, or paste a table of sets, and AI turns it into a plan you can start.",
  },
  {
    name: "AI coach",
    why: "A short review of your week, lifts and goals, so you know what to change next.",
  },
  {
    name: "Muscle balance",
    why: "See when you last trained each muscle group, so a skipped one stands out.",
  },
  {
    name: "Strength comparison",
    why: "See where a lift ranks among competitive lifters of your sex, age and weight. Most lifts other than squat, bench and deadlift are estimates.",
  },
  {
    name: "Rest timer",
    why: "It starts when you log a set, so breaks don't quietly get longer.",
  },
  {
    name: "Copy a past day",
    why: "Reuse a workout that worked instead of building it again.",
  },
];

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function CreateAccountLink({ className }: { className?: string }) {
  return (
    <Link
      href={ROUTES.SIGN_UP}
      className={cn(
        "inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 font-semibold whitespace-nowrap text-primary-foreground hover:bg-primary/85",
        focusRing,
        className,
      )}
    >
      Create account
    </Link>
  );
}

export default function LandingPage() {
  return (
    <div className={display.variable}>
      <header className={cn(PAGE_WIDTH, "flex items-center justify-between py-5")}>
        <span className="flex items-center gap-1 font-display text-xl font-extrabold">
          {/* The icon file has black padding; the negative margin lines its edge up with the text below. */}
          <Image src={appIcon} alt="" width={64} height={64} priority className="-my-2 -ml-2.5" />
          GainChain
        </span>
        <Link
          href={ROUTES.SIGN_IN}
          className={cn(
            "inline-flex h-11 items-center rounded-full bg-secondary px-5 text-sm font-semibold hover:bg-white/20",
            focusRing,
          )}
        >
          Sign in
        </Link>
      </header>

      <main>
        <section
          className={cn(
            PAGE_WIDTH,
            "grid gap-12 pt-10 pb-16 lg:grid-cols-[7fr_5fr] lg:items-center lg:gap-16 lg:pb-28",
          )}
        >
          <div className="max-w-xl space-y-7">
            <h1 className="font-display text-5xl leading-[1.02] font-bold text-balance sm:text-7xl">
              Your last workout is the one to beat
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-foreground/80">
              GainChain is a gym log for your phone. It keeps you showing up, shows what you lifted
              last time, and tracks the goals you&apos;re working toward.
            </p>
            <CreateAccountLink />
          </div>
          <PlayableSet />
        </section>

        {/* Like the headings, the backgrounds step up from one section to the next. */}
        <FeatureSection
          title="Show up"
          className="bg-[#19191b]"
          titleClassName="font-light font-stretch-75%"
          why="The best program does nothing if you skip it. Training regularly matters more than any single workout."
          how="Pick how many days a week you want to train, then keep the weekly streak going. Rest days are part of the plan, and the first week you miss in a month doesn't break the streak. When you open the app, your most overdue workout is ready to add with one tap, and every gym day fills in your year."
        >
          <div className="space-y-6">
            <PlayableWeek />
            <PhoneShot
              src={year}
              alt="The last 12 months as a calendar grid, with 139 gym days filled in."
            />
          </div>
          <PhoneShot
            src={today}
            className="sm:mt-20"
            alt="The home screen: two of three workouts done this week, a 19-week streak, and a suggested chest and triceps workout to add."
          />
        </FeatureSection>

        <FeatureSection
          title="Lift a bit more"
          className="bg-[#252528]"
          titleClassName="font-semibold font-stretch-100%"
          why="You get stronger by doing slightly more than last time. That's hard to do if you can't remember last time."
          how="Open a set and your previous weight and reps are already there. Tap “Beat it” to aim for one more rep, or add some weight. Each lift has a chart, so slow progress is still progress you can see. Not sure how a movement is done? Tap its picture to watch a YouTube video of it."
        >
          <PhoneShot
            src={workout}
            alt="A logged workout: four exercises with every set's weight and reps, green marks where the weight went up by 5 lb, and a 20-week streak."
          />
          <PhoneShot
            src={liftChart}
            className="sm:mt-20"
            alt="A year of bench press: the estimated one-rep max rises steadily from about 170 to 227.5 lb."
          />
        </FeatureSection>

        <FeatureSection
          title="Reach your goal"
          className="bg-[#323236]"
          titleClassName="font-extrabold font-stretch-100%"
          why="“Get stronger” is hard to train for. “Bench 185 lb by the end of February” gives you a number to work toward."
          how="Set a target for a lift or a body measurement, with a date if you want one. Progress fills in from the workouts and measurements you log, so you always know how far there is to go."
        >
          <PhoneShot
            src={goals}
            alt="Three goals in progress, for waist, bench press and pull-ups, each with a progress bar, the amount left and the time left."
          />
          <PhoneShot
            src={body}
            className="sm:mt-20"
            alt="Body measurements: weight and waist, each with its latest value and a chart trending down over the year."
          />
        </FeatureSection>

        <section
          className={cn(PAGE_WIDTH, "grid gap-12 py-16 lg:grid-cols-[7fr_5fr] lg:gap-16 lg:py-28")}
        >
          <div>
            <h2 className="font-display text-3xl font-bold sm:text-4xl">Also in the app</h2>
            <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {MORE_FEATURES.map(({ name, why }) => (
                <div key={name}>
                  <dt className="font-semibold">{name}</dt>
                  <dd className="mt-1 leading-relaxed text-foreground/80">{why}</dd>
                </div>
              ))}
            </dl>
          </div>
          <PhoneShot
            src={analytics}
            className="lg:justify-self-end"
            alt="Analytics for three months: 39 workouts, 34 personal records, strength trends for five lifts, and sets per muscle group."
          />
        </section>

        <section className={cn(PAGE_WIDTH, "space-y-6 pb-16 lg:pb-28")}>
          <Image src={appIcon} alt="The GainChain app icon" width={128} height={128} className="-ml-5" />
          <h2 className="max-w-2xl font-display text-4xl leading-tight font-bold text-balance sm:text-5xl">
            Log your next workout, then beat it
          </h2>
          <p className="max-w-md leading-relaxed text-foreground/80">
            GainChain runs in your browser. Add it to your phone&apos;s home screen and it opens like
            any other app.
          </p>
          <CreateAccountLink />
          <p className="text-foreground/80">
            GainChain is open source.{" "}
            <a
              href={GITHUB_URL}
              className={cn(
                "rounded-sm text-foreground underline underline-offset-4 hover:no-underline",
                focusRing,
              )}
            >
              See the code on GitHub
            </a>
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
