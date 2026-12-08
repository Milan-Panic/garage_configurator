import { useEffect, useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { modelById } from '../catalog'
import { normalizeScene } from '../scene'
import { modelPrice, sceneViewProps } from '../modelView'
import { VAT_LABEL, formatRange } from '../pricing'
import { PURPOSES, WIZARD_LEVELS, levelQuestions, textOf } from '../wizard'
import { GarageView } from './Lazy3D'

const STILL = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const START = { draft: { purpose: null, modelId: null, scene: null }, level: 0, index: 0, done: false, answers: [] }

// Početak: prazan, sa izabranom namenom (sa naslovne), sa modelom (iz kataloga)
// ili sa trenutnim crtežom (iz konfiguratora). Odgovorena pitanja se preskaču.
function firstState(start) {
  const model = start?.modelId ? modelById(start.modelId) : null
  const scene = start?.scene ?? model?.scene ?? null
  if (scene) {
    const label = model?.name ?? start.label ?? 'Tvoj objekat'
    return { ...START, draft: { purpose: null, modelId: model?.id ?? null, scene }, index: 2, answers: [{ level: 0, id: 'model', short: 'Objekat', label, keep: Boolean(start.edit) }] }
  }
  const purpose = PURPOSES.find((entry) => entry.id === start?.purpose)
  if (purpose) return { ...START, draft: { ...START.draft, purpose: purpose.id }, index: 1, answers: [{ level: 0, id: 'purpose', short: 'Namena', label: purpose.name }] }
  return START
}

// Započet čarobnjak se pamti u pregledaču, pa posle zatvaranja može da se nastavi.
const SAVE_KEY = 'mera-wizard'

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')
    const level = Number(saved?.state?.level)
    if (!saved?.state?.draft?.scene || !(level >= 0 && level < WIZARD_LEVELS.length)) return null
    const draft = { ...saved.state.draft, scene: normalizeScene(saved.state.draft.scene) }
    const count = levelQuestions(level, draft).length
    const index = Math.min(Number(saved.state.index) || 0, count)
    const state = { ...START, ...saved.state, draft, level, index, done: Boolean(saved.state.done) || index >= count, answers: Array.isArray(saved.state.answers) ? saved.state.answers : [] }
    return { state, label: typeof saved.label === 'string' ? saved.label : null }
  } catch {
    return null
  }
}

function writeSaved(value) {
  try {
    if (value) localStorage.setItem(SAVE_KEY, JSON.stringify(value))
    else localStorage.removeItem(SAVE_KEY)
  } catch {
    // Bez localStorage čarobnjak samo ne pamti dokle se stiglo.
  }
}

