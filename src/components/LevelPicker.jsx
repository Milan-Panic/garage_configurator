import { Check, CircleDashed } from 'lucide-react'
import { levelQuotes, normalizeLevel } from '../levels'
import { formatSpan } from '../pricing'

// Tri nivoa usluge, od najkompletnijeg ka osnovnom.
export function LevelPicker({ scene, quote, total, onChange }) {
  const levels = levelQuotes(scene, quote, total)
  const chosen = normalizeLevel(scene.level)
  return (
    <div className="space-y-2" role="radiogroup" aria-label="Nivo usluge">
      {levels.map((level) => {
        const active = level.id === chosen
        return (
          <button
            key={level.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(level.id)}
            className={`block w-full rounded-xl bg-white p-3 text-left transition ${active ? 'ring-2 ring-tape' : 'ring-1 ring-stone-200 hover:ring-stone-400'}`}
          >
            <span className="flex items-start justify-between gap-3">
              <span className="flex items-center gap-2">
                <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${active ? 'border-stone-900 bg-stone-900' : 'border-stone-400'}`}>
                  {active && <span className="size-1.5 rounded-full bg-white" />}
                </span>
                <span className="font-display text-base leading-tight font-bold text-stone-950">{level.name}</span>
              </span>
              <span className="text-right text-sm font-semibold text-stone-950 tabular-nums">{formatSpan(level.span)}</span>
            </span>
            <span className="mt-0.5 block pl-6 text-xs text-stone-600">{level.detail}</span>
            {active && (
              <span className="mt-2 block space-y-0.5 pl-6 text-xs">
                {level.includes.map((name) => (
                  <span key={name} className="flex gap-1.5 text-stone-800">
                    <Check size={13} className="mt-0.5 shrink-0 text-emerald-500" />
                    {name}
                  </span>
                ))}
                {level.excludes.map((name) => (
                  <span key={name} className="flex gap-1.5 text-stone-500">
                    <CircleDashed size={13} className="mt-0.5 shrink-0 text-amber-500" />
                    Nije uključeno: {name}
                  </span>
                ))}
              </span>
            )}
          </button>
        )
      })}
      <p className="text-xs text-stone-500">Rasponi su okvirni, sa PDV-om. Tačnu cenu za izabrani nivo daje firma u ponudi.</p>
    </div>
  )
}
