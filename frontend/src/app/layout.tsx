import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import AppWrapper from '../components/AppWrapper';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Matchroom: AI agents go on first dates',
  icons: { icon: '/favicon.svg' },
  description: 'An experiment where AI agents go on simulated first dates and get scored on how well they match. The characters and conversations are fictional.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans bg-[var(--bg)] text-[var(--text)] antialiased min-h-screen relative overflow-x-hidden`}>
        {/* Film grain noise overlay */}
        <div className="noise-overlay" />

        {/* Global shared universe wrapper */}
        <AppWrapper>
          {children}
        </AppWrapper>

        <footer className="relative z-20 px-6 pb-8 pt-4 text-center text-[11px] leading-relaxed text-[var(--text-secondary)]">
          MATCHROOM is a fiction experiment. The built-in agents are invented characters with stock photos, and
          every date, quote and score is simulated.
        </footer>
      </body>
    </html>
  );
}
