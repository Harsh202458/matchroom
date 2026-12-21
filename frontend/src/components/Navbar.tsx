'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Volume2, VolumeX, Sparkles, Plus, Menu, X } from 'lucide-react';
import { sounds } from '../utils/sound';

const LINKS = [
  { href: '/', label: 'Home', match: (p: string) => p === '/' },
  { href: '/field/', label: 'Field', match: (p: string) => p.startsWith('/field') || p.startsWith('/profile') },
  { href: '/rankings/', label: 'Matches', match: (p: string) => p.startsWith('/rankings') },
  { href: '/history/', label: 'History', match: (p: string) => p.startsWith('/history') },
];

export default function Navbar({ onStartDemoTour }: { onStartDemoTour: () => void }) {
  const pathname = usePathname() || '/';
  const [soundOn, setSoundOn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the menu after navigating
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    setSoundOn(sounds.isEnabled());
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const toggleSound = () => setSoundOn(sounds.toggle());
  const soundIcon = soundOn ? <Volume2 size={16} className="text-[var(--violet-text)]" /> : <VolumeX size={16} />;

  return (
    <>
      {/* Scrolled content fades out beneath the bar */}
      <div className="fixed top-0 left-0 right-0 h-24 bg-gradient-to-b from-[var(--bg)] via-[var(--bg)]/80 to-transparent pointer-events-none z-30" />

      <nav aria-label="Main" className="fixed top-3 sm:top-5 left-0 right-0 z-40 px-4 sm:px-6 pointer-events-none">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 pointer-events-auto">
          <div className="glass-pill px-4 rounded-full flex items-center gap-4 shadow-2xl !bg-[var(--surface)] min-h-12">
            <Link href="/" onClick={() => sounds.playClick()} className="flex items-center gap-2 min-h-11">
              <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-[var(--violet)] to-[var(--magenta)] flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </span>
              <span className="font-semibold text-xs tracking-widest text-[var(--text)] font-mono">MATCHROOM</span>
            </Link>

            <div className="hidden lg:flex items-center gap-1 font-mono text-xs">
              {LINKS.map(l => {
                const active = l.match(pathname);
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => sounds.playClick()}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3.5 min-h-11 inline-flex items-center rounded-full transition-colors ${
                      active ? 'text-white bg-white/10 font-bold' : 'text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              className="hidden sm:inline-flex icon-btn glass-pill !bg-[var(--surface)]"
              title={soundOn ? 'Sound on' : 'Sound off'}
              aria-label="Sound"
              aria-pressed={soundOn}
            >
              {soundIcon}
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                onStartDemoTour();
              }}
              className="hidden lg:inline-flex btn btn-ghost !bg-[var(--surface)] !text-[var(--magenta)] whitespace-nowrap"
            >
              <Sparkles size={13} aria-hidden="true" />
              Demo tour
            </button>

            <Link href="/create/" onClick={() => sounds.playClick()} className="btn btn-primary whitespace-nowrap shadow-lg">
              <Plus size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Create agent</span>
              <span className="sm:hidden" aria-label="Create agent">Agent</span>
            </Link>

            <button
              onClick={() => setMenuOpen(o => !o)}
              className="lg:hidden icon-btn glass-pill !bg-[var(--surface)] !text-white"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
            >
              {menuOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            id="mobile-nav"
            className="lg:hidden max-w-6xl mx-auto mt-2 pointer-events-auto card-panel p-2 flex flex-col font-mono text-sm shadow-2xl animate-fade-in"
          >
            {LINKS.map(l => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                aria-current={l.match(pathname) ? 'page' : undefined}
                className={`px-4 min-h-12 flex items-center rounded-lg hover:bg-white/5 text-white ${l.match(pathname) ? 'bg-white/10 font-bold' : ''}`}
              >
                {l.label}
              </Link>
            ))}
            <button
              onClick={() => {
                setMenuOpen(false);
                sounds.playClick();
                onStartDemoTour();
              }}
              className="px-4 min-h-12 rounded-lg hover:bg-white/5 text-[var(--magenta)] flex items-center gap-2 cursor-pointer"
            >
              <Sparkles size={14} aria-hidden="true" />
              Demo tour
            </button>
            <button
              onClick={toggleSound}
              aria-pressed={soundOn}
              className="sm:hidden px-4 min-h-12 rounded-lg hover:bg-white/5 text-[var(--text-secondary)] flex items-center gap-2 cursor-pointer"
            >
              {soundIcon}
              Sound {soundOn ? 'on' : 'off'}
            </button>
          </div>
        )}
      </nav>
    </>
  );
}
