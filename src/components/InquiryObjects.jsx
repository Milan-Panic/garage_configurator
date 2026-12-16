import { PencilRuler, Plus, X } from 'lucide-react'
import { MAX_EXTRA, removeFromBasket, sceneSummary } from '../basket'
import { sceneViewProps } from '../modelView'
import { formatRange } from '../pricing'
import { GarageView } from './Lazy3D'

// Spisak objekata koji idu u isti upit: trenutni crtež i oni dodati ranije.
export function InquiryObjects({ scene, name, total, extras, onAdd, onOpen, onShot }) {
  const full = extras.length >= MAX_EXTRA
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-stone-950">Objekti u upitu</h2>
      <p className="mt-1 max-w-2xl text-sm text-stone-700">Ako ti treba više objekata, na primer garaža i nadstrešnica, pošalji ih zajedno. Izvođač onda daje cenu za sve odjednom i dolazi jednom.</p>
      <ul className="mt-3 space-y-2">
        <li className="rounded-xl border border-stone-900 bg-white p-3 text-sm">
          <p className="font-semibold text-stone-950">{name || 'Trenutni objekat'}</p>
          <p className="mt-0.5 text-stone-600">{sceneSummary(scene)}</p>
          {total > 0 && <p className="mt-0.5 text-stone-900 tabular-nums">Okvirno {formatRange(total)}</p>}
        </li>
        {extras.map((entry) => (
          <li key={entry.id} className="flex gap-3 rounded-xl border border-stone-300 bg-white p-3 text-sm">
            <GarageView {...sceneViewProps(entry.scene)} theta={0.6} background="#e7e5e4" onShot={(image) => onShot(entry.id, image)} className="h-20 w-28 shrink-0 overflow-hidden rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-stone-950">{entry.name}</p>
              <p className="mt-0.5 text-stone-600">{sceneSummary(entry.scene)}</p>
              {entry.total > 0 && <p className="mt-0.5 text-stone-900 tabular-nums">Okvirno {formatRange(entry.total)}</p>}
              <p className="mt-1.5 flex gap-4">
                <button type="button" onClick={() => onOpen(entry)} className="flex items-center gap-1 text-stone-800 underline underline-offset-2">
                  <PencilRuler size={14} /> Izmeni
                </button>
                <button type="button" onClick={() => removeFromBasket(entry.id)} className="flex items-center gap-1 text-stone-800 underline underline-offset-2">
                  <X size={14} /> Ukloni
                </button>
              </p>
            </div>
          </li>
        ))}
      </ul>
      {full ? (
        <p className="mt-3 text-sm text-stone-600">Najviše {MAX_EXTRA + 1} objekta u jednom upitu.</p>
      ) : (
        <button type="button" onClick={onAdd} className="mt-3 flex items-center gap-1.5 rounded-lg border border-stone-900 px-3 py-2 text-sm font-semibold text-stone-900 hover:bg-stone-900 hover:text-white">
          <Plus size={15} /> Dodaj još jedan objekat
        </button>
      )}
    </section>
  )
}

// Ostali objekti iz upita kod majstora i admina: mera, orijentacija i materijal za taj posao.
export function ObjectList({ objects }) {
  if (!Array.isArray(objects) || objects.length === 0) return null
  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs font-semibold text-stone-600">U istom upitu još: {objects.length}</p>
      {objects.map((entry, index) => (
        <details key={index} className="rounded-lg bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
          <summary className="cursor-pointer text-stone-900">
            <span className="font-medium">{entry.name}</span>: {entry.summary}
            {entry.total > 0 && <span className="text-stone-600"> · orijentaciono {Math.round(entry.total).toLocaleString('sr-RS')} RSD</span>}
          </summary>
          <ul className="mt-1.5 space-y-0.5 text-stone-600">
            {entry.lines.map((line, at) => (
              <li key={at}>{line.item}: {line.quantity.toLocaleString('sr-Latn-RS')} {line.unit}</li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  )
}

export function InquiryViews({ files }) {
  if (!Array.isArray(files) || files.length === 0) return null
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {files.map((file) => (
        <a key={file} href={`/api/inquiry-views/${file}`} target="_blank" rel="noreferrer">
          <img src={`/api/inquiry-views/${file}`} alt="Pogled na objekat" className="h-24 w-full rounded-md object-cover" />
        </a>
      ))}
    </div>
  )
}
