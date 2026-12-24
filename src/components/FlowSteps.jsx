import { ChevronRight } from 'lucide-react'
import { FLOW, navigate } from '../nav'

export function FlowSteps({ path }) {
  const at = FLOW.findIndex((step) => step.path === path)
  const next = FLOW[at + 1]
  return (
    <nav aria-label="Koraci do ponude" className="no-print flex shrink-0 items-center gap-2 border-b border-stone-200 bg-white px-3 md:px-6">
      <ol className="flex min-w-0 flex-1 items-center gap-1 md:gap-2">
        {FLOW.map((step, index) => {
          const active = index === at
          return (
            <li key={step.path} className="flex min-w-0 items-center gap-1 md:gap-2">
              {index > 0 && <ChevronRight size={14} className="shrink-0 text-stone-400" aria-hidden="true" />}
              <button
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => navigate(step.path)}
                className={`flex items-center gap-1.5 rounded-md px-1 py-1.5 text-sm md:px-2 md:py-2 ${active ? 'font-semibold text-stone-950' : 'text-stone-600 hover:text-stone-950'}`}
              >
                <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? 'bg-tape text-stone-950' : index < at ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-700'}`}>{index + 1}</span>
                {/* Na uskom telefonu ime stoji samo uz trenutni korak, ostali su brojevi. */}
                <span className={active ? '' : 'max-[430px]:sr-only'}>{step.name}</span>
                <span className="hidden font-normal text-stone-500 lg:inline">{step.hint}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {next && (
        <button type="button" onClick={() => navigate(next.path)} className="hidden shrink-0 items-center gap-0.5 rounded-md px-2 py-2 text-sm font-semibold text-stone-950 hover:bg-stone-100 sm:flex">
          Dalje: {next.name.toLowerCase()}
          <ChevronRight size={16} />
        </button>
      )}
    </nav>
  )
}
