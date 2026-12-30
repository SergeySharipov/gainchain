import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants";

export const metadata: Metadata = {
  title: "Privacy Policy | GainChain",
  description: "What GainChain stores about you, who receives it and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p>Last updated: December 30, 2026</p>
      <p>
        GainChain is made and run by Serhii Sharipov in Toronto, Canada (“I”, “me”), who is
        responsible for the personal information it holds. I don&apos;t sell your information, and
        GainChain shows no ads.
      </p>

      <h2>What GainChain stores</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email, your name if you give one, and a hashed version of
          your password. If you sign in with Google, your Google name, email, profile picture and
          sign-in tokens.
        </li>
        <li>
          <strong>Training:</strong> workouts, sets, gym days, notes, exercise settings and goals.
        </li>
        <li>
          <strong>About you:</strong> body measurements, sex, date of birth and training focus, if you
          enter them.
        </li>
        <li>
          <strong>AI feedback:</strong> the reviews written for you.
        </li>
        <li>
          <strong>Request counts:</strong> how often you use AI, sign up, enter a wrong password or
          reset one, to stop abuse. Your account, email or IP address is stored here only in scrambled form.
        </li>
      </ul>
      <p>
        This is used to run the app: to sign you in, show your progress, compare your strength and
        write AI feedback. Some of it is about your health and body, so only enter what you are
        comfortable storing.
      </p>

      <h2>Who else receives it</h2>
      <ul>
        <li>
          <strong>Vercel</strong> hosts the app and handles its requests, which include your IP
          address. Its analytics count page visits without using cookies.
        </li>
        <li>
          <strong>Neon</strong> hosts the database.
        </li>
        <li>
          <strong>Sentry</strong> receives a report when something in the app breaks: the error, the
          page or request it happened on, the pages and requests just before it, your browser and device
          type, language, time zone and approximate location, such as your city. Your name, email,
          workouts and measurements are not added, and it is told not to keep your IP address.
        </li>
        <li>
          <strong>OpenRouter</strong> runs AI feedback. It passes your workout history, goals,
          measurements and training focus to a company that hosts the DeepSeek AI model. Only hosts that
          say they don&apos;t store it or train on it are used. Your name and email are not added.
        </li>
        <li>
          <strong>Google Gemini</strong> runs the other AI features, and AI feedback when OpenRouter
          isn&apos;t available. When you use one, it receives what that feature needs: your workout history, and depending on the feature your goals, measurements,
          training focus or the text you type. Your name and email are not added. Google handles this
          under its own terms, which may let it use the content to improve its products, so don&apos;t
          type anything private into an AI prompt or your training focus.
        </li>
        <li>
          <strong>Google sign-in</strong> is involved if you choose it.
        </li>
        <li>
          <strong>YouTube</strong> supplies exercise pictures and videos. It receives your IP address
          when they load, and may set cookies when you open a video.
        </li>
        <li>
          <strong>Maileroo</strong> sends password reset emails, so it receives your email address.
        </li>
      </ul>
      <p>
        These companies may store or process information outside Canada, where other laws apply. I may
        also disclose information if the law requires it.
      </p>

      <h2>Cookies and storage on your device</h2>
      <p>
        GainChain uses cookies to keep you signed in, to remember which exercise you had open and,
        for a few minutes while you sign up with Google, that you accepted the terms. It also keeps a copy of recent data and your rest timer in your browser so the app opens
        quickly. Signing out clears the copy of your data. There are no advertising cookies.
      </p>

      <h2>Keeping and deleting your data</h2>
      <p>
        Your data is kept while you have an account. You can see and correct it in the app. To delete
        it, open Profile and choose “Delete account”. That removes your account and everything logged
        in it from the live database right away. Copies may stay in database backups and server logs
        for a limited time before they expire.
      </p>

      <h2>Security</h2>
      <p>
        Connections are encrypted and passwords are stored hashed. No system is perfectly secure, so I
        can&apos;t guarantee that information will never be exposed.
      </p>

      <h2>Age</h2>
      <p>GainChain is for people aged 18 and over.</p>

      <h2>Changes</h2>
      <p>
        I may update this policy. The date at the top shows when it last changed. See also the{" "}
        <Link href={ROUTES.TERMS}>Terms and Conditions</Link>.
      </p>
    </>
  );
}
