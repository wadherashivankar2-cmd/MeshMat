import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions — MeshMat",
  description: "Plain-English terms for using MeshMat.",
};

// TODO: replace with your real email
const CONTACT_EMAIL = "contact@meshmat.app";

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-6 px-2 sm:px-4 space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] px-4 rounded-control border border-border bg-surface hover:bg-surface-hover text-sm font-semibold text-foreground transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Back
        </Link>
      </div>

      <article className="rounded-card border border-border bg-surface p-5 sm:p-8 space-y-6 text-foreground">
        <header className="space-y-2 border-b border-border pb-4">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Terms &amp; Conditions
          </h1>
          <p className="text-sm text-muted">
            Last updated: December 2026
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">1. Free Grassroots Use</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            MeshMat is provided free of charge for grassroots football coaches, players, and fans to
            plan formations, review tactical ideas, and run match simulations.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">2. User-Generated Team Content</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            You are responsible for the team names, player names, notes, and any images you enter
            into MeshMat. Please do not submit abusive, unlawful, or third-party copyrighted material
            you do not have permission to use.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">3. Simulation Estimates Only</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Simulated pass odds, shot probabilities, tactical suggestions, and player ratings are
            mathematical estimates for coaching discussion and fun. They do not guarantee real-world
            match results or player performance.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">4. Availability</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            MeshMat is offered as-is with no uptime guarantee or service-level agreement (SLA).
            Features and cloud sync availability may change or be updated over time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">5. Open Data &amp; Attribution</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Baseline probability curves and engine calibration reference{" "}
            <a
              href="https://github.com/statsbomb/open-data"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-2 hover:text-primary"
            >
              Hudl StatsBomb Open Data
            </a>{" "}
            (used with attribution). MeshMat is an independent grassroots tool and is not affiliated
            with or endorsed by FIFA, UEFA, or any professional league or club.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">6. Contact</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            For questions about these terms, email{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-foreground underline underline-offset-2 hover:text-primary"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>

        <nav
          aria-label="Legal pages"
          className="pt-4 border-t border-border flex flex-wrap items-center gap-4 text-sm"
        >
          <Link
            href="/privacy"
            className="min-h-[44px] inline-flex items-center px-2 text-muted hover:text-foreground underline underline-offset-2 touch-manipulation"
          >
            Privacy Policy
          </Link>
          <Link
            href="/cookies"
            className="min-h-[44px] inline-flex items-center px-2 text-muted hover:text-foreground underline underline-offset-2 touch-manipulation"
          >
            Cookies &amp; Storage
          </Link>
        </nav>
      </article>
    </div>
  );
}
