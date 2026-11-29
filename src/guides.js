// Vodiči za pretraživače i stranice po gradovima. Tekst je u pages/GuidePage.jsx.
// reviewed: false znači da vlasnik još nije pregledao tekst: strana radi, ali ima noindex
// i nije u mapi sajta, pa je pretraživači ne prikazuju. Kad tekst pregledaš, stavi reviewed: true.

export const GUIDES = [
  {
    slug: 'koliko-kosta-montazna-garaza',
    title: 'Koliko košta montažna garaža',
    description: 'Okvirne cene montažnih garaža po veličini, šta ulazi u cenu i koji troškovi dolaze posebno. Cene se računaju iz istog cenovnika kao konfigurator.',
    reviewed: false,
  },
  {
    slug: 'lim-0-5-ili-0-7',
    title: 'Lim 0,5 ili 0,7 mm: koji izabrati',
    description: 'Razlika između tanjeg i debljeg trapeznog lima za garažu i halu: nosivost, sneg, grad, buka i cena. Šta da pitaš firmu pre nego što platiš.',
    reviewed: false,
  },
  {
    slug: 'sta-ulazi-u-cenu',
    title: 'Šta ulazi u cenu montažnog objekta',
    description: 'Materijal, montaža, ploča, prevoz, dizalica, struja i papiri: šta je obično u ponudi, a šta se doplaćuje. Kako da uporediš dve ponude.',
    reviewed: false,
  },
]

// Gradovi: lokativ je za rečenice tipa „u Novom Sadu“.
export const CITIES = [
  { slug: 'beograd', name: 'Beograd', in: 'Beogradu' },
  { slug: 'novi-sad', name: 'Novi Sad', in: 'Novom Sadu' },
  { slug: 'nis', name: 'Niš', in: 'Nišu' },
  { slug: 'kragujevac', name: 'Kragujevac', in: 'Kragujevcu' },
  { slug: 'subotica', name: 'Subotica', in: 'Subotici' },
  { slug: 'cacak', name: 'Čačak', in: 'Čačku' },
  { slug: 'kraljevo', name: 'Kraljevo', in: 'Kraljevu' },
  { slug: 'pancevo', name: 'Pančevo', in: 'Pančevu' },
  { slug: 'zrenjanin', name: 'Zrenjanin', in: 'Zrenjaninu' },
  { slug: 'sabac', name: 'Šabac', in: 'Šapcu' },
]

// Sve stranice po gradovima dele isti tekst, pa se pregledaju zajedno.
export const CITY_PAGES_REVIEWED = false

export const guidePath = (slug) => `/vodic/${slug}`
export const cityPath = (slug) => `/montazne-garaze/${slug}`

export function guideBySlug(slug) {
  return GUIDES.find((guide) => guide.slug === slug) ?? null
}

export function cityBySlug(slug) {
  return CITIES.find((city) => city.slug === slug) ?? null
}

export function publishedGuidePaths() {
  return [...GUIDES.filter((guide) => guide.reviewed).map((guide) => guidePath(guide.slug)), ...(CITY_PAGES_REVIEWED ? CITIES.map((city) => cityPath(city.slug)) : [])]
}
