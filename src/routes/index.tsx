import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sofa Remote — Connect your Windows laptop" },
      { name: "description", content: "Pair your Android phone with a Windows laptop on the same Wi-Fi and control the display from the sofa." },
      { property: "og:title", content: "Sofa Remote — Connect your Windows laptop" },
      { property: "og:description", content: "A simple same-Wi-Fi setup for using your Android phone as a Windows laptop remote." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-6 py-8 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between gap-5">
          <a href="/" className="text-sm font-bold tracking-[0.18em] text-foreground">SOFA REMOTE</a>
          <span className="rounded-full border border-border px-3 py-2 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground">WINDOWS · SAME WI-FI</span>
        </header>

        <section className="mt-16 grid gap-12 lg:mt-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-20" aria-labelledby="page-title">
          <div>
            <p className="mb-5 text-xs font-semibold tracking-[0.22em] text-primary">YOUR LIVING ROOM, UNDER CONTROL</p>
            <h1 id="page-title" className="max-w-2xl text-5xl font-semibold leading-[1.02] tracking-[-0.05em] text-foreground sm:text-7xl">
              Your screen.<br />Your remote.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-muted-foreground">
              Connect your Android phone to the Windows laptop behind your display. Navigate, play or pause, and change volume from the sofa.
            </p>
            <a
              href="/downloads/Sofa-Remote-Windows.zip"
              download="Sofa-Remote-Windows.zip"
              className="mt-9 inline-flex min-h-[56px] items-center justify-center gap-3 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              Download Windows helper
              <span aria-hidden="true" className="text-lg leading-none">↓</span>
            </a>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">No account or internet pairing. Your phone and laptop stay on one private Wi-Fi network. If Windows asks, allow Private networks only.</p>
          </div>

          <aside className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-label="Setup steps">
            <div className="mb-7 flex items-center justify-between gap-4">
              <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground">THREE STEPS</p>
              <span className="h-2 w-2 rounded-full bg-primary shadow-[0_0_18px_4px_rgb(72_183_255_/_0.25)]" aria-hidden="true" />
            </div>
            <ol className="divide-y divide-border">
              <li className="grid grid-cols-[48px_1fr] gap-3 py-5 first:pt-0">
                <span className="font-mono text-sm text-primary">01</span>
                <div><h2 className="text-base font-semibold">Run the helper</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Open it on the Windows laptop connected to the screen. Keep its window open.</p></div>
              </li>
              <li className="grid grid-cols-[48px_1fr] gap-3 py-5">
                <span className="font-mono text-sm text-primary">02</span>
                <div><h2 className="text-base font-semibold">Read the pairing details</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">The helper shows a laptop address and a temporary 8-digit code.</p></div>
              </li>
              <li className="grid grid-cols-[48px_1fr] gap-3 py-5 last:pb-0">
                <span className="font-mono text-sm text-primary">03</span>
                <div><h2 className="text-base font-semibold">Connect from your phone</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Enter the address and code in Sofa Remote. Both devices must use the same Wi-Fi.</p></div>
              </li>
            </ol>
            <div className="mt-8 rounded-2xl bg-secondary px-4 py-4 text-sm leading-6 text-secondary-foreground">
              The code changes when the helper restarts. Stop the helper any time to end access.
            </div>
          </aside>
        </section>

        <footer className="mt-20 border-t border-border pt-5 text-xs text-muted-foreground">
          Sofa Remote sends only the button you press to the paired laptop on your local network.
        </footer>
      </div>
    </main>
  );
}
