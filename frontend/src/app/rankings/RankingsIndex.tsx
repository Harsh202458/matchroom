'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useMatchroom } from '../../components/AppWrapper';
import { PersonNode } from '../../components/MatchmakingField';
import PageStatus from '../../components/PageStatus';
import { isOwnAgent } from '../../utils/data';
import { avatarUrl } from '../../utils/paths';

export default function RankingsIndex() {
  const { people, peopleError, reloadPeople } = useMatchroom();
  if (peopleError) return <PageStatus error message="The agents could not be loaded." onRetry={reloadPeople} />;
  if (!people.length) return <PageStatus message="Loading agents…" />;

  const mine = people.filter(p => isOwnAgent(p.id));
  const others = people.filter(p => !isOwnAgent(p.id));

  return (
    <div className="relative z-20 min-h-dvh max-w-5xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16">
      <h1 className="page-title">Whose matches?</h1>
      <p className="body-text mt-3">Choose an agent to see everyone it could date, best match first.</p>

      <h2 className="text-lg font-semibold mt-9 mb-3">Your agents</h2>
      {mine.length ? <List people={mine} /> : (
        <p className="text-sm text-[var(--text-secondary)]">
          None yet.{' '}
          <Link href="/create/" className="text-[var(--violet-text)] underline underline-offset-4 inline-flex min-h-11 items-center">
            Create an agent
          </Link>
        </p>
      )}

      <h2 className="text-lg font-semibold mt-9 mb-3">Everyone else</h2>
      <List people={others} />
    </div>
  );
}

function List({ people }: { people: PersonNode[] }) {
  return (
    <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {people.map(p => (
        <li key={p.id} className="min-w-0">
          <Link href={`/rankings/${p.id}/`} className="card-panel p-2.5 flex items-center gap-3 hover:!border-white/30">
            <img src={avatarUrl(p)} alt="" loading="lazy" className="w-11 h-11 rounded-full object-cover shrink-0" />
            <span className="flex-1 min-w-0 truncate text-sm font-semibold">{p.name}</span>
            <ChevronRight size={16} aria-hidden="true" className="text-[var(--text-muted)] shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
