import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Cookie & Local Storage Policy — MeshMat",
  description: "How MeshMat uses essential browser storage without third-party ad trackers.",
};

export default function CookiesPage() {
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
            Cookie &amp; Local Storage Policy
          </h1>
          <p className="text-sm text-muted">
            Last updated: December 2026
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">1. Essential Browser Storage Only</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            MeshMat uses essential browser storage (<code className="font-mono text-foreground">localStorage</code> and session storage) so the app works reliably on your device. This storage is used strictly to remember:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted leading-relaxed">
            <li>Your active team session token and saved local teams.</li>
            <li>Your squad layout, formation, match format, and simulation preferences.</li>
            <li>Your selected visual theme (<code className="font-mono text-foreground">dark</code>, <code className="font-mono text-foreground">light</code>, or <code className="font-mono text-foreground">vibrant</code>), language, region, and sidebar state.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">2. No Advertising or Analytics Trackers</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            MeshMat does not run third-party advertising cookies, cross-site trackers, or behavioral
            analytics scripts. Because only strictly necessary storage is used, no intrusive tracking
            banner is needed.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">3. Managing or Clearing Storage</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            You can wipe all MeshMat browser data at any time using <strong className="text-foreground">Reset App Data</strong> inside Settings (hold for 2.5 seconds to confirm), or by clearing site data in your browser preferences.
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
            href="/terms"
            className="min-h-[44px] inline-flex items-center px-2 text-muted hover:text-foreground underline underline-offset-2 touch-manipulation"
          >
            Terms &amp; Conditions
          </Link>
        </nav>
      </article>
    </div>
  );
}
