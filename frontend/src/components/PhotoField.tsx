import React, { useRef, useState } from 'react';
import { Check, Loader2, Upload } from 'lucide-react';
import { avatarUrl } from '../utils/paths';
import { shrinkPhoto } from '../utils/photo';
import type { FoundPhoto } from '../utils/readPages';

const MAX_FILE = 15_000_000;

/** The agent's photo: one found on a linked page, one from the device, or none (initials). */
export default function PhotoField({ name, value, found, onChange, onFetch, fetching, note }: {
  name: string; value: string; found: FoundPhoto[]; onChange: (photo: string) => void;
  /** Offers to look for a photo on the linked pages. */
  onFetch?: () => void; fetching?: boolean; note?: string;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState('');

  const choose = async (file?: File) => {
    if (!file) return;
    setError('');
    if (file.size > MAX_FILE) return setError('That picture is too large. Choose one under 15 MB.');
    try {
      onChange(await shrinkPhoto(file));
    } catch {
      setError('That file could not be opened as a picture. Try a JPG or PNG.');
    }
  };
  const pick = (photo: string) => { setError(''); onChange(photo); };
  const from = found.find(p => p.src === value)?.from;

  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold mb-2">Photo (optional)</legend>
      <div className="flex items-start gap-4">
        <img
          src={avatarUrl({ name: name.trim() || '?', photo: value })}
          alt={value ? `Chosen photo of ${name.trim() || 'this person'}` : 'No photo: initials are shown'}
          className="w-24 h-24 rounded-full object-cover shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p role="status" className="text-sm text-[var(--text-secondary)]">
            {from ? `Photo from ${from}.` : value ? 'Your photo.' : 'No photo. Initials are shown.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {found.filter(p => p.src !== value).map(p => (
              <button key={p.from} type="button" onClick={() => pick(p.src)} className="btn btn-secondary">
                <Check size={14} aria-hidden="true" /> Use {p.from} photo
              </button>
            ))}
            {onFetch && (
              <button type="button" onClick={onFetch} disabled={fetching} className="btn btn-secondary">
                {fetching ? <><Loader2 size={14} aria-hidden="true" className="animate-spin" /> Looking, up to 45 seconds</> : 'Get it from the linked page'}
              </button>
            )}
            <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-ghost">
              <Upload size={14} aria-hidden="true" /> Upload
            </button>
            {value && <button type="button" onClick={() => pick('')} className="btn btn-ghost">No photo</button>}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            aria-label="Upload a photo"
            className="hidden"
            onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}
          />
          {(error || note) && <p role="alert" className="mt-2 text-sm text-rose-300">{error || note}</p>}
          <p className="mt-2 text-xs text-[var(--text-muted)]">Kept in this browser only. Use a photo of the person themselves, with their OK.</p>
        </div>
      </div>
    </fieldset>
  );
}
