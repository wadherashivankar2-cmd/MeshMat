import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — MeshMat",
  description: "How MeshMat stores and handles your team and squad data.",
};

// TODO: replace with your real email
const CONTACT_EMAIL = "contact@meshmat.app";

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="text-sm text-muted">
            Last updated: December 2026
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">1. What MeshMat Is</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            MeshMat is a free grassroots football tactical board and match simulator. We keep data
            collection minimal so coaches and players can organize squads without email or password
            accounts.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">2. Data We Store</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            When you create or join a team, MeshMat stores only the squad details you enter:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted leading-relaxed">
            <li>Team name, match format, formation, and generated invite code.</li>
            <li>Player names or nicknames, shirt numbers, positions, tactical ratings/traits, optional uploaded avatar photos, and matchday availability.</li>
            <li>Tactical notes, struggle reports, and training session entries you create.</li>
          </ul>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            This information is saved locally in your browser (<code className="font-mono text-foreground">localStorage</code>) and synced to our Turso cloud database through our FastAPI backend so teammates with your invite code can collaborate.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">3. What We Do Not Collect</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted leading-relaxed">
            <li>No email addresses, passwords, or phone numbers are required.</li>
            <li>No payment cards, billing information, or government identification numbers.</li>
            <li>No third-party advertising profiles, and we never sell or rent your data.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">4. Your Controls &amp; Deleting Data</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            You control your squad data directly inside the app:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted leading-relaxed">
            <li>
              <strong className="text-foreground">Leave Team:</strong> Opens in Settings and clears your active team session on this device.
            </li>
            <li>
              <strong className="text-foreground">Delete Player:</strong> Removes an individual player from your squad via their player card in Squad.
            </li>
            <li>
              <strong className="text-foreground">Delete Team:</strong> Hold-to-confirm (2.5s) in Settings Danger Zone removes the team record.
            </li>
            <li>
              <strong className="text-foreground">Reset App Data:</strong> Hold-to-confirm (2.5s) in Settings Danger Zone wipes all local MeshMat browser storage.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">5. Grassroots Privacy Tip</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Invite codes grant access to anyone who has them. For youth or grassroots squads, we
            recommend using first names or nicknames and avoiding sensitive personal details.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">6. Contact</h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Questions or deletion requests can be sent to{" "}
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
            href="/terms"
            className="min-h-[44px] inline-flex items-center px-2 text-muted hover:text-foreground underline underline-offset-2 touch-manipulation"
          >
            Terms &amp; Conditions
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
