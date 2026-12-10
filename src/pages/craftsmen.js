import { sceneDoors } from '../doors'

export const SKILLS = [
  { id: 'konstrukcija', name: 'Metalna konstrukcija' },
  { id: 'krov', name: 'Krovni pokrivač' },
  { id: 'oluk', name: 'Oluk' },
  { id: 'temelj', name: 'Betonska ploča' },
  { id: 'rolo', name: 'Rolo i sekcijska vrata' },
  { id: 'stolarija', name: 'Prozori, krilna i kipna vrata' },
  { id: 'struja', name: 'Struja, punjač i solar' },
  { id: 'oprema', name: 'Ventilacija' },
]

export function jobsFor(scene) {
  const jobs = [
    {
      skill: 'konstrukcija',
      title: 'Metalna konstrukcija',
      detail: 'Stubovi, venci, rogovi i pojasevi. Ne meša se sa olukom ni pločom.',
      send: true,
    },
    {
      skill: 'krov',
      title: 'Krovni pokrivač',
      detail: 'Pokrivač i sleme. Oluk ide drugim upitom.',
      send: true,
    },
  ]
  if (scene.gutters !== false) {
    jobs.push({
      skill: 'oluk',
      title: 'Oluk',
      detail: 'Uključen je u prikazu. Limari sa ovim skilom dobijaju poseban upit.',
      send: true,
    })
  }
  const finishedFloor = scene.floor && scene.floor !== 'beton'
  const onFrame = scene.structure?.base === 'frame'
  jobs.push({
    skill: 'temelj',
    title: onFrame ? 'Betonske stope i tucanik' : finishedFloor ? 'Betonska ploča i pod' : 'Betonska ploča',
    detail: onFrame
      ? 'Stope ispod stubova donjeg rama. Upit se šalje samo ako ga ovde uključiš.'
      : `${finishedFloor ? 'Ploča i završni pod idu istom majstoru. ' : ''}Ploča nije u ceni objekta, osim ako je uključena u delu Objekat. Uključi je ovde i majstor dobija upit sa materijalom za ploču.`,
    send: Boolean(onFrame || scene.structure?.slabPriced),
  })
  const doors = sceneDoors(scene)
  const industrial = doors.filter((item) => item.style === 'roller' || item.style === 'sectional')
  if (industrial.length) {
    const names = [...new Set(industrial.map((item) => (item.style === 'roller' ? 'Rolo vrata' : 'Sekcijska vrata')))]
    jobs.push({
      skill: 'rolo',
      title: names.join(' i '),
      detail: `Poseban upit monteru vrata. Cena ide po površini otvora${industrial.some((item) => item.motor) ? ', motor je uključen' : ''}.`,
      send: true,
    })
  }
  const swing = doors.some((item) => ['single', 'double', 'tilt', 'sliding'].includes(item.style))
  const joinery = (scene.windows || []).length > 0 || (scene.pedestrianDoors || []).length > 0 || swing
  if (joinery) {
    jobs.push({
      skill: 'stolarija',
      title: 'Prozori, krilna i kipna vrata',
      detail: 'Prozori i krila po površini, bočna pešačka vrata po komadu.',
      send: true,
    })
  }
  if (scene.electric?.enabled || scene.electric?.solar > 0) {
    jobs.push({
      skill: 'struja',
      title: 'Struja',
      detail: 'Instalacija, punjač i solarni paneli, koliko je uključeno. Radi električar.',
      send: true,
    })
  }
  if (scene.ventilation && scene.ventilation !== 'none') {
    jobs.push({
      skill: 'oprema',
      title: 'Ventilacija',
      detail: 'Upit se šalje samo ako ga ovde uključiš.',
      send: false,
    })
  }
  return jobs
}

export function skillName(id) {
  return SKILLS.find((entry) => entry.id === id)?.name ?? id
}
