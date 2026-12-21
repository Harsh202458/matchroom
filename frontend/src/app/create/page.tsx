'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { useMatchroom } from '../../components/AppWrapper';
import { focusFirstError, PersonFields, TextField, TraitFields } from '../../components/AgentFields';
import {
  EMPTY_FORM, findDuplicate, linkErrors, personErrors, profileUrl, toList, traitErrors, type AgentForm, type FormErrors,
} from '../../utils/agentForm';
import { genderLabel } from '../../utils/matching';
import { addAgent } from '../../utils/data';
import PhotoField from '../../components/PhotoField';
import { PAGES, readPages, type FoundPhoto } from '../../utils/readPages';
import { sounds } from '../../utils/sound';

const STEPS = ['Who is it for?', 'Add a profile link', 'What are they like?'];
const READ_TIMEOUT_MS = 45_000;

/** Why a page gave us nothing, in words the visitor can act on. */
const UNREAD: Record<string, string> = {
  not_configured: 'cannot be read by this site yet',
  private: 'is private',
  not_found: 'was not found',
  empty: 'has no public description',
  failed: 'could not be read',
};

interface Reading { key: string; read: string[]; unread: string[]; photos: FoundPhoto[] }

export default function CreateAgentPage() {
  const router = useRouter();
  const { people } = useMatchroom();
  const [form, setForm] = useState<AgentForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState('');
  const [failure, setFailure] = useState('');
  const [reading, setReading] = useState<Reading | null>(null);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => () => abortRef.current?.abort('left'), []);

  const change = (patch: Partial<AgentForm>) => {
    setForm(f => ({ ...f, ...patch }));
    setErrors(e => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k as keyof AgentForm];
      // "Add one link" sits under LinkedIn, but typing in either field answers it
      if ('instagram' in patch && !form.linkedin.trim()) delete next.linkedin;
      return next;
    });
  };

  const duplicate = step > 0 ? findDuplicate(form, people) : null;

  const goTo = (n: number) => {
    setStep(n);
    setFailure('');
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      headingRef.current?.focus({ preventScroll: true });
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = step === 0 ? personErrors(form) : step === 1 ? linkErrors(form) : traitErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError(found);
    if (step === 1 && duplicate) return;
    sounds.playClick();
    if (step === 0) goTo(1);
    else if (step === 1) readLinks();
    else create();
  };

  /**
   * Read whatever public pages were given, fill in only what is still empty, and go to the details.
   * Not being able to read a page never blocks anyone: the next step says so and asks for the details.
   */
  const readLinks = async () => {
    const links = { linkedin: profileUrl(form.linkedin, 'linkedin.com'), instagram: profileUrl(form.instagram, 'instagram.com') };
    const given = PAGES.filter(([k]) => links[k]);
    const key = `${links.linkedin}|${links.instagram}`;
    if (reading?.key === key) return goTo(2);
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(`Reading ${given.map(([, label]) => label).join(' and ')}`);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timer = setTimeout(() => ctrl.abort('timeout'), READ_TIMEOUT_MS);
    let result: Reading;
    try {
      const { data, photos } = await readPages(links.linkedin, links.instagram, ctrl.signal);
      const li = data.linkedin?.success ? data.linkedin.data : null;
      const ig = data.instagram?.success ? data.instagram.data : null;
      setForm(f => ({
        ...f,
        headline: f.headline || li?.headline || '',
        summary: f.summary || li?.summary || ig?.biography || '',
        interests: f.interests || (li?.skills ?? []).join(', '),
        photo: f.photo || photos[0]?.src || '',
      }));
      result = {
        key,
        read: given.filter(([k]) => data[k]?.success).map(([, label]) => label),
        unread: given.filter(([k]) => !data[k]?.success)
          .map(([k, label]) => `The ${label} page ${UNREAD[data[k]?.reason] ?? UNREAD.failed}.`),
        photos,
      };
    } catch (err: any) {
      if (ctrl.signal.aborted && ctrl.signal.reason === 'left') return;
      const why = ctrl.signal.reason === 'skip' ? 'You skipped reading the pages.'
        : ctrl.signal.aborted ? 'Reading the pages took too long.'
        : err instanceof TypeError ? 'There was no connection to the server.' : err.message;
      result = { key: '', read: [], unread: [why], photos: [] }; // no key: going back and continuing tries again
    } finally {
      clearTimeout(timer);
      busyRef.current = false;
    }
    setReading(result);
    setBusy('');
    goTo(2);
  };

  /** Save the agent in this browser, from exactly what the form shows. */
  const create = () => {
    if (busyRef.current) return;
    busyRef.current = true;
    const id = Date.now();
    const saved = addAgent({
      id,
      name: form.name.trim(),
      gender: form.gender,
      looking_for: form.looking_for,
      seeking: form.looking_for,
      linkedin_url: profileUrl(form.linkedin, 'linkedin.com') ?? undefined,
      instagram_url: profileUrl(form.instagram, 'instagram.com') ?? undefined,
      readFrom: reading?.read ?? [],
      photo: form.photo || undefined,
      headline: form.headline.trim(),
      summary: form.summary.trim(),
      interests: toList(form.interests),
      hobbies: toList(form.hobbies),
      values: toList(form.values),
      needs: toList(form.needs),
      dealbreakers: toList(form.dealbreakers),
    });
    if (!saved) {
      busyRef.current = false;
      setFailure('This browser would not save the agent. Its storage may be full or turned off.');
      return;
    }
    sounds.playMatch();
    router.push(`/field/?created=${id}`);
  };

  const fields = { form, errors, onChange: change };

  return (
    <div className="relative z-20 min-h-dvh max-w-xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16">
      <p className="text-sm text-[var(--text-secondary)]">Create an agent · step {step + 1} of 3</p>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-gradient-to-r from-[var(--violet)] to-[var(--magenta)]' : 'bg-white/15'}`} />
        ))}
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="page-title !text-[clamp(28px,6vw,44px)] mt-6 focus-visible:!outline-none">{STEPS[step]}</h1>
      <p className="body-text mt-2.5">
        {step === 0 && 'Your agent goes on simulated dates for this person.'}
        {step === 1 && 'Add LinkedIn, Instagram or both. One is enough, and a private account is fine: you describe the person yourself in the next step.'}
        {step === 2 && 'The dates are written from these details, so use your own words. Separate items with commas.'}
      </p>

      {busy ? (
        <div role="status" className="card-panel mt-8 p-8 text-center">
          <Loader2 size={30} aria-hidden="true" className="mx-auto animate-spin text-[var(--violet-text)]" />
          <p className="mt-4 text-lg font-semibold">{busy}</p>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">This can take up to 45 seconds. Keep this page open.</p>
          <button type="button" onClick={() => abortRef.current?.abort('skip')} className="btn btn-ghost mt-5">Skip and type it myself</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-8 space-y-6">
          {step === 0 && <PersonFields {...fields} />}

          {step === 1 && (
            <>
              <TextField
                {...fields}
                name="linkedin"
                label="LinkedIn"
                placeholder="linkedin.com/in/yourname"
                maxLength={300}
                inputProps={{ type: 'text', inputMode: 'url', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }}
              />
              <TextField
                {...fields}
                name="instagram"
                label="Instagram"
                placeholder="instagram.com/yourname"
                maxLength={300}
                inputProps={{ type: 'text', inputMode: 'url', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }}
              />
              {duplicate && (
                <div role="alert" className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-100">
                  <p>{duplicate.name} already uses one of these links.</p>
                  <Link href={`/profile/${duplicate.id}/`} className="btn btn-ghost mt-3">Open {duplicate.name}</Link>
                </div>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <div className="card-panel p-4 text-sm">
                <p className="font-semibold text-base [overflow-wrap:anywhere]">{form.name.trim()}</p>
                <p className="text-[var(--text-secondary)] mt-0.5">{genderLabel(form)}, looking for {form.looking_for}</p>
                <button type="button" onClick={() => goTo(0)} className="min-h-11 -mb-2 text-[var(--violet-text)] underline underline-offset-4 cursor-pointer">Change</button>
              </div>
              {reading && (
                <div role="status" className="rounded-xl border border-[var(--line)] bg-white/[0.04] p-4 text-sm text-[var(--text-secondary)] space-y-1">
                  {reading.read.length > 0 && <p>Filled in what we could from {reading.read.join(' and ')}. Please check it.</p>}
                  {reading.unread.map(line => <p key={line}>{line}</p>)}
                  {reading.unread.length > 0 && <p>Copy the bio or About text from the page and paste it into “About them” below, or describe them in your own words.</p>}
                </div>
              )}
              <PhotoField name={form.name} value={form.photo} found={reading?.photos ?? []} onChange={photo => change({ photo })} />
              <TextField {...fields} name="headline" label="Job or headline (optional)" placeholder="Architect and ceramicist" />
              <TextField {...fields} name="summary" label="About them (optional)" hint="Paste a bio or a LinkedIn About section, or write a few sentences." rows={4} maxLength={1500} />
              <TraitFields {...fields} />
            </>
          )}

          {failure && (
            <div role="alert" className="rounded-xl border border-rose-400/40 bg-rose-400/10 p-4 text-sm text-rose-100">
              <p>{failure}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            {step === 0 ? (
              <Link href="/field/" className="btn btn-ghost">Cancel</Link>
            ) : (
              <button type="button" onClick={() => goTo(step - 1)} className="btn btn-ghost"><ArrowLeft size={14} aria-hidden="true" /> Back</button>
            )}
            <button type="submit" disabled={step === 1 && Boolean(duplicate)} className="btn btn-primary flex-1">
              {step === 2 ? 'Create agent' : <>Continue <ArrowRight size={14} aria-hidden="true" /></>}
            </button>
          </div>
          <p className="text-xs text-[var(--text-muted)]">Agents are kept in this browser only. Only add someone who is happy to be here.</p>
        </form>
      )}
    </div>
  );
}
