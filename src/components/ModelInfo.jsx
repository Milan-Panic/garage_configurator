import { useEffect, useMemo } from 'react'
import { Wrench, X } from 'lucide-react'
import { buildEstimate } from '../estimate'
import { modelFaq } from '../modelFaq'
import { navigate } from '../nav'
import { mergePrices, orientationQuote, quoteTotal } from '../prices'
import { VAT_LABEL, formatRange } from '../pricing'
import { BOLTED_TEXT, isBolted } from '../systems'
import { CostBox } from './CostBox'
import { ModelShot } from './ModelCard'

const PRICES = mergePrices(null)
const fmt = (value) => String(value).replace('.', ',')

// Detalji gotovog modela: šta je u ceni po komadima, šta nije i odgovori na česta pitanja.
export function ModelInfo({ model, onClose, onOpen }) {
  const { scene } = model
  const quote = useMemo(() => orientationQuote(scene, buildEstimate(scene), PRICES), [scene])
  const { width, length, height } = scene.dimensions

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-info-title"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <header className="flex items-start gap-4 border-b border-stone-200 p-4 sm:px-6">
          <ModelShot model={model} className="hidden aspect-[3/2] w-36 rounded-lg object-cover sm:block" />
          <div className="min-w-0 flex-1">
            <h2 id="model-info-title" className="font-display text-2xl leading-tight font-bold text-stone-950">{model.name}</h2>
            <p className="mt-1 text-sm text-stone-600">
              {scene.units > 1 ? `${scene.units} × ` : ''}
              {fmt(width)} × {fmt(length)} m, visina {fmt(height)} m
            </p>
            <p className="mt-1 font-semibold text-stone-950 tabular-nums">
              {formatRange(quoteTotal(quote))} <span className="text-sm font-normal text-stone-600">okvirno, materijal {VAT_LABEL}</span>
            </p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Zatvori" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {isBolted(scene.structure) && (
            <p className="flex gap-2 rounded-lg bg-tape-soft px-3 py-2 text-sm text-stone-900 ring-1 ring-tape">
              <Wrench size={16} className="mt-0.5 shrink-0" />
              <span>
                <span className="font-semibold">Montaža na šrafove.</span> {BOLTED_TEXT}
              </span>
            </p>
          )}
          <CostBox scene={scene} quote={quote} />
          <section>
            <h3 className="font-display text-lg font-semibold text-stone-950">Česta pitanja</h3>
            <div className="mt-2 divide-y divide-stone-200 border-y border-stone-200">
              {modelFaq(model).map((entry) => (
                <details key={entry.q} className="py-2.5 text-sm">
                  <summary className="cursor-pointer font-medium text-stone-900">{entry.q}</summary>
                  <p className="mt-1.5 leading-relaxed text-stone-700">{entry.a}</p>
                  {entry.link && (
                    <button type="button" onClick={() => navigate(entry.link.path)} className="mt-1.5 text-stone-900 underline underline-offset-2">
                      {entry.link.label}
                    </button>
                  )}
                </details>
              ))}
            </div>
          </section>
        </div>

        <footer className="border-t border-stone-200 p-3 sm:px-6">
          <button type="button" onClick={() => onOpen(model)} className="btn-tape w-full px-4 py-2.5 text-sm">
            Otvori i prilagodi
          </button>
        </footer>
      </div>
    </div>
  )
}
