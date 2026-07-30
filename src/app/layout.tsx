import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wuhan Fantasy Football Club — League History",
  description: "All-time standings, records, and history for the Wuhan Fantasy Football Club Sleeper league.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto max-w-5xl px-4 py-8">
          <header className="mb-8 flex items-center justify-between border-b border-line pb-4">
            <div>
              <Link href="/" className="text-lg font-semibold text-ink no-underline">
                Wuhan Fantasy Football Club
              </Link>
              <p className="text-sm text-sub">League history, since 2020</p>
            </div>
            <nav className="flex gap-4 text-sm">
              <Link href="/">Overview</Link>
              <Link href="/players">Player Stats</Link>
              <Link href="/records">Records</Link>
            </nav>
          </header>
          <main>{children}</main>
          <footer className="mt-16 border-t border-line pt-4 text-xs text-sub">
            Data from the Sleeper API. Refreshed on a schedule — see the source repo for details.
          </footer>
        </div>
      </body>
    </html>
  );
}
