'use client';

import './globals.css';

/** Last resort: the shared layout itself broke, so this brings its own page. */
export default function GlobalError() {
  return (
    <html lang="en" className="dark">
      <body className="bg-[var(--bg)] text-[var(--text)] font-sans">
        <div role="alert" className="min-h-dvh flex flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-2xl sm:text-3xl font-semibold">Matchroom ran into a problem</h1>
          <p className="text-[var(--text-secondary)] max-w-md">Your agents and dates are still in this browser. Loading the page again usually fixes it.</p>
          <button onClick={() => window.location.reload()} className="btn btn-primary mt-2">Load again</button>
        </div>
      </body>
    </html>
  );
}
