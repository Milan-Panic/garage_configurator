import { useMemo, useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { QUICK_KINDS, quickShells, quickSizes } from '../quickpick'
import { modelPrice, sceneViewProps } from '../modelView'
import { VAT_LABEL, formatRange } from '../pricing'
import { GarageView } from './Lazy3D'

const STILL = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const STEPS = ['Vrsta', 'Mera', 'Šta kupuješ']
const fmt = (value) => String(value).replace('.', ',')

// Brzi izbor u tri koraka, bez klizača i stručnih reči: vrsta, gotova mera, obim ponude.
export function QuickPick({ onClose, onPick, onGuide }) {
  const [kind, setKind] = useState(null)
  const [model, setModel] = useState(null)
  const [shellId, setShellId] = useState(null)
  const step = !kind ? 0 : !model ? 1 : 2
  const sizes = useMemo(() => (kind ? quickSizes(kind) : []), [kind])
  const shells = useMemo(() => (model ? quickShells(model.scene).map((shell) => ({ ...shell, price: modelPrice(shell.scene) })) : []), [model])
  const shell = shells.find((entry) => entry.id === shellId) ?? shells[0]
  const back = () => (model ? (setModel(null), setShellId(null)) : setKind(null))

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Brzi izbor objekta">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <header className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 sm:px-5">
          {step > 0 && (
            <button type="button" onClick={back} aria-label="Nazad" className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100">
              <ArrowLeft size={18} />
            </button>
          )}
          <ol className="grid flex-1 grid-cols-3 gap-1.5" aria-label="Koraci">
            {STEPS.map((name, position) => (
              <li key={name} aria-current={position === step ? 'step' : undefined}>
                <span className={`block h-1.5 rounded-full ${position < step ? 'bg-stone-900' : position === step ? 'bg-tape' : 'bg-stone-200'}`} />
                <span className={`mt-1 block text-xs font-semibold ${position <= step ? 'text-stone-900' : 'text-stone-400'}`}>
                  {position + 1}. {name}
                </span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={onClose} aria-label="Zatvori" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {step === 0 && (
            <section>
              <h2 className="text-2xl font-bold text-stone-950">Šta praviš?</h2>
              <p className="mt-1 text-sm text-stone-600">Tri koraka do cene. Sve možeš posle da promeniš.</p>
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {QUICK_KINDS.map((entry) => (
                  <button key={entry.id} type="button" onClick={() => setKind(entry.id)} className="rounded-xl border border-stone-200 px-4 py-4 text-left transition hover:border-stone-900 hover:bg-stone-50">
                    <span className="block text-base font-semibold text-stone-950">{entry.name}</span>
                    <span className="mt-0.5 block text-sm text-stone-600">{entry.hint}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 1 && (
            <section>
              <h2 className="text-2xl font-bold text-stone-950">Koja veličina?</h2>
              <p className="mt-1 text-sm text-stone-600">Mere koje se najčešće prave. Cena je za ceo objekat, materijal {VAT_LABEL}.</p>
              <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                {sizes.map(({ model: entry, area }) => {
                  const { width, length, height } = entry.scene.dimensions
                  return (
                    <button key={entry.id} type="button" onClick={() => setModel(entry)} className="flex flex-col rounded-xl border border-stone-200 px-4 py-3 text-left transition hover:border-stone-900 hover:bg-stone-50">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold text-stone-950">{entry.name}</span>
                        <span className="shrink-0 text-sm tabular-nums text-stone-600">{Math.round(area)} m²</span>
                      </span>
                      <span className="mt-0.5 text-sm text-stone-600">
                        {fmt(width)} × {fmt(length)} m, visina {fmt(height)} m
                      </span>
                      <span className="mt-1 text-sm font-semibold tabular-nums text-stone-900">{formatRange(modelPrice(entry.scene))}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {step === 2 && shell && (
            <section className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[minmax(0,1fr)_300px]">
              <div>
                <h2 className="text-2xl font-bold text-stone-950">Šta kupuješ?</h2>
                <p className="mt-1 text-sm text-stone-600">{model.name}. Bravari često prodaju samo konstrukciju, a lim ili panele postaviš sam.</p>
                <div className="mt-5 grid gap-2">
                  {shells.map((entry) => {
                    const active = entry.id === shell.id
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setShellId(entry.id)}
                        className={`rounded-xl border px-4 py-3 text-left transition ${active ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 hover:border-stone-900'}`}
                      >
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="font-semibold">{entry.name}</span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatRange(entry.price)}</span>
                        </span>
                        <span className={`mt-0.5 block text-sm ${active ? 'text-stone-300' : 'text-stone-600'}`}>{entry.hint}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-3 text-xs text-stone-500">Cena je okvirna, materijal {VAT_LABEL}. Izrada i montaža, betonska ploča, prevoz i papiri nisu uključeni; spisak i okvirne cene za njih dobiješ u objektu.</p>
              </div>
              <aside className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
                <GarageView {...sceneViewProps(shell.scene)} theta={0.7} orbit autoRotate={!STILL} autoRotateSpeed={0.8} background="#e7e5e4" className="h-48 w-full md:h-64" />
                <div className="space-y-2 p-3">
                  <button type="button" onClick={() => onPick(shell.scene, model)} className="btn-tape w-full px-4 py-2.5 text-sm">
                    Otvori ovaj objekat
                  </button>
                  {onGuide && (
                    <button type="button" onClick={() => onGuide(shell.scene, model)} className="w-full rounded-lg border-[1.5px] border-stone-900 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-stone-900 hover:text-white">
                      Doteraj ga kroz pitanja
                    </button>
                  )}
                </div>
              </aside>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
