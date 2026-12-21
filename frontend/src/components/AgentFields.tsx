import React from 'react';
import type { AgentForm, FormErrors } from '../utils/agentForm';

export interface FieldsProps {
  form: AgentForm;
  errors: FormErrors;
  onChange: (patch: Partial<AgentForm>) => void;
}

function Shell({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-xs text-[var(--text-secondary)] mb-2">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-300">{error}</p>}
    </div>
  );
}

export function TextField({ name, label, hint, placeholder, rows, maxLength = 200, inputProps, form, errors, onChange }: FieldsProps & {
  name: keyof AgentForm; label: string; hint?: string; placeholder?: string; rows?: number; maxLength?: number;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  const id = `agent-${name}`;
  const error = errors[name];
  const shared = {
    id,
    value: form[name],
    placeholder,
    maxLength,
    'aria-invalid': Boolean(error),
    'aria-describedby': [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ [name]: e.target.value }),
    className: 'field-input',
  };
  return (
    <Shell id={id} label={label} hint={hint} error={error}>
      {rows ? <textarea rows={rows} {...shared} /> : <input type="text" {...inputProps} {...shared} />}
    </Shell>
  );
}

export function ChoiceField({ name, label, options, form, errors, onChange }: FieldsProps & {
  name: 'gender' | 'looking_for'; label: string; options: { value: string; label: string }[];
}) {
  const id = `agent-${name}`;
  const error = errors[name];
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-sm font-semibold mb-2">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o, i) => (
          <label
            key={o.value}
            className={`min-h-12 px-2 rounded-xl border flex items-center justify-center text-sm cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--magenta)] ${
              form[name] === o.value
                ? 'border-[var(--violet)] bg-[var(--violet-btn)] text-white font-semibold'
                : `${error ? 'border-rose-400' : 'border-[var(--line)]'} bg-white/[0.04] text-[var(--text-secondary)] hover:text-white`
            }`}
          >
            <input
              type="radio"
              id={i === 0 ? id : undefined}
              name={name}
              value={o.value}
              checked={form[name] === o.value}
              onChange={() => onChange({ [name]: o.value })}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-300">{error}</p>}
    </fieldset>
  );
}

export function PersonFields(p: FieldsProps) {
  return (
    <>
      <TextField {...p} name="name" label="Name" placeholder="Maya Lin" maxLength={80} inputProps={{ autoComplete: 'name' }} />
      <ChoiceField
        {...p}
        name="gender"
        label="Gender"
        options={[{ value: 'female', label: 'Woman' }, { value: 'male', label: 'Man' }, { value: 'other', label: 'Other' }]}
      />
      <ChoiceField
        {...p}
        name="looking_for"
        label="Looking for"
        options={[{ value: 'men', label: 'Men' }, { value: 'women', label: 'Women' }, { value: 'everyone', label: 'Everyone' }]}
      />
    </>
  );
}

export function TraitFields(p: FieldsProps) {
  return (
    <>
      <TextField {...p} name="interests" label="Interests" hint="For example: jazz, old maps, street food" rows={2} maxLength={400} />
      <TextField {...p} name="hobbies" label="Free time" hint="For example: climbing, cooking for friends" rows={2} maxLength={400} />
      <TextField {...p} name="values" label="Values" hint="For example: honesty, patience, family" rows={2} maxLength={400} />
      <TextField {...p} name="needs" label="Needs from a partner (optional)" rows={2} maxLength={400} />
      <TextField {...p} name="dealbreakers" label="Dealbreakers (optional)" rows={2} maxLength={400} />
    </>
  );
}

/** Move focus to the first field that needs fixing. */
export function focusFirstError(errors: FormErrors) {
  const first = Object.keys(errors)[0];
  if (first) requestAnimationFrame(() => document.getElementById(`agent-${first}`)?.focus());
}
