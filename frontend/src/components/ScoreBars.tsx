import { FACTORS } from '../lib/compatibility';

const COLORS = { values: 'var(--violet)', interests: 'var(--blue)', lifestyle: 'var(--magenta)', needs: 'var(--pink)' };

/** The four factor scores with their weight and the reason behind each one. */
export default function ScoreBars({ breakdown }: { breakdown: any }) {
  const rows = FACTORS.map(f => ({ ...f, score: breakdown?.[f.key]?.score, why: breakdown?.[f.key]?.label }))
    .filter(r => typeof r.score === 'number');
  if (!rows.length) return null;

  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 text-left">
      {rows.map(r => (
        <div key={r.key}>
          <dt className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-semibold text-[var(--text)]">
              {r.label} <span className="font-normal text-xs text-[var(--text-muted)]">{r.weight}% of total</span>
            </span>
            <span className="font-mono font-bold text-[var(--text)]">{r.score}%</span>
          </dt>
          <dd>
            <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${r.score}%`, background: COLORS[r.key] }} />
            </div>
            {r.why && <p className="text-xs text-[var(--text-secondary)] mt-1.5">{r.why}</p>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