// Čarobnjak u četiri nivoa. Posle svakog nivoa kupac otvara objekat ili nastavlja
// na detaljnija pitanja. Objekat i cena se menjaju dok odgovara.
export function StartQuiz({ start, onPick, onClose }) {
  const [state, setState] = useState(() => firstState(start))
  const [history, setHistory] = useState([])
  const [label, setLabel] = useState(start?.label ?? null)
  // Ponuda za nastavak stoji samo na praznom početku, ne kad se kreće od modela ili crteža.
  const [saved, setSaved] = useState(() => (!start?.scene && !start?.modelId && !start?.purpose && !start?.edit ? readSaved() : null))
  const { draft, level, index, done, answers } = state
  const questions = levelQuestions(level, draft)
  const question = done ? null : questions[index]
  const price = useMemo(() => (draft.scene ? modelPrice(draft.scene) : 0), [draft.scene])
  const editing = Boolean(start?.edit)
  const name = draft.modelId ? (modelById(draft.modelId)?.name ?? label) : label

  // Pamti se samo objekat sa naslovne ili iz kataloga; izmene crteža iz konfiguratora ne.
  useEffect(() => {
    if (!editing && draft.scene) writeSaved({ state, label: name })
  }, [editing, state, name, draft.scene])

  function resume() {
    setState(saved.state)
    setLabel(saved.label)
    setHistory([])
    setSaved(null)
  }
  const options = useMemo(() => (question ? priced(question, draft, price, editing) : []), [question, draft, price, editing])
  const model = draft.modelId ? modelById(draft.modelId) : null
  const last = level === WIZARD_LEVELS.length - 1

  function choose(option) {
    const next = option.apply(draft)
    const list = levelQuestions(level, next)
    const position = list.findIndex((entry) => entry.id === question.id)
    const answer = { level, id: question.id, short: question.short, label: option.label, keep: Boolean(option.keep) }
    setHistory((past) => [...past, state])
    setState({
      draft: next,
      level,
      index: position + 1,
      done: position + 1 >= list.length,
      answers: [...answers.filter((entry) => entry.id !== question.id), answer],
    })
  }

  // Bez istorije, a sa namenom sa naslovne: nazad vraća na prvo pitanje.
  const canBack = history.length > 0 || (!draft.scene && Boolean(draft.purpose))

  function back() {
    if (history.length === 0) return setState(START)
    setState(history[history.length - 1])
    setHistory((past) => past.slice(0, -1))
  }

  function advance() {
    setHistory((past) => [...past, state])
    setState({ ...state, level: level + 1, index: 0, done: false })
  }

  function finish() {
    if (!draft.scene) return onClose()
    if (!editing) writeSaved(null)
    // Odgovori idu uz objekat, pa ih majstor vidi u upitu. Novi odgovor menja stari na isto pitanje.
    const given = answers.filter((entry) => !entry.keep).map(({ id, short, label: text }) => ({ id, short, label: text }))
    const kept = (draft.scene.brief || []).filter((entry) => !given.some((item) => item.id === entry.id))
    onPick(normalizeScene({ ...draft.scene, brief: [...kept, ...given] }), model)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Vođeno pravljenje objekta">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <header className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 sm:px-5">
          <ol className="grid flex-1 grid-cols-4 gap-1.5" aria-label="Nivoi">
            {WIZARD_LEVELS.map((entry, position) => (
              <li key={entry.id} aria-current={position === level ? 'step' : undefined}>
                <span className={`block h-1.5 rounded-full ${position < level || (position === level && done) ? 'bg-stone-900' : position === level ? 'bg-tape' : 'bg-stone-200'}`} />
                <span className={`mt-1 block truncate text-[11px] font-semibold sm:text-xs ${position <= level ? 'text-stone-900' : 'text-stone-400'}`}>
                  {position + 1}. {entry.name}
                  <span className="hidden font-normal text-stone-500 sm:inline"> · {entry.questions.length} pitanja</span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={onClose} aria-label="Zatvori" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
            <X size={18} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-y-auto md:grid-cols-[minmax(0,1fr)_320px]">
          {/* Prikaz: na telefonu traka iznad pitanja, na računaru kolona desno. */}
          {draft.scene && (
            <aside className="border-b border-stone-200 bg-stone-50 md:order-2 md:border-b-0 md:border-l">
              <GarageView {...sceneViewProps(draft.scene)} theta={0.7} orbit autoRotate={!STILL} autoRotateSpeed={0.8} background="#e7e5e4" className="h-40 w-full sm:h-52 md:h-64" />
              <div className="flex items-baseline justify-between gap-3 px-4 py-2.5 md:block md:space-y-0.5">
                <p className="truncate text-sm font-semibold text-stone-900">
                  {name ?? 'Tvoj objekat'} · {fmt(draft.scene.dimensions.width)} × {fmt(draft.scene.dimensions.length)} m
                </p>
                <p className="font-display text-lg font-bold whitespace-nowrap text-stone-950 tabular-nums md:text-2xl">{formatRange(price)}</p>
                <p className="hidden text-xs text-stone-500 md:block">Okvirno, materijal {VAT_LABEL}</p>
              </div>
            </aside>
          )}

          <section className={`p-4 sm:p-5 ${draft.scene ? '' : 'md:col-span-2'}`}>
            {question ? (
              <>
                {saved && state === START && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-tape-soft px-4 py-3">
                    <p className="text-sm text-stone-800">
                      Već si počeo: <strong>{saved.label ?? 'tvoj objekat'}</strong>, nivo {saved.state.level + 1} od {WIZARD_LEVELS.length}.
                    </p>
                    <button type="button" onClick={resume} className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-stone-700">
                      Nastavi gde si stao
                    </button>
                  </div>
                )}
                <p className="text-xs font-semibold text-stone-500">
                  Nivo {level + 1}, pitanje {index + 1} od {questions.length}
                </p>
                <h2 className="font-display mt-1 text-2xl leading-tight font-bold text-stone-950">{textOf(question.title, draft)}</h2>
                {question.help && <p className="mt-1.5 text-sm text-stone-600">{question.help}</p>}
                <div className={`mt-4 grid gap-2 ${draft.scene ? 'sm:grid-cols-2' : 'sm:grid-cols-2 md:grid-cols-4'}`}>
                  {options.map((option) => (
                    <Choice key={option.id} option={option} draft={draft} onClick={() => choose(option)} />
                  ))}
                </div>
              </>
            ) : (
              <Checkpoint level={level} last={last} answers={answers.filter((entry) => entry.level === level)} onOpen={finish} onNext={advance} />
            )}
          </section>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-stone-200 px-4 py-3 text-sm sm:px-5">
          {canBack ? (
            <button type="button" onClick={back} className="font-medium text-stone-600 hover:text-stone-900">
              Nazad
            </button>
          ) : (
            <span />
          )}
          {draft.scene && !done ? (
            <button type="button" onClick={finish} className="font-semibold text-stone-900 underline underline-offset-4">
              {start?.edit ? 'Dosta pitanja, primeni na objekat' : 'Dosta pitanja, prikaži objekat'}
            </button>
          ) : (
            !draft.scene && (
              <button type="button" onClick={onClose} className="font-medium text-stone-600 underline underline-offset-4 hover:text-stone-900">
                Preskoči, crtam sam
              </button>
            )
          )}
        </footer>
      </div>
    </div>
  )
}

// Opcije sa razlikom u ceni prema trenutnom objektu i oznakom trenutnog izbora.
function priced(question, draft, base, editing) {
  const list = question.options(draft)
  const current = draft.scene ? list.find((option) => option.is?.(draft.scene, draft)) : list.find((option) => option.is?.(null, draft))
  return list.map((raw) => {
    // U konfiguratoru nema predloga: „zadrži” znači ostavi crtež kakav jeste.
    const option = raw.keep && editing && raw.label === 'Kao u predlogu' ? { ...raw, label: 'Ostavi kako je' } : raw
    const selected = current ? raw === current : Boolean(option.keep && draft.scene)
    if (!draft.scene || option.keep || question.noPrice) return { ...option, selected, delta: 0 }
    const next = option.apply(draft)
    const delta = next.scene ? modelPrice(next.scene) - base : 0
    return { ...option, selected, delta }
  })
}

function Choice({ option, draft, onClick }) {
  const hint = textOf(option.hint, draft)
  const delta = Math.round(option.delta / 1000) * 1000
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition hover:border-stone-900 hover:bg-stone-50 ${option.selected ? 'border-stone-900 ring-1 ring-stone-900' : 'border-stone-300'}`}
    >
      {option.swatch && <span className="mt-0.5 size-5 shrink-0 rounded-full ring-1 ring-stone-300" style={{ background: option.swatch }} />}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-stone-900">{option.label}</span>
        {hint && <span className="block text-xs text-stone-500">{hint}</span>}
      </span>
      <span className="shrink-0 text-right text-xs">
        {option.selected && <Check size={16} className="ml-auto text-stone-900" aria-label="Sada izabrano" />}
        {!option.selected && delta !== 0 && (
          <span className={`font-semibold tabular-nums ${delta > 0 ? 'text-stone-700' : 'text-emerald-700'}`}>
            {delta > 0 ? '+' : '−'}
            {Math.abs(delta).toLocaleString('sr-RS')}
          </span>
        )}
      </span>
    </button>
  )
}

function Checkpoint({ level, last, answers, onOpen, onNext }) {
  const next = WIZARD_LEVELS[level + 1]
  return (
    <div>
      <p className="text-xs font-semibold text-stone-500">Nivo {level + 1} je gotov</p>
      <h2 className="font-display mt-1 text-2xl leading-tight font-bold text-stone-950">
        {last ? 'Objekat je složen do detalja.' : 'Objekat je spreman za prvi pogled.'}
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        {answers.map((entry) => (
          <div key={entry.id} className="border-t border-stone-200 pt-1.5">
            <dt className="text-xs text-stone-500">{entry.short}</dt>
            <dd className="font-medium text-stone-900">{entry.label}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onOpen} className="btn-tape px-5 py-3 text-base">
          Pogledaj i uredi objekat
        </button>
        {next && (
          <button type="button" onClick={onNext} className="rounded-lg border-[1.5px] border-stone-900 px-5 py-2.5 text-left text-stone-900 hover:bg-stone-900 hover:text-white">
            <span className="block text-base font-semibold">
              Nastavi: {next.name}, još {next.questions.length} pitanja
            </span>
            <span className="block text-xs opacity-75">{next.detail}</span>
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-stone-500">Sve što si izabrao možeš da promeniš i posle, u konfiguratoru.</p>
    </div>
  )
}

function fmt(value) {
  return value.toFixed(1).replace('.', ',')
}
