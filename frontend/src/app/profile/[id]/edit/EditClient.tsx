'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMatchroom } from '../../../../components/AppWrapper';
import { focusFirstError, PersonFields, TextField, TraitFields } from '../../../../components/AgentFields';
import DeleteAgent from '../../../../components/DeleteAgent';
import PhotoField from '../../../../components/PhotoField';
import PageStatus from '../../../../components/PageStatus';
import { personErrors, profileUrl, toList, traitErrors, type AgentForm, type FormErrors } from '../../../../utils/agentForm';
import { isOwnAgent, updateAgent } from '../../../../utils/data';
import { readPages, type FoundPhoto } from '../../../../utils/readPages';

const join = (v: unknown) => (Array.isArray(v) ? v.join(', ') : '');

export default function EditClient({ id }: { id: string }) {
  const router = useRouter();
  const { people, peopleError, reloadPeople } = useMatchroom();
  const person: any = people.find(p => String(p.id) === id);
  const [form, setForm] = useState<AgentForm | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [found, setFound] = useState<FoundPhoto[]>([]);
  const [looking, setLooking] = useState(false);
  const [photoNote, setPhotoNote] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort('left'), []);

  useEffect(() => {
    if (!person) return;
    setForm(f => f ?? {
      name: person.name,
      gender: person.gender ?? 'other',
      looking_for: person.looking_for ?? 'everyone',
      linkedin: person.linkedin_url ?? '',
      instagram: person.instagram_url ?? '',
      photo: person.photo && !person.photo.includes('images.unsplash.com') ? person.photo : '',
      headline: person.headline ?? '',
      summary: person.summary ?? '',
      interests: join(person.interests),
      hobbies: join(person.hobbies),
      values: join(person.values),
      needs: join(person.needs),
      dealbreakers: join(person.dealbreakers),
    });
  }, [person]);

  if (deleting) return <PageStatus message="Deleting the agent…" />;
  if (peopleError) return <PageStatus error message="This agent could not be loaded." onRetry={reloadPeople} />;
  if (people.length && (!person || !isOwnAgent(id))) {
    return <PageStatus notFound message="You can only edit agents you created in this browser." />;
  }
  if (!form) return <PageStatus message="Opening the agent…" />;

  const linkedin = profileUrl(form.linkedin, 'linkedin.com');
  const instagram = profileUrl(form.instagram, 'instagram.com');

  /** Look for the real photo on the linked pages. Nothing else about the agent changes. */
  const fetchPhoto = async () => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timer = setTimeout(() => ctrl.abort('timeout'), 45_000);
    setLooking(true);
    setPhotoNote('');
    try {
      const { photos } = await readPages(linkedin, instagram, ctrl.signal);
      setFound(photos);
      if (photos.length) setForm(f => f && { ...f, photo: photos[0].src });
      else setPhotoNote('No photo could be read there. It may be hidden from the public. You can upload one instead.');
    } catch (err: any) {
      if (ctrl.signal.reason === 'left') return;
      setPhotoNote(ctrl.signal.aborted ? 'Looking took too long. Try again, or upload one.'
        : err instanceof TypeError ? 'No connection to the server.' : err.message);
    } finally {
      clearTimeout(timer);
      setLooking(false);
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const found = { ...personErrors(form), ...traitErrors(form) };
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError(found);
    const ok = updateAgent(id, {
      name: form.name.trim(),
      gender: form.gender,
      looking_for: form.looking_for,
      seeking: form.looking_for,
      photo: form.photo || undefined,
      headline: form.headline.trim(),
      summary: form.summary.trim(),
      agentVoice: undefined, // written for the old details
      interests: toList(form.interests),
      hobbies: toList(form.hobbies),
      values: toList(form.values),
      needs: toList(form.needs),
      dealbreakers: toList(form.dealbreakers),
    });
    setFailed(!ok);
    if (ok) router.push(`/profile/${id}/`);
  };

  const fields = {
    form,
    errors,
    onChange: (patch: Partial<AgentForm>) => {
      setForm({ ...form, ...patch });
      setErrors({});
    },
  };

  return (
    <div className="relative z-20 min-h-dvh max-w-xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16">
      <h1 className="page-title !text-[clamp(28px,6vw,44px)]">Edit {person.name}</h1>
      <p className="body-text mt-2.5">Separate items with commas. If you change any details, this agent’s past dates are cleared, because they were written from the old ones. A new photo keeps them.</p>
      <form onSubmit={save} noValidate className="mt-8 space-y-6">
        <PhotoField
          name={form.name}
          value={form.photo}
          found={found}
          onChange={photo => { setPhotoNote(''); setForm({ ...form, photo }); }}
          onFetch={(linkedin || instagram) && !found.length ? fetchPhoto : undefined}
          fetching={looking}
          note={photoNote}
        />
        <PersonFields {...fields} />
        <TextField {...fields} name="headline" label="Job or headline (optional)" />
        <TextField {...fields} name="summary" label="About them (optional)" rows={4} maxLength={1500} />
        <TraitFields {...fields} />
        {failed && <p role="alert" className="text-sm text-rose-300">This browser would not save the changes. Its storage may be full or turned off.</p>}
        <div className="flex gap-3 pt-2">
          <Link href={`/profile/${id}/`} className="btn btn-ghost">Cancel</Link>
          <button type="submit" disabled={looking} className="btn btn-primary flex-1">Save changes</button>
        </div>
      </form>
      <div className="mt-10 pt-6 border-t border-[var(--line)] flex flex-wrap">
        <DeleteAgent person={person} onDelete={() => { setDeleting(true); router.push('/field/'); }} />
      </div>
    </div>
  );
}
