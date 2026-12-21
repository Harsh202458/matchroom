'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { PersonNode } from './MatchmakingField';
import DeleteAgent from './DeleteAgent';
import ProfileDetails from './ProfileDetails';
import { useMatchroom } from './AppWrapper';
import { sounds } from '../utils/sound';
import { isOwnAgent } from '../utils/data';
import { useDialog } from '../utils/useDialog';

export default function ProfileSideSheet({ person, onClose }: { person: PersonNode | null; onClose: () => void }) {
  const router = useRouter();
  const { selection, toggleSelect } = useMatchroom();
  const ref = useDialog(Boolean(person), onClose);

  if (!person) return null;
  const picked = selection.includes(String(person.id));

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-50 bg-black/70 animate-fade-in" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${person.name}, profile`}
        className="fixed inset-y-0 right-0 z-50 w-full max-w-xl h-dvh bg-[var(--surface)] border-l border-[var(--line)] shadow-2xl flex flex-col animate-slide-left"
      >
        <div className="pl-5 pr-3 py-2 border-b border-[var(--line)] flex items-center justify-between shrink-0">
          <span className="text-sm font-semibold">Agent profile</span>
          <button onClick={onClose} aria-label="Close profile" className="icon-btn"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
          <ProfileDetails person={person} as="h2" />
        </div>

        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[var(--line)] bg-[var(--surface-2)] flex flex-wrap gap-2 shrink-0">
          <button
            onClick={() => {
              sounds.playClick();
              if (!picked) toggleSelect(person.id);
              onClose();
              router.push('/field/');
            }}
            className="btn btn-primary flex-1 min-w-[180px]"
          >
            {picked ? 'Picked. Go to the field' : 'Pick for a date'}
          </button>
          <Link href={`/rankings/${person.id}/`} onClick={onClose} className="btn btn-ghost flex-1">Matches</Link>
          <Link href={`/profile/${person.id}/`} onClick={onClose} className="btn btn-ghost flex-1">Full page</Link>
          {isOwnAgent(person.id) && <Link href={`/profile/${person.id}/edit/`} onClick={onClose} className="btn btn-ghost flex-1">Edit</Link>}
          <DeleteAgent key={person.id} person={person} onDelete={onClose} className="flex-1" />
        </div>
      </div>
    </>
  );
}
