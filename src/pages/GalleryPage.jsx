import { useState } from 'react'
import { GalleryGrid } from '../components/Gallery'
import { WorksGrid } from '../components/Works'
import { useGalleryData } from '../gallery'
import { navigate } from '../nav'
import { WORK_CATEGORIES } from '../works'

// Galerija: radovi izvođača po vrsti objekta i fotografije koje kupci šalju uz ocenu.
export function GalleryPage() {
  const data = useGalleryData()
  const [category, setCategory] = useState('all')
  const works = data?.works || []
  const items = data?.items || []
  const present = WORK_CATEGORIES.filter((entry) => works.some((item) => item.category === entry.id))
  const shown = category === 'all' ? works : works.filter((item) => item.category === category)
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <h1 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Završeni objekti</h1>
        <p className="mt-3 max-w-2xl text-stone-700">
          Radovi firmi i majstora sa Mere, po vrsti objekta, i fotografije koje kupci šalju kad ocene posao preko Mere.
        </p>
        {data === null && <p className="mt-8 text-stone-500">Učitavam fotografije…</p>}
        {data && works.length === 0 && items.length === 0 && (
          <div className="mt-8 rounded-xl bg-white p-6 ring-1 ring-stone-200">
            <p className="font-semibold text-stone-900">Još nema fotografija.</p>
            <p className="mt-1 text-sm text-stone-600">Stižu kad izvođači dodaju svoje radove i kad kupci potvrde završene poslove. Do tada pogledaj gotove modele.</p>
            <button type="button" onClick={() => navigate('/modeli')} className="mt-4 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white">
              Gotovi modeli
            </button>
          </div>
        )}
        {works.length > 0 && (
          <section className="mt-8">
            <h2 className="text-2xl font-semibold text-stone-950">Radovi izvođača</h2>
            <p className="mt-1 text-sm text-stone-600">Fotografije šalje sama firma ili majstor. Klikni ime da vidiš profil, uslove i ocene.</p>
            {present.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {[{ id: 'all', name: 'Sve' }, ...present].map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={category === entry.id}
                    onClick={() => setCategory(entry.id)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ${category === entry.id ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-300 hover:ring-stone-500'}`}
                  >
                    {entry.name}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-4">
              <WorksGrid works={shown} showTarget />
            </div>
          </section>
        )}
        {items.length > 0 && (
          <section className="mt-10">
            <h2 className="text-2xl font-semibold text-stone-950">Iz ocena kupaca</h2>
            <p className="mt-1 text-sm text-stone-600">Svaka je od objekta koji je kupac potvrdio kao završen preko Mere, uz ime izvođača.</p>
            <div className="mt-4">
              <GalleryGrid items={items} />
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
