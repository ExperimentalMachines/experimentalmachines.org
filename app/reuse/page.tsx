import type { Metadata } from "next";

// The talk's results page moved to /experiments/reuse/. The site is a static export, so the old
// address keeps working through a meta refresh rather than a server redirect.
const TARGET = "/experiments/reuse/";

export const metadata: Metadata = {
  title: "When the KV Cache Cannot Roll Back: results (moved)",
  robots: { index: false },
  alternates: { canonical: TARGET },
};

export default function ReuseMoved() {
  return (
    <main id="main" className="mx-auto max-w-3xl px-6 py-16">
      <meta httpEquiv="refresh" content={`0; url=${TARGET}`} />
      <p className="text-lg">
        This page moved to <a href={TARGET} className="text-blue hover:text-blue-deep">experimentalmachines.org/experiments/reuse</a>.
      </p>
    </main>
  );
}
