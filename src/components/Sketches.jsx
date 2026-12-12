import { Paperclip, X } from 'lucide-react'
import { shrinkPhoto } from '../photo'

export const MAX_SKETCHES = 3

// Kupac uz upit prilaže svoju skicu, fotografiju placa ili mere na papiru.
export function SketchPicker({ value, onChange, onProblem }) {
  return (
    <div className="space-y-1.5 text-sm">
      <span className="block font-medium text-stone-800">Skica ili fotografija (nije obavezno)</span>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((photo, index) => (
          <span key={index} className="relative">
            <img src={photo} alt={`Prilog ${index + 1}`} className="h-16 w-20 rounded-md object-cover ring-1 ring-stone-300" />
            <button
              type="button"
              aria-label="Ukloni prilog"
              onClick={() => onChange(value.filter((_, at) => at !== index))}
              className="absolute -top-1.5 -right-1.5 rounded-full bg-white p-0.5 shadow ring-1 ring-stone-300"
            >
              <X size={12} />
            </button>
          </span>
        ))}
        {value.length < MAX_SKETCHES && (
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-stone-400 bg-white px-3 py-2 text-stone-800 hover:bg-stone-50">
            <Paperclip size={15} />
            Priloži skicu ili sliku
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) shrinkPhoto(file).then((photo) => onChange([...value, photo].slice(0, MAX_SKETCHES))).catch(() => onProblem?.('Slika nije mogla da se učita.'))
              }}
            />
          </label>
        )}
      </div>
      <p className="text-xs text-stone-500">Skica rukom, mere na papiru ili fotografija mesta gde ide objekat. Ide majstoru i firmi uz crtež iz Mere.</p>
    </div>
  )
}

// Prilozi kupca u upitu, kod majstora, firme i admina.
export function SketchList({ files }) {
  if (!Array.isArray(files) || files.length === 0) return null
  return (
    <div className="mt-2">
      <p className="text-xs font-semibold text-stone-600">Prilozi kupca</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {files.map((file) => (
          <a key={file} href={`/api/inquiry-views/${file}`} target="_blank" rel="noreferrer">
            <img src={`/api/inquiry-views/${file}`} alt="Prilog kupca" className="h-20 w-28 rounded-md object-cover ring-1 ring-stone-300" />
          </a>
        ))}
      </div>
    </div>
  )
}
