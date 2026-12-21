import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants";

export const metadata: Metadata = {
  title: "Terms and Conditions | GainChain",
  description: "The terms for using GainChain, including health and liability disclaimers.",
};

export default function TermsPage() {
  return (
    <>
      <h1>Terms and Conditions</h1>
      <p>Last updated: December 21, 2026</p>
      <p>
        GainChain is a gym log made and run by Serhii Sharipov in Toronto, Canada (“I”, “me”). By
        creating an account or using GainChain, you agree to these terms. If you don&apos;t agree,
        please don&apos;t use it.
      </p>

      <h2>You use GainChain at your own risk</h2>
      <p>
        Exercise can cause serious injury or death. You are responsible for deciding what you do,
        how much you lift, whether your form and equipment are safe, and when to stop.
      </p>
      <ul>
        <li>
          GainChain does not give medical advice, and it doesn&apos;t replace a doctor, a
          physiotherapist or a qualified trainer.
        </li>
        <li>
          Talk to a doctor before you start or change a training program, especially if you are
          pregnant, injured or have a health condition.
        </li>
        <li>
          Stop and get medical help if you feel pain, faint, dizzy or short of breath in a way that
          isn&apos;t normal for you.
        </li>
      </ul>

      <h2>AI, suggestions and estimates</h2>
      <p>
        AI feedback and workouts, “beat it” targets, suggested workouts, plate guides, estimated
        maximums and strength comparisons are produced automatically. They can be wrong or unsuitable
        for you. Nobody reviews them before you see them. Check them yourself before you act on them.
      </p>
      <p>
        Exercise videos are made by other people and hosted on YouTube. I don&apos;t control them and
        am not responsible for what they show.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>
          You must be at least 18 years old, or the age of majority where you live if that is higher
          (19 in some provinces).
        </li>
        <li>Keep your password private. You are responsible for what happens in your account.</li>
        <li>
          What you log stays yours. You allow me to store and process it only to run GainChain, as
          the <Link href={ROUTES.PRIVACY}>Privacy Policy</Link> describes.
        </li>
        <li>You can delete your account at any time at the bottom of the Profile page.</li>
      </ul>

      <h2>Fair use</h2>
      <p>
        Don&apos;t break the law with GainChain, try to get into other people&apos;s accounts,
        disrupt or overload the service, or use bots to access it. I may suspend or close an account
        that does.
      </p>

      <h2>No warranty</h2>
      <p>
        GainChain is provided “as is” and “as available”, without warranties or conditions of any
        kind, express or implied, including fitness for a particular purpose, accuracy and
        non-infringement. It may be interrupted, contain mistakes or lose data. Keep your own copy of
        anything you can&apos;t afford to lose. I may change or shut down GainChain at any time.
      </p>

      <h2>Limit of liability</h2>
      <p>
        To the fullest extent the law allows, I am not responsible or liable for any injury, death,
        health problem, loss of data, loss of money, property damage, or any other direct, indirect,
        incidental or consequential loss that comes from using GainChain, being unable to use it, or
        relying on anything it shows. This applies whatever the legal basis of the claim, including
        negligence, and even if I knew the loss was possible.
      </p>
      <p>
        Some places don&apos;t allow some of these limits. Nothing in these terms takes away rights
        that the law says can&apos;t be waived.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of Ontario and the federal laws of Canada that apply
        there. Disputes go to the courts of Ontario, unless the consumer law where you live gives you
        the right to use another court.
      </p>

      <h2>Changes</h2>
      <p>
        I may update these terms. The date at the top shows when they last changed. If you keep using
        GainChain after a change, you accept the new terms. If part of these terms can&apos;t be
        enforced, the rest still applies.
      </p>
    </>
  );
}
