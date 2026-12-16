import { Check, CircleDashed } from 'lucide-react'
import { useMemo } from 'react'
import { includedPieces } from '../included'
import { costBreakdown, formatSpan } from '../pricing'

// Šta je u ceni, a šta kupac plaća pored nje. Stoji svuda gde je raspon cene,
// da na kraju ne bude iznenađenja.
export function CostBox({ scene, quote, tone = 'light', compact = false, wide = false }) {
  const { extras } = costBreakdown(scene, quote)
  const included = useMemo(() => includedPieces(scene), [scene])
  const dark = tone === 'dark'
  const muted = dark ? 'text-stone-400' : 'text-stone-500'
  const text = dark ? 'text-stone-200' : 'text-stone-800'
  return (
    <div className={`grid ${wide ? 'gap-x-10 gap-y-5 text-sm xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : `gap-3 text-xs ${compact ? '' : 'sm:grid-cols-2'}`}`}>
      <div>
        <p className={`${wide ? 'font-display mb-2 text-lg' : 'mb-1'} font-semibold ${text}`}>Uključeno u cenu</p>
        <ul className={wide ? 'grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-1' : 'space-y-0.5'}>
          {included.map((name) => (
            <li key={name} className={`flex gap-1.5 ${text}`}>
              <Check size={13} className="mt-0.5 shrink-0 text-emerald-500" />
              {name}
            </li>
          ))}
        </ul>
      </div>
      <div className={wide ? `xl:border-l xl:pl-10 ${dark ? 'border-white/15' : 'border-stone-200'}` : ''}>
        <p className={`${wide ? 'font-display mb-2 text-lg' : 'mb-1'} font-semibold ${text}`}>Nije uključeno, mogući troškovi</p>
        <ul className="space-y-1">
          {extras.map((item) => (
            <li key={item.name} className={`flex gap-1.5 ${text}`}>
              <CircleDashed size={13} className="mt-0.5 shrink-0 text-amber-500" />
              <span>
                {item.name}
                {item.span && <span className="font-semibold tabular-nums"> · okvirno {formatSpan(item.span)}</span>}
                {item.note && <span className={`block ${muted}`}>{item.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className={`${compact ? '' : wide ? 'text-xs xl:col-span-2' : 'sm:col-span-2'} ${muted}`}>
        Cene su okvirne, sa PDV-om. Tačnu cenu daje firma u ponudi, posle izlaska na teren.
      </p>
    </div>
  )
}
