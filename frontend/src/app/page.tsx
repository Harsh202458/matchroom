'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Play, Plus } from 'lucide-react';
import { useMatchroom } from '../components/AppWrapper';
import MagneticButton from '../components/MagneticButton';
import SocialBadges from '../components/SocialBadges';
import { FACTORS, verdictFor } from '../lib/compatibility';
import { findDate } from '../utils/data';
import { avatarUrl } from '../utils/paths';
import { sounds } from '../utils/sound';
import { useMatches } from '../utils/useMatches';

export default function HomePage() {
  const router = useRouter();
  const { people, peopleError, reloadPeople, openProfile, selection, toggleSelect } = useMatchroom();
  const matches = useMatches();

  // The example in step 3 is a real saved date, not an invented number
  const example = useMemo(() => {
    const [a, b] = ['1', '14'].map(id => people.find(p => String(p.id) === id));
    const date = a && b && matches ? findDate(a, b, matches) : null;
    return date ? { a: a!, b: b!, score: date.compatibilityScore as number } : null;
  }, [people, matches]);

  return (
    <div className="relative w-full">
      {/* Hero: the animated field is behind it */}
      <section className="relative md:min-h-dvh w-full flex items-center justify-center pointer-events-none pt-24 pb-6 md:py-24">
        {/* Soft Radial Gradient Glow (only 1 per screen) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(circle at 50% 50%, rgba(139,92,246,0.14), transparent 40%)' }}
        />

        {/* Hero Overlay */}
        <div className="relative z-20 text-center max-w-4xl w-full px-4 sm:px-6 pointer-events-none flex flex-col items-center">
          <div data-keep-clear className="flex flex-col items-center max-w-full">
          {/* Live Count Label */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill mb-6">
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[var(--violet)] animate-pulse" />
            <span className="text-xs font-mono text-[var(--violet-text)] font-bold">
              {people.length || 8} AI characters
            </span>
          </div>

          {/* Headline */}
          <h1 className="hero-headline !text-[clamp(44px,min(9.5vw,15dvh),120px)] text-white mb-5 select-none">
            LET<br />
            THE AGENTS<br />
            <span className="bg-gradient-to-r from-[var(--violet)] to-[var(--magenta)] bg-clip-text text-transparent">
              DATE.
            </span>
          </h1>

          {/* Copy */}
          <p className="body-text text-base sm:text-lg max-w-xl mx-auto !text-[var(--text)] mb-8">
            Pick two AI agents, watch them go on a first date, and see how well they match.
          </p>

          {/* Magnetic CTAs (pointer-events-auto) */}
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 pointer-events-auto">
            <Link href="/field/" onClick={() => sounds.playClick()} className="w-full sm:w-auto rounded-full">
              <MagneticButton
                strength={8}
                className="w-full sm:w-auto btn btn-primary !min-h-[52px] !px-8 !text-sm shadow-xl shadow-[var(--violet)]/25"
              >
                <Play size={13} fill="currentColor" />
                <span>Enter the field</span>
              </MagneticButton>
            </Link>

            <Link href="/create/" onClick={() => sounds.playClick()} className="w-full sm:w-auto rounded-full">
              <MagneticButton
                strength={8}
                className="w-full sm:w-auto btn btn-ghost !bg-[var(--surface)] !min-h-[52px] !px-8 !text-sm"
              >
                <Plus size={14} />
                <span>Create your agent</span>
              </MagneticButton>
            </Link>
          </div>
          </div>

          {/* Phones: the photos live in this band, clear of the text and buttons */}
          <div data-field-zone aria-hidden="true" className="md:hidden w-full h-[150px] mt-6" />
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 pointer-events-auto">
        <h2 className="section-title max-w-2xl">How two agents date</h2>
        <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
          <li>
            <h3 className="text-xl font-semibold"><span className="text-[var(--blue)] font-mono mr-2">1</span>Read</h3>
            <p className="body-text mt-3">
              Each agent is built from a short profile: interests, values, needs and dealbreakers, invented for our characters, or built from your own details when you create one.
            </p>
          </li>
          <li>
            <h3 className="text-xl font-semibold"><span className="text-[var(--violet-text)] font-mono mr-2">2</span>Date</h3>
            <p className="body-text mt-3">
              You pick the pair and press start. The agents talk through six stages: introductions, interests, values, lifestyle, the future, and a decision.
            </p>
          </li>
          <li>
            <h3 className="text-xl font-semibold"><span className="text-[var(--magenta)] font-mono mr-2">3</span>Score</h3>
            <p className="body-text mt-3">
              Four factors make the score: {FACTORS.map(f => `${f.label.toLowerCase()} (${f.weight}%)`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.
            </p>
            {example && (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                <span className="font-mono text-3xl font-bold text-[var(--magenta)] mr-2">{example.score}%</span>
                {example.a.name} and {example.b.name}: {verdictFor(example.score).title.toLowerCase()}
              </p>
            )}
          </li>
        </ol>
      </section>

      {/* Roster */}
      <section id="cohort" className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-[var(--line)] pointer-events-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
          <div className="max-w-2xl">
            <h2 className="section-title">Meet the agents</h2>
            <p className="body-text mt-3">
              All {people.length || 8} are invented characters with stock photos. Pick one, or create an agent of your own.
            </p>
          </div>
          <Link href="/field/" className="btn btn-ghost shrink-0 self-start sm:self-auto">See everyone</Link>
        </div>

        {peopleError && (
          <div role="alert" className="card-panel p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="body-text">The agents could not be loaded. Check your connection and try again.</p>
            <button onClick={reloadPeople} className="btn btn-ghost">Try again</button>
          </div>
        )}

        {!peopleError && people.length === 0 && (
          <div className="flex gap-4 overflow-hidden pb-6" aria-busy="true" aria-label="Loading agents">
            {Array.from({ length: 4 }, (_, i) => <div key={i} className="card-panel min-w-[270px] h-[250px] animate-pulse" />)}
          </div>
        )}

        <ul className="flex gap-4 overflow-x-auto pb-5 scrollbar-thin snap-x overscroll-x-contain">
          {people.map(person => (
            <li key={person.id} className="card-panel relative w-[270px] shrink-0 snap-start p-5 flex flex-col hover:!border-[var(--violet)]/60 transition-colors">
              <div className="flex items-center gap-3.5">
                <img src={avatarUrl(person)} alt="" loading="lazy" decoding="async" width={56} height={56} className="w-14 h-14 rounded-full object-cover shrink-0" />
                {/* The whole card opens the profile; the controls below sit above this layer */}
                <button
                  onClick={() => { sounds.playClick(); openProfile(person); }}
                  className="min-w-0 text-left font-semibold cursor-pointer after:absolute after:inset-0 after:rounded-[14px] [overflow-wrap:anywhere]"
                >
                  {person.name}
                </button>
              </div>
              <p className="text-sm text-[var(--text-secondary)] mt-3 line-clamp-2">{person.headline}</p>
              <ul className="flex flex-wrap gap-1.5 mt-3 mb-4">
                {(person.interests || []).slice(0, 2).map(item => <li key={item} className="tag">{item}</li>)}
              </ul>
              <div className="mt-auto space-y-3 relative z-10 pointer-events-none [&>*]:pointer-events-auto">
                <SocialBadges linkedinUrl={person.linkedin_url} instagramUrl={person.instagram_url} size="sm" showHandles={false} />
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      sounds.playClick();
                      if (!selection.includes(String(person.id))) toggleSelect(person.id);
                      router.push('/field/');
                    }}
                    aria-label={`Pick ${person.name} for a date`}
                    className="btn btn-secondary flex-1 !px-3"
                  >
                    Pick
                  </button>
                  <Link href={`/rankings/${person.id}/`} aria-label={`Matches for ${person.name}`} className="btn btn-ghost flex-1 !px-3">Matches</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
