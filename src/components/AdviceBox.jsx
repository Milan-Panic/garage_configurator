import { useMemo } from 'react'
import { AlertTriangle, Wrench } from 'lucide-react'
import { structureAdvice } from '../advice'

// Ne samo „ne prolazi“: zašto, i koja izmena bi prošla, sa dugmetom da se primeni.
export function AdviceBox({ scene, onDimensionChange, onDoorChange, onSceneChange, onSettle }) {
  const advice = useMemo(() => structureAdvice(scene), [scene])
  if (!advice) return null
  function apply(fix) {
    if (fix.dimension) onDimensionChange(...fix.dimension)
    if (fix.door) onDoorChange(fix.door)
    if (fix.patch) onSceneChange(fix.patch)
    onSettle?.()
  }
  return (
    <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200">
      <p className="flex items-center gap-2 font-semibold text-amber-950">
        <AlertTriangle size={16} className="shrink-0 text-amber-600" />
        Konstrukcija ne prolazi grubu proveru
      </p>
      <ul className="space-y-1 text-xs leading-relaxed text-amber-950">
        {advice.reasons.map((reason) => (
          <li key={reason}>· {reason}</li>
        ))}
      </ul>
      {advice.fixes.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-stone-800">Prolazi ako uradiš jedno od ovoga:</p>
          {advice.fixes.map((fix) => (
            <button
              key={fix.id}
              type="button"
              onClick={() => apply(fix)}
              className="flex w-full items-center gap-2 rounded-lg bg-white px-3 py-2 text-left text-xs font-medium text-stone-900 ring-1 ring-stone-200 transition hover:ring-stone-400"
            >
              <Wrench size={13} className="shrink-0 text-stone-500" />
              <span className="flex-1">{fix.label}</span>
              <span className="shrink-0 text-stone-500">Primeni</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-stone-700">Nijedna jednostavna izmena ne pomaže. Ovakav objekat mora da proveri statičar.</p>
      )}
      <p className="text-[11px] text-stone-500">Ponudu za objekat koji ne prolazi proveru firma ne treba da prihvati bez proračuna statičara.</p>
    </div>
  )
}
