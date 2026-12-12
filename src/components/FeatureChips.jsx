import { Check } from 'lucide-react'
import { PROVIDER_FEATURES } from '../badges'

// Oznake koje je izvođač sam uključio, uz bedž.
export function FeatureChips({ features = [], size = 'sm' }) {
  const shown = PROVIDER_FEATURES.filter((entry) => features.includes(entry.id))
  if (shown.length === 0) return null
  return (
    <span className={`inline-flex flex-wrap gap-1.5 ${size === 'sm' ? 'text-[11px]' : 'text-xs'}`} title="Izjava izvođača, Mera je ne proverava">
      {shown.map((entry) => (
        <span key={entry.id} className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-800 ring-1 ring-stone-300">
          <Check size={11} className="text-emerald-600" />
          {entry.name}
        </span>
      ))}
    </span>
  )
}

// Izbor oznaka u portalu firme ili majstora.
export function FeaturePicker({ value = [], onChange }) {
  return (
    <fieldset>
      <legend className="mb-1 font-medium text-stone-800">Šta nudiš uz posao</legend>
      <p className="mb-2 text-xs text-stone-600">Kupci vide ove oznake uz tvoj bedž. Uključi samo ono što zaista radiš na svakom poslu.</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {PROVIDER_FEATURES.map((entry) => (
          <label key={entry.id} className="flex items-center gap-2 rounded-lg border border-stone-200 px-2 py-1.5 text-sm">
            <input
              type="checkbox"
              checked={value.includes(entry.id)}
              onChange={(event) => onChange(event.target.checked ? [...value, entry.id] : value.filter((id) => id !== entry.id))}
            />
            {entry.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
