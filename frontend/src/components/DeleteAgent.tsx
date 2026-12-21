import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useMatchroom } from './AppWrapper';
import { deleteAgent, isOwnAgent } from '../utils/data';

/** Deletes an agent made in this browser, after asking once. Shows nothing for the built-in agents. */
export default function DeleteAgent({ person, onDelete, className = '' }: {
  person: { id: string | number; name: string }; onDelete?: () => void; className?: string;
}) {
  const { selection, setSelection } = useMatchroom();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!isOwnAgent(person.id)) return null;

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} aria-label={`Delete ${person.name}`} className={`btn btn-ghost ${className}`}>
        <Trash2 size={14} aria-hidden="true" /> Delete
      </button>
    );
  }
  return (
    <div role="alert" className="w-full basis-full rounded-xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-100 [overflow-wrap:anywhere]">
      <p>{failed ? 'This browser would not delete the agent. Try again.' : `Delete ${person.name} and all their dates? This cannot be undone.`}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            if (!deleteAgent(person.id)) return setFailed(true);
            setSelection(selection.filter(x => x !== String(person.id)));
            onDelete?.();
          }}
          className="btn btn-danger flex-1"
        >
          Yes, delete
        </button>
        <button type="button" onClick={() => { setAsking(false); setFailed(false); }} className="btn btn-ghost flex-1">Keep</button>
      </div>
    </div>
  );
}
