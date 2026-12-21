'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useMatchroom } from '@/components/AppWrapper';
import PageStatus from '@/components/PageStatus';
import ProfileDetails from '@/components/ProfileDetails';
import DeleteAgent from '@/components/DeleteAgent';
import { isOwnAgent } from '@/utils/data';
import { sounds } from '@/utils/sound';

export default function ProfileClient({ id }: { id: string }) {
  const router = useRouter();
  const { people, peopleError, reloadPeople, selection, toggleSelect } = useMatchroom();
  const [deleting, setDeleting] = useState(false);
  const person = people.find(p => String(p.id) === id);

  if (peopleError) return <PageStatus error message="This profile could not be loaded." onRetry={reloadPeople} />;
  if (deleting) return <PageStatus message="Deleting the agent…" />;
  if (people.length && !person) {
    return <PageStatus notFound message={`There's no agent #${id}. The link may be wrong, or the agent was created in another browser.`} />;
  }
  if (!person) return <PageStatus message="Loading the profile…" />;

  const own = isOwnAgent(id);

  return (
    <div className="relative z-20 min-h-dvh max-w-3xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link href="/field/" className="inline-flex items-center gap-2 min-h-11 text-sm text-[var(--text-secondary)] hover:text-white">
          <ArrowLeft size={15} /> The field
        </Link>
        {own && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/profile/${id}/edit/`} className="btn btn-ghost"><Pencil size={14} aria-hidden="true" /> Edit</Link>
            <DeleteAgent person={person} onDelete={() => { setDeleting(true); router.push('/field/'); }} />
          </div>
        )}
      </div>

      <div className="card-panel p-5 sm:p-9">
        <ProfileDetails person={person} />
        <div className="mt-8 pt-6 border-t border-[var(--line)] flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => {
              sounds.playClick();
              if (!selection.includes(id)) toggleSelect(id);
              router.push('/field/');
            }}
            className="btn btn-primary flex-1"
          >
            Pick for a date
          </button>
          <Link href={`/rankings/${id}/`} className="btn btn-ghost flex-1">See matches</Link>
        </div>
      </div>
    </div>
  );
}
