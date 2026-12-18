import { navigate } from '../nav'
import { LogoMark } from './SiteHeader'
import { PRIVACY_PATH, TERMS_PATH } from '../legal'

const LINKS = [
  ['/vodici', 'Vodiči'],
  ['/galerija', 'Završeni objekti'],
  ['/dozvole', 'Dozvole'],
  ['/zanimljivo', 'Zanimljivo'],
  ['/montazne-garaze/beograd', 'Garaže po gradovima'],
  [TERMS_PATH, 'Uslovi korišćenja'],
  [PRIVACY_PATH, 'Privatnost'],
]

// Podnožje svih strana osim konfiguratora. Linkova ka portalima majstora i dobavljača nema.
export function SiteFooter() {
  return (
    <footer className="no-print mt-auto bg-stone-900 text-stone-400">
      <div className="tape h-3" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm md:px-6">
        <span className="flex items-center gap-2.5">
          <LogoMark size={24} />
          <span className="font-display text-lg font-bold text-white">Mera</span>
          <span>Montažni objekti po meri</span>
        </span>
        <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Korisno">
          {LINKS.map(([to, label]) => (
            <a key={to} href={to} onClick={(event) => { event.preventDefault(); navigate(to) }} className="hover:text-white">
              {label}
            </a>
          ))}
        </nav>
        <span>Cene su okvirne, sa PDV-om. Preseci, crteži i količine nisu projekat ni statički proračun.</span>
      </div>
    </footer>
  )
}
