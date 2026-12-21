import React, { useEffect, useRef, useState } from 'react';
import { useMatchroom } from '../AppWrapper';
import { PersonNode } from '../MatchmakingField';
import { possessive } from '../../lib/compatibility';
import { avatarUrl } from '../../utils/paths';
import { sounds } from '../../utils/sound';

/** One message per stage. */
export const STAGES = ['Introductions', 'Interests', 'Values', 'Lifestyle', 'Future and dealbreakers', 'Decision'];

export interface Turn { agent: 'A' | 'B'; message: string; thought?: string }

/**
 * Types out one message. Owns its per-character state so the chamber does not
 * re-render on every character. Remount it (via `key`) for each turn.
 * The untyped rest is laid out invisibly, so words never move once they appear.
 */
const Typewriter = React.memo(function Typewriter({ text, speed, playing, onDone }: {
  text: string; speed: number; playing: boolean; onDone: () => void;
}) {
  const [shown, setShown] = useState(0);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!playing) return;
    if (shown >= text.length) {
      const t = setTimeout(() => onDoneRef.current(), 1600 / speed);
      return () => clearTimeout(t);
    }
    let raf = 0;
    let start = 0;
    const msPerChar = 18 / speed;
    const step = (now: number) => {
      if (!start) start = now;
      const next = Math.min(text.length, shown + Math.max(1, Math.floor((now - start) / msPerChar)));
      if (Math.floor(next / 4) !== Math.floor(shown / 4)) sounds.playClick();
      setShown(next);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shown, playing, speed, text]);

  return (
    <>
      {/* Screen readers get the whole message once, not one letter at a time */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, shown)}
        <span className="relative">
          <span className="absolute left-0.5 top-[0.15em] w-[3px] h-[1.05em] rounded bg-[var(--violet)]" />
        </span>
        <span className="invisible">{text.slice(shown)}</span>
      </span>
    </>
  );
});

export default function LiveDate({ a, b, turn, index, speed, playing, onDone }: {
  a: PersonNode; b: PersonNode; turn: Turn; index: number; speed: number; playing: boolean; onDone: () => void;
}) {
  const { openProfile } = useMatchroom();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const speaker = turn.agent === 'A' ? a : b;

  // A new message starts at its first line, even if the last one was scrolled
  useEffect(() => {
    const el = cardRef.current;
    if (index > 0 && el && el.getBoundingClientRect().top < 90) el.scrollIntoView({ block: 'start' });
  }, [index]);

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 gap-2 sm:gap-4">
        {[a, b].map((p, i) => {
          const speaking = p === speaker;
          const color = i ? 'var(--magenta)' : 'var(--violet)';
          return (
            <button
              key={p.id}
              onClick={() => { sounds.playClick(); openProfile(p); }}
              aria-label={`${p.name}${speaking ? ', speaking' : ''}. Open profile`}
              className="min-w-0 min-h-[60px] p-2 sm:p-3 rounded-2xl border flex items-center gap-2.5 sm:gap-4 text-left cursor-pointer transition-[opacity,border-color] duration-300"
              style={{ borderColor: speaking ? color : 'var(--line)', opacity: speaking ? 1 : 0.65 }}
            >
              <img
                src={avatarUrl(p)}
                alt=""
                className="w-11 h-11 sm:w-16 sm:h-16 rounded-full object-cover object-[center_20%] shrink-0"
                style={{ boxShadow: speaking ? `0 0 0 2px ${color}, 0 0 26px ${color}` : 'none' }}
              />
              <span className="min-w-0">
                <span className="block text-sm sm:text-base font-semibold leading-tight line-clamp-2">{p.name}</span>
                <span className="block text-xs text-[var(--text-secondary)] mt-0.5">{speaking ? 'Speaking' : 'Listening'}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        ref={cardRef}
        className="mt-4 sm:mt-6 card-panel p-5 sm:p-8 scroll-mt-24 border-l-4"
        style={{ borderLeftColor: turn.agent === 'A' ? 'var(--violet)' : 'var(--magenta)' }}
      >
        <p className="text-sm font-semibold text-[var(--text-secondary)]">{possessive(speaker.name)} agent</p>
        <p className="mt-2.5 text-[17px] sm:text-xl leading-relaxed text-[var(--text)] [overflow-wrap:anywhere]">
          <Typewriter key={index} text={turn.message} speed={speed} playing={playing} onDone={onDone} />
        </p>
        {turn.thought && (
          <p className="mt-5 pt-4 border-t border-[var(--line)] text-sm leading-relaxed text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--violet-text)]">Thinking: </span>{turn.thought}
          </p>
        )}
      </div>
    </div>
  );
}
