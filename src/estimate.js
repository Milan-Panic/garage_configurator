import { sceneDoors, sideRoom } from './doors'
import { CANOPY_FREE_AREA, LIGHT_FIXTURES, canopySpan, isOpenType } from './buildings'
import { CANOPY_STANDARD, canopyFrame, heavierThan } from './canopy'
import { findCollisions } from './collide'
import { electricLayout, taskSpots } from './electric'
import { FLOOR_LEVEL, LIGHT_STRUCTURE, ROOF_OVERHANG } from './config'
import { wallFrame } from './layout'
import { FLOOR_FINISHES, FRAME_COLORS, ROOF_MATERIALS, WALL_MATERIALS, findMaterial } from './materials'
import { roofGeometry, roofMetrics } from './roof'
import { roomBlocksOpening, roomBox, roomKind } from './rooms'
import { placeName, snowSource } from './site'
import { DEFAULT_STRUCTURE, ENGINEERING_MIN_AREA, frameOnly, profileKg, protectionOf, slabPriced, systemOf } from './systems'
import { wallSheets } from './sheets'
import { skylightLayout } from './skylights'
import { POST_SPACING, TRUSS_SPAN_LIMIT, profileSet, segmentLength, structureFrame } from './structure'

const SHEET_WASTE = 1.08
const HINGE_LIMIT = 2
const OSB_SHEET = 2.5 * 1.25
const SOLAR_PANEL_KW = 0.45
const SOLAR_PANEL_AREA = 2
const SOLAR_FREE_KW = 10.8

export function hingeCount(leafHeight) {
  return leafHeight > HINGE_LIMIT ? 3 : 2
}

const FRAME_SECTIONS = new Set(['Konstrukcija', 'Temelj', 'Projekat', 'Galerija'])

export function buildEstimate(scene) {
  const { dimensions, roof, door, windows = [] } = scene
  const geometry = roofGeometry(dimensions, roof)
  const metrics = roofMetrics(dimensions, roof)
  const lines = []
  const notes = []
  const warnings = []

  const frame = structureFrame(scene)
  const profiles = profileSet(dimensions, frame)
  const sizing = frame.sizing
  const lengthsOf = (segments) => segments.map(segmentLength)
  const section = profiles.post
  // Ugao reza je otklon od ravnog reza, kako se podešava na testeri.
  const pitch = geometry.radians ? (geometry.radians * 180) / Math.PI : 0
  const plumb = (segments) => segments.map((segment) => [inclination(segment), inclination(segment)])
  const against = (segments, reference) => segments.map((segment) => {
    const angle = 90 - angleBetween(segment, reference(segment))
    return [angle, angle]
  })
  // Dupli C je dva komada istog profila, pa se seče dvaput.
  const twice = (profile, list) => (profile.pieces > 1 ? list.flatMap((entry) => [entry, entry]) : list)
  // Stub je dole ravan, a gore prati nagib krova.
  const mainPosts = sizing.gablePost ? frame.posts.filter((post) => post.frameColumn) : frame.posts
  pushCuts(lines, 'Konstrukcija', `${sizing.portal ? 'Stubovi ramova' : 'Stubovi'}, ${section.name}`, twice(section, mainPosts.map((post) => post.height)), section.priceId, twice(section, mainPosts.map(() => [0, pitch])))
  if (sizing.gablePost) {
    const gable = sizing.gablePost.profile
    const gablePosts = frame.posts.filter((post) => !post.frameColumn)
    pushCuts(lines, 'Konstrukcija', `Zabatni stubovi i dovratnici, ${gable.name}`, twice(gable, gablePosts.map((post) => post.height)), gable.priceId, twice(gable, gablePosts.map(() => [0, pitch])))
    if (!sizing.gablePost.ok) warnings.push(`Zabatni stub ${gable.name} ne nosi vetar na visini od ${fmt(sizing.gablePost.height)} m (${Math.round(sizing.gablePost.use * 100)}%). Treba ga zameniti stubom rama ili dodati stub između.`)
  }
  notes.push(
    `${sizing.portal ? `Portalni ramovi stoje na ${fmt(sizing.frameSpacing)} m, i na zabatima, pa krajnji ram može da primi produženje objekta.` : sizing.framed ? `Sistem sa okvirima: na zidovima na koje naležu rešetke stub stoji samo ispod svakog okvira, na najviše ${fmt(sizing.frameSpacing)} m, a na zabatima na najviše ${POST_SPACING.toFixed(1).replace('.', ',')} m.` : `Stubovi idu na uglove i na svakih najviše ${POST_SPACING.toFixed(1).replace('.', ',')} m.`} Uz vrata stoje dovratnici, a stub koji bi pao u prozor pomeren je uz njegovu ivicu. Presek stuba je izabran po krovu koji nosi i vetru na zidu, sa izvijanjem: ${section.name}, iskorišćen ${Math.round(sizing.post.use * 100)}% (merodavan ${sizing.post.label === 'vetar' ? 'vetar' : 'sneg'}). Ovo nije statički proračun.`,
  )

  const plates = plateLengths(dimensions, metrics)
  const slopingWalls = metrics.roof.kind !== 'mono' ? [] : metrics.roof.fall === 'front' || metrics.roof.fall === 'back' ? ['left', 'right'] : ['front', 'back']
  const plateEnds = ['front', 'back', 'left', 'right'].map((id) => (slopingWalls.includes(id) ? [pitch, pitch] : [0, 0]))
  pushCuts(lines, 'Konstrukcija', `Venci, ${profiles.plate.name}`, plates, profiles.plate.priceId, plateEnds)
  const girts = []
  for (let row = 0; row < frame.girtRows; row += 1) girts.push(dimensions.width, dimensions.width, dimensions.length, dimensions.length)
  if (girts.length) pushCuts(lines, 'Konstrukcija', `Zidni pojasevi (blinderi), ${profiles.girt.name}`, girts, profiles.girt.priceId)
  if (frame.headers.length) {
    pushCuts(lines, 'Konstrukcija', `Nadvratnici, ${profiles.header.name}`, lengthsOf(frame.headers), profiles.header.priceId)
  }

  if (sizing.cantilever) {
    const reach = sizing.cantilever
    pushCuts(lines, 'Konstrukcija', `Konzolni nosači, ${profiles.rafter.name}`, lengthsOf(frame.rafters), profiles.rafter.priceId, plumb(frame.rafters))
    pushCuts(lines, 'Konstrukcija', `Rožnjače, ${profiles.purlin.name}`, lengthsOf(frame.purlins), profiles.purlin.priceId)
    notes.push(
      `Konzolna nadstrešnica: stubovi ${profiles.post.name} stoje samo na jednoj strani, na ${fmt(reach.spacing)} m, a nosači ${profiles.rafter.name} su prepušteni ${fmt(Math.round(reach.reach * 100) / 100)} m bez stubova na drugoj strani, pa se vrata auta slobodno otvaraju. Moment u korenu konzole je oko ${fmt(Math.round(reach.moment * 10) / 10)} kNm po stubu; nosač je kruto zavaren ili zašrafljen pločom za stub, a stub uklješten u temelj.`,
    )
    if (reach.reach > 3.5) warnings.push(`Konzola od ${fmt(Math.round(reach.reach * 100) / 100)} m je duga. Do oko 3,5 m radi bez problema; preko toga stubove pomeri ka sredini ili traži statičara.`)
  } else if (sizing.portal) {
    const rafterProfile = profiles.rafter
    pushCuts(lines, 'Konstrukcija', `Rogovi ramova, ${rafterProfile.name}`, twice(rafterProfile, lengthsOf(frame.rafters)), rafterProfile.priceId, twice(rafterProfile, plumb(frame.rafters)))
    if (sizing.haunch) pushCuts(lines, 'Konstrukcija', `Vute u uglovima ramova, ${rafterProfile.name}`, twice(rafterProfile, Array(sizing.haunch.count).fill(sizing.haunch.length)), rafterProfile.priceId)
    pushCuts(lines, 'Konstrukcija', `Rožnjače, ${profiles.purlin.name}`, lengthsOf(frame.purlins), profiles.purlin.priceId)
    const corner = sizing.portalFrame
    notes.push(
      `Stub i rog su kruto spojeni u uglu, pa ram nema zategu ni rešetku i prostor je slobodan do krova. Moment u uglu je oko ${fmt(corner.rafter.corner)} kNm; ${rafterProfile.name} je iskorišćen ${Math.round(corner.rafter.use * 100)}%, a stub ${profiles.post.name} ${Math.round(corner.column.use * 100)}% (sa izvijanjem rama koji se ljulja). Rožnjače ${profiles.purlin.name} su na najviše ${fmt(sizing.purlinMax)} m.`,
    )
  } else if (frame.truss) {
    const bottom = frame.chords.length ? frame.chords : frame.ties
    const fill = [...frame.webs, ...frame.kings]
    // Ispuna naleže na pojas: kod paralelnih pojaseva na gornji, kod dve vode na zategu.
    const chordOf = () => (roof.kind === 'duo' ? frame.ties[0] : frame.rafters[0])
    pushCuts(lines, 'Konstrukcija', `Rešetkasti nosači, gornji pojas, ${profiles.rafter.name}`, lengthsOf(frame.rafters), profiles.rafter.priceId, plumb(frame.rafters))
    pushCuts(lines, 'Konstrukcija', `Rešetkasti nosači, donji pojas, ${profiles.tie.name}`, lengthsOf(bottom), profiles.tie.priceId, plumb(bottom))
    pushCuts(lines, 'Konstrukcija', `Rešetkasti nosači, ispuna, ${profiles.web.name}`, lengthsOf(fill), profiles.web.priceId, chordOf() ? against(fill, chordOf) : undefined)
    pushCuts(lines, 'Konstrukcija', `Rožnjače, ${profiles.purlin.name}`, lengthsOf(frame.purlins), profiles.purlin.priceId)
    notes.push(
      sizing.framed
        ? `Rešetka i dva stuba čine okvir; okviri stoje na ${fmt(sizing.spacing)} m. Rožnjače ${profiles.purlin.name} premošćuju ceo razmak okvira i naležu u čvorove rešetke, pa pojas radi samo na pritisak. Rešetka se vari u radionici i donosi u komadu, a na stubove se vezuje zavrtnjima.`
        : `Rešetkasti nosači stoje na ${fmt(sizing.spacing)} m, visine ${fmt(frame.trussDepth)} m, a lim nose rožnjače. Rešetka se vari u radionici i donosi u komadu.`,
    )
    if (roof.kind !== 'duo') notes.push(`Donji pojas rešetke je ${fmt(frame.trussDepth)} m ispod krova, pa je toliko manja slobodna visina ispod nosača.`)
  } else if (frame.purlins.length === 0) {
    pushCuts(lines, 'Konstrukcija', `Krovni nosači, ${profiles.rafter.name}`, lengthsOf(frame.rafters), profiles.rafter.priceId, plumb(frame.rafters))
    notes.push('Krovni nosači idu preko kraćeg raspona na najviše 1,2 m i sami nose lim, bez rožnjača.')
  } else {
    pushCuts(lines, 'Konstrukcija', `Rogovi, ${profiles.rafter.name}`, lengthsOf(frame.rafters), profiles.rafter.priceId, plumb(frame.rafters))
    pushCuts(lines, 'Konstrukcija', `Rožnjače, ${profiles.purlin.name}`, lengthsOf(frame.purlins), profiles.purlin.priceId)
    notes.push('Rogovi su na najviše 1,2 m, rožnjače na najviše 0,9 m po kosini.')
  }
  if (!frame.truss && frame.ties.length) {
    pushCuts(lines, 'Konstrukcija', `Zatege vezača, ${profiles.tie.name}`, lengthsOf([...frame.ties, ...frame.kings]), profiles.tie.priceId)
    notes.push('Kod dve vode svaki par rogova ima zategu u visini venca, da krov ne gura zidove u stranu.')
  }
  const wallBraces = frame.braces.filter((brace) => brace.kind === 'zid')
  const roofBraces = frame.braces.filter((brace) => brace.kind === 'krov')
  // Zidna dijagonala naleže na stubove, krovna na nosače između kojih stoji.
  const rafterOf = (brace) => frame.rafters.find((rafter) => Math.hypot(rafter.a[0] - brace.a[0], rafter.a[1] - brace.a[1], rafter.a[2] - brace.a[2]) < 0.01) ?? frame.rafters[0]
  const crossed = wallBraces.some((brace) => brace.pair)
  if (wallBraces.length) pushCuts(lines, 'Konstrukcija', `${crossed ? 'Zidna ukrućenja u krst (X)' : 'Zidna ukrućenja (dijagonale)'}, ${profiles.brace.name}`, lengthsOf(wallBraces), profiles.brace.priceId, plumb(wallBraces))
  if (crossed) notes.push('Zidovi su ukrućeni krstom (X): u svakom ukrućenom polju dve dijagonale. Za vetar iz jednog smera radi samo ona koja je zategnuta, pa nijedna ne mora da nosi pritisak. Dijagonale se u preseku spajaju pločicom.')
  else if (scene.site?.wind === 'exposed') notes.push('Lokacija je izložena vetru. Ukrućenje u krst (X) je sigurnije od jedne dijagonale; bira se u delu Konstrukcija.')
  if (roofBraces.length) pushCuts(lines, 'Konstrukcija', `Krovni spregovi (dijagonale), ${profiles.brace.name}`, lengthsOf(roofBraces), profiles.brace.priceId, against(roofBraces, rafterOf))
  if (frame.middle && sizing.middle) pushMiddleRow(lines, notes, warnings, scene, frame, sizing, lengthsOf)
  if (frame.sills.length) {
    pushCuts(lines, 'Konstrukcija', `Donji ram, grede na tlu, ${frame.sillProfile.name}`, lengthsOf(frame.sills), frame.sillProfile.priceId)
    notes.push(`Objekat stoji na čeličnom donjem ramu: obodne grede i ${frame.sills.length - 4} poprečne ispod stubova, zavarene u jedan ram (${frame.sillProfile.name}). Ram leži na ${frame.footings.length} betonskih stopa, pa nema betonske ploče. Presek grede i dubinu stope potvrđuje statičar.`)
  }
  notes.push('Dijagonale idu u krajnja polja svakog zida i u krajnja polja krova. One nose vetar; bez njih se skelet ljulja i oslanja samo na lim.')
  if (frame.trussEnd) {
    const below = Math.round(frame.trussEnd * 100)
    notes.push(`Rešetke su trapezne: nad osloncem imaju ${below} cm visine, pa donji pojas visi ${below} cm ispod venca. Pojasevi su zato lakši nego kod trougaone rešetke.`)
    const clear = dimensions.height - frame.trussEnd
    if (sceneDoors(scene).some((door) => door.style === 'sectional' && door.height + 0.25 > clear)) warnings.push(`Šine sekcijskih vrata idu ispod rešetki, a donji pojas je na ${fmt(Math.round(clear * 100) / 100)} m. Spusti vrata ili podigni zid.`)
  }
  const knees = frame.braces.filter((brace) => brace.kind === 'kosnik')
  if (knees.length) {
    pushCuts(lines, 'Konstrukcija', `Kosnici u uglovima otvora, ${profiles.brace.name}`, lengthsOf(knees), profiles.brace.priceId)
    const names = frame.stiffened.map((id) => wallFrame(id, dimensions).label.toLowerCase()).join(', ')
    notes.push(`Na zidu bez mesta za dijagonalu (${names}) dovratnici i nadvratnik, ili venac iznad otvorene strane, zavaruju se kruto u ram, a ${knees.length} kosnika u gornjim uglovima otvora ga ukrućuju. Spojeve i presek okvira potvrđuje statičar.`)
  }
  if (frame.unbraced.length) {
    const names = frame.unbraced.map((id) => wallFrame(id, dimensions).label.toLowerCase()).join(', ')
    warnings.push(`Nema slobodnog polja za dijagonalu: ${names}. Otvori zauzimaju ceo zid, pa tu treba krut ram oko vrata ili uži otvor.`)
  }
  if (door.style !== 'none' && door.width > 3 && frame.bearing.includes(door.wall)) {
    warnings.push(`Krovni nosači naležu na zid sa vratima, pa nadvratnik od ${fmt(door.width)} m nosi i krov. Treba jači nadvratnik od onog u računici ili vrata na zabatnom zidu.`)
  }
  const used = Math.round((frame.truss ? sizing.chord.use : sizing.rafter.use) * 100)
  notes.push(
    `Opterećenje: sneg ${fmt(sizing.snow)} kN/m² (${placeName(scene.site)}, ${scene.site?.altitude ?? 117} m n.v., ${snowSource(scene.site)}) i ${fmt(sizing.areaLoad - sizing.snow)} kN/m² sopstvene težine. Nosač na ${fmt(sizing.spacing)} m nosi ${fmt(sizing.load)} kN/m preko ${fmt(sizing.span)} m, pa je ${profiles.rafter.name} iskorišćen ${used}%.`,
  )
  if (frame.truss) {
    notes.push(
      `Gornji pojas rešetke nosi silu od ${fmt(sizing.chord.force)} kN i savijanje od rožnjača između čvorova (polje ${fmt(sizing.chord.panel)} m). Sa izvijanjem je ${profiles.rafter.name} iskorišćen ${used}%.`,
    )
  }
  notes.push(
    `Venac je greda između stubova na zidu na koji naležu nosači: polje ${fmt(sizing.plate.span)} m, ${profiles.plate.name} iskorišćen ${Math.round(sizing.plate.use * 100)}%.`,
  )
  if (sizing.outOfRange) {
    warnings.push(`Sneg od ${fmt(sizing.snow)} kN/m² je preko onoga što ova računica pokriva. Za ovu lokaciju konstrukciju mora da odredi statičar, a cena konstrukcije je samo gruba.`)
  } else if (!sizing.mainOk) {
    warnings.push(
      sizing.portal
        ? `Ram premošćuje ${fmt(sizing.span)} m pod snegom od ${fmt(sizing.snow)} kN/m², a ni najjači par roga i stuba iz kataloga ne prolazi (${Math.round(sizing.portalFrame.use * 100)}%). Smanji razmak ramova ili izaberi jači sistem.`
        : frame.truss
        ? `Rešetka premošćuje ${fmt(sizing.span)} m pod snegom od ${fmt(sizing.snow)} kN/m², a gornji pojas je i u najjačem profilu iskorišćen ${used}% ili je raspon preko ${TRUSS_SPAN_LIMIT} m. Konstrukciju mora da odredi statičar.`
        : `Krovni nosač premošćuje ${fmt(sizing.span)} m pod snegom od ${fmt(sizing.snow)} kN/m², a najjači kutijasti profil je iskorišćen ${used}%. Uključi rešetkasti nosač u delu Objekat, pod Krov.`,
    )
  }
  if (!sizing.plate.ok) {
    warnings.push(`Venac nosi krov preko polja od ${fmt(sizing.plate.span)} m, a ni ${profiles.plate.name} nije dovoljna (${Math.round(sizing.plate.use * 100)}%). Široka vrata premesti na zabatni zid, smanji ih ili traži od statičara ojačan ram oko otvora.`)
  }
  if (sizing.purlin && !sizing.purlin.ok) {
    warnings.push(`Rožnjače preko ${fmt(sizing.purlin.span)} m ni u profilu ${profiles.purlin.name} ne nose ovaj ${sizing.purlin.uplift ? 'vetar' : 'sneg'} (${Math.round(sizing.purlin.use * 100)}%). Konstrukciju mora da odredi statičar.`)
  }
  if (sizing.purlin?.uplift) notes.push('Na ovoj lokaciji vetar diže krov jače nego što ga sneg pritiska, pa su rožnjače izabrane po vetru. Zavrtnji rožnjača moraju da drže i na izvlačenje.')
  if (!sizing.post.ok) warnings.push(`Ni stub ${profiles.post.name} ne nosi krov i vetar na visini od ${fmt(sizing.post.height)} m (${Math.round(sizing.post.use * 100)}%). Konstrukciju mora da odredi statičar.`)
  if (!sizing.girt.ok) warnings.push(`Rigle preko ${fmt(sizing.girt.span)} m ne nose vetar ni u profilu ${profiles.girt.name}. Široki otvori traže ram oko otvora, koji određuje statičar.`)
  if (sizing.brace && !sizing.brace.ok) warnings.push(`Dijagonale u zidu primaju ${fmt(sizing.brace.force)} kN od vetra, više nego što ${profiles.brace.name} nosi. Treba više polja sa dijagonalom ili statičar.`)
  if (sizing.anchor.force > 0) {
    const text = `Vetar diže krov: svaki stub vuče sidro silom do oko ${fmt(sizing.anchor.force)} kN (sa faktorima), a ${sizing.anchor.label} nose okvirno ${fmt(sizing.anchor.capacity)} kN.`
    if (sizing.anchor.ok) notes.push(`${text} Ankeri se ugrađuju u ploču od bar 15 cm, ne u estrih.`)
    else warnings.push(`${text} To nije dovoljno: treba jači ankeri ili temelj ispod stubova, po proračunu statičara.`)
  }
  if (sizing.wind >= 0.9) notes.push('Izložena lokacija: dodato je po jedno polje sa dijagonalom u zidovima i krovu, a stubovi, rigle i rožnjače su provereni na jači vetar.')
  notes.push(
    `Opterećenja: sopstvena težina krova ${fmt(sizing.loads.g)} kN/m² (pokrivač ${fmt(sizing.loads.dead.cover)}, nosači ${fmt(sizing.loads.dead.frame)}${sizing.loads.dead.lining ? `, unutrašnja obloga ${fmt(sizing.loads.dead.lining)}` : ''}${sizing.loads.dead.solar ? `, solarni paneli ${fmt(sizing.loads.dead.solar)}` : ''}), vetar ${fmt(sizing.wind)} kN/m². Napon se proverava sa faktorima 1,35 za težinu i 1,5 za sneg i vetar, do granice čelika S235; ugib bez faktora, do L/200.`,
  )

  if (dimensions.width > LIGHT_STRUCTURE.width || dimensions.length > LIGHT_STRUCTURE.length || dimensions.height > LIGHT_STRUCTURE.height) {
    // Portalni ramovi se proveravaju za ceo raspon sistema, ali objekat te veličine i dalje traži projekat.
    warnings.push(
      systemOf(scene.structure).family === 'portal'
        ? 'Ramovi su grubo provereni za ove mere, ali objekat ove veličine mora da ima projekat konstrukcije sa statičkim proračunom. Do projekta je cena konstrukcije procena.'
        : `Preseci u računici važe do ${LIGHT_STRUCTURE.width} × ${LIGHT_STRUCTURE.length} m i visine ${String(LIGHT_STRUCTURE.height).replace('.', ',')} m. Za ove mere statičar mora da odredi konstrukciju, pa je cena konstrukcije samo gruba.`,
    )
  }

  pushProtection(lines, notes, warnings, scene, sizing)

  // Nadstrešnica nema zidnu oblogu ni izolaciju, samo skelet i krov.
  const open = isOpenType(scene.buildingType)
  const wallNet = open ? 0 : pushWallCover(lines, notes, scene, geometry)
  pushRoofCover(lines, notes, warnings, scene, metrics)
  if (!open) pushInsulation(lines, notes, scene, wallNet, metrics)
  else notes.push('Nadstrešnica je otvorena sa svih strana: napred i pozadi venac premošćuje celu širinu, a dijagonale stoje u bočnim stranama. Poprečnu krutost daju kruti spojevi stuba i venca ili kosnici u uglovima, što potvrđuje statičar.')
  if (scene.gutters !== false) pushDrainage(lines, dimensions, metrics)
  if (sizing.cantilever) {
    // Konzolni stub drži moment, pa svaki traži svoju veliku stopu, i uz ploču.
    const count = frame.posts.length
    const volume = Math.round(count * 0.8 * 0.8 * 1.0 * 100) / 100
    lines.push(line('Temelj', 'Temeljne stope za konzolne stubove 80 × 80 × 100 cm', count, 'kom', `${fmt(volume)} m³ betona, sa armaturom i ankerima za ploču stuba`))
    lines.push(line('Temelj', 'Cement 50 kg', Math.ceil((volume * 300) / 50), 'vreća', 'oko 300 kg cementa po m³ betona', { priceId: 'cement-bag' }))
    lines.push(line('Temelj', 'Šljunak', Math.round(volume * 0.8 * 100) / 100, 'm³', 'oko 0,8 m³ po m³ betona', { priceId: 'gravel-m3' }))
    lines.push(line('Temelj', 'Pesak', Math.round(volume * 0.45 * 100) / 100, 'm³', 'oko 0,45 m³ po m³ betona', { priceId: 'sand-m3' }))
    lines.push(line('Temelj', 'Armatura za stope', Math.round(count * 25), 'kg', 'oko 25 kg po stopi', { priceId: 'rebar-kg' }))
    notes.push('Konzolni stub ne sme samo da se ankeriše u ploču: stoji u temeljnoj stopi oko 80 × 80 × 100 cm koja prima moment. Stope su zato uvek u ceni, i kad ploča nije.')
  }
  if (frame.footings.length) {
    pushFootings(lines, frame.footings.length, dimensions)
    if (scene.floor && scene.floor !== 'beton') warnings.push('Završni pod traži betonsku ploču. Uz donji ram pod je tucanik ili daske na ramu, pa izabrani pod nije uračunat.')
    notes.push(`Greda donjeg rama prolazi i ispred vrata i ostaje kao prag od oko ${Math.round((frame.sillProfile?.h ?? 0.12) * 100)} cm. Tucanik se nasipa do vrha grede, ili se ram ispod ulaza ukopa, da auto lako prelazi.`)
    notes.push('Objekat na donjem ramu može da se rastavi i premesti. Da li to menja potrebu za rešenjem u opštini zavisi od opštine; vidi Vodič za dozvole.')
  } else {
    if (slabPriced(scene.structure)) pushFoundation(lines, dimensions)
    if (frame.middle) pushMiddleFootings(lines, frame.middle.posts.length)
    else notes.push('Betonska ploča nije u ceni. Uključi je u delu Objekat ako hoćeš da se računa, ili u upitu majstoru.')
    pushFloor(lines, dimensions, scene.floor)
  }
  sceneDoors(scene).forEach((item, index) => {
    const start = lines.length
    pushDoor(lines, notes, warnings, dimensions, item)
    if (index === 0) return
    // Dodatna vrata: u opisu stavke piše koja su i na kom zidu.
    const wallName = wallFrame(item.wall, dimensions).label.toLowerCase()
    for (let i = start; i < lines.length; i += 1) {
      const detail = lines[i].detail || ''
      const tag = detail.includes(wallName) ? `vrata ${index + 1}` : `vrata ${index + 1}, ${wallName}`
      lines[i].detail = detail ? `${tag}; ${detail}` : tag
    }
  })
  doorOverlaps(scene).forEach((label) => warnings.push(`Vrata se preklapaju na zidu: ${label}. Pomeri ih ili suzi.`))
  // Ista napomena od više vrata istog tipa piše se jednom.
  notes.splice(0, notes.length, ...new Set(notes))
  warnings.splice(0, warnings.length, ...new Set(warnings))
  pushWindows(lines, windows)
  pushPedestrian(lines, scene.pedestrianDoors || [])
  pushSkylights(lines, notes, warnings, scene)
  pushRooms(lines, notes, warnings, scene)
  pushLofts(lines, notes, warnings, scene, geometry)
  pushFasteners(lines, wallNet + metrics.area, frame.posts.length + (frame.middle?.posts.length ?? 0))
  pushElectric(lines, notes, warnings, scene)
  pushSolar(lines, warnings, scene, metrics)
  pushCanopy(lines, warnings, scene)
  pushVentilation(lines, notes, warnings, scene)
  pushEquipmentNotes(notes, warnings, scene)
  const clashes = findCollisions(scene).size
  if (clashes) warnings.push(`${clashes} ${clashes === 1 ? 'predmet stoji' : 'predmeta stoje'} jedan u drugom ili u pregradi. U prikazu su crveni; razmakni ih.`)

  notes.push('Betonska ploča, oluk i vrata su posebni poslovi. Količine nisu statički proračun, a cene na strani Cene su orijentacione.')
  // Samo konstrukcija: ostaju čelik, temelj i projekat, a lim, vrata i oprema izlaze.
  if (frameOnly(scene)) {
    const kept = lines.filter((entry) => FRAME_SECTIONS.has(entry.section) || entry.priceId === 'anchor')
    lines.splice(0, lines.length, ...kept)
    notes.unshift('Ponuda je samo za konstrukciju: stubovi, venci, zidni pojasevi (blinderi), rešetke i rožnjače, sa zaštitom i ankerima. Lim ili paneli, vrata, oluk i oprema nisu u ceni; objekat oblažeš sam ili kod drugog majstora.')
  }
  const tagged = applyUnits(lines, notes, scene).map((entry) => ({ ...entry, skill: entry.skill || skillFor(entry) }))
  const segments = {}
  tagged.forEach((entry) => {
    if (!segments[entry.skill]) segments[entry.skill] = []
    segments[entry.skill].push(entry)
  })
  return { lines: tagged, notes, warnings, segments, sizing, profiles }
}

// Zaštita čelika po kg i projekat konstrukcije po m² osnove.
function pushProtection(lines, notes, warnings, scene, sizing) {
  const structure = scene.structure ?? DEFAULT_STRUCTURE
  const kg = profileKg(lines.filter((entry) => entry.section === 'Konstrukcija'))
  // Pocinkovani Z i C profili dolaze zaštićeni iz fabrike, pa se ne farbaju ni cinkuju.
  const coated = profileKg(lines.filter((entry) => entry.section === 'Konstrukcija' && !/^[zc]-/.test(entry.priceId || '')))
  const protection = protectionOf(structure)
  const system = systemOf(structure)
  if (coated > 0 && protection.priceId) {
    lines.push(line('Konstrukcija', protection.item, Math.round(coated), 'kg', `oko ${Math.round(coated)} kg profila${coated < kg ? ', bez pocinkovanih Z profila' : ''}`, { priceId: protection.priceId }))
  }
  if (protection.id === 'paint') notes.push('Konstrukcija je zaštićena bojom. Ogrebotine posle montaže treba odmah popraviti, a boju obnavljati na 5–10 godina.')
  else if (protection.id === 'factory') notes.push('Profili su fabrički pocinkovani (Z275) i ne treba ih farbati. Na gradilištu se ne vare; rupe se buše pre cinkovanja ili se ivice posle bušenja premažu cink-sprejem.')
  else notes.push(`${protection.name}: delovi se cinkuju u radionici posle varenja, pa se na gradilištu spajaju zavrtnjima. Rešetke se cinkuju u komadu, ako staju u kadu cinkare.`)
  if ((protection.id === 'hdg' || protection.id === 'duplex') && (sizing.memberSpan ?? sizing.span) > 12) warnings.push('Nosač duži od 12 m možda ne staje u kadu cinkare. Proveri dužinu kade ili podeli nosač na dva dela sa spojem na zavrtnje.')
  if (kg > 0 && structure.fabrication) {
    lines.push(line('Konstrukcija', `Izrada i montaža konstrukcije (${system.name})`, Math.round(kg), 'kg', `oko ${Math.round(kg)} kg profila`, { priceId: system.fabricationId }))
    notes.push('Izrada i montaža konstrukcije računa se po kilogramu čelika, a cena zavisi od sistema: zavarene rešetke traže najviše rada, a pocinkovani sistem na zavrtnje najmanje. Uključeni su spojna sredstva, transport i montaža, ne i autodizalica za hale.')
  }

  const area = scene.dimensions.width * scene.dimensions.length * (scene.units || 1)
  if (structure.engineering) {
    const billed = Math.max(area, ENGINEERING_MIN_AREA)
    lines.push(
      line('Projekat', 'Projekat konstrukcije sa statičkim proračunom', round1(billed), 'm²', area < ENGINEERING_MIN_AREA ? `najmanje ${ENGINEERING_MIN_AREA} m², objekat ima ${fmt(area)} m²` : 'po m² osnove', {
        priceId: 'engineering-m2',
        once: true,
        skill: 'konstrukcija',
      }),
    )
    notes.push('Projekat konstrukcije radi i potpisuje licencirani statičar (licenca 310 ili 311). On potvrđuje ili menja preseke iz ove računice i daje crteže za izradu i dokumentaciju za IDP ili PGD.')
  } else {
    notes.push('Preseci su iz grube provere u aplikaciji. Za rešenje iz člana 145 ili građevinsku dozvolu treba projekat konstrukcije sa statičkim proračunom; možeš ga uključiti u delu Objekat, pod Sistem konstrukcije.')
  }
}

function pushSkylights(lines, notes, warnings, scene) {
  const layout = skylightLayout(scene.dimensions, scene.roof, scene.skylights)
  if (layout.items.length === 0) return
  if (layout.kind === 'kupola') {
    lines.push(line('Krov', 'Svetlosna kupola 1 × 1 m', layout.items.length, 'kom', 'sa podnožjem i opšivkom', { priceId: 'skylight-dome', once: true }))
  } else {
    lines.push(line('Krov', 'Svetlosna traka', round1(layout.area), 'm²', `${layout.items.length} traka širine do 1 m, niz krov`, { priceId: 'skylight-strip-m2', once: true }))
  }
  notes.push('Krovni prozori staju između nosača. Oko svakog ide izmena u rožnjačama i opšivka, što radi limar.')
  if (scene.roof.kind === 'flat') warnings.push('Krovni prozor na ravnom krovu je najčešće mesto prokišnjavanja. Traži podignuto podnožje od bar 15 cm.')
  if ((scene.electric?.solar || 0) > 0) notes.push('Solarni paneli i krovni prozori dele isti krov. Raspored panela u prikazu ne zaobilazi prozore.')
}

// Galerija iznad prostorije: nosači na 50 cm, OSB, ograda i stepenice.
function pushLofts(lines, notes, warnings, scene, geometry) {
  const lofts = (scene.rooms || []).filter((room) => room.loft)
  if (lofts.length === 0) return
  const joists = []
  let deck = 0
  let railing = 0
  lofts.forEach((room) => {
    const box = roomBox(room, scene.dimensions)
    const count = Math.ceil(room.width / 0.5) + 1
    for (let index = 0; index < count; index += 1) joists.push(room.depth)
    deck += room.width * room.depth
    railing += room.width + room.depth
    const clear = geometry.underside(box.centerX, box.centerZ) - (box.floor + box.height + 0.15)
    if (clear < 1.2) warnings.push(`Iznad prostorije „${roomKind(room.kind).name}” ostaje samo ${fmt(Math.max(0, clear))} m do krova. Galerija tu nema smisla; podigni zidove ili izaberi krov sa nagibom.`)
    else if (clear < 1.9) notes.push(`Galerija iznad prostorije „${roomKind(room.kind).name}” ima ${fmt(clear)} m visine, pa služi za odlaganje, ne za boravak.`)
  })
  pushCuts(lines, 'Galerija', 'Nosači poda galerije, kutija 80×40×2', joists, 'box-80x40x2')
  lines.push(line('Galerija', 'OSB 22 mm, pod galerije', Math.ceil((deck * 1.08) / OSB_SHEET), 'ploča', `${fmt(deck)} m², ploča 2,50 × 1,25 m`, { priceId: 'osb22-sheet', once: true, skill: 'konstrukcija' }))
  lines.push(line('Galerija', 'Ograda galerije, visine 1,0 m', roundCut(railing), 'm', 'na otvorenim stranama', { priceId: 'railing-m', once: true, skill: 'konstrukcija' }))
  lines.push(line('Galerija', 'Stepenice za galeriju', lofts.length, 'kom', 'čelične, strme, sa rukohvatom', { priceId: 'loft-stairs', once: true, skill: 'konstrukcija' }))
  notes.push('Pod galerije je računat na oko 150 kg/m², što je odlaganje, a ne magacin. Za teret traži proračun.')
}

// Više jedinica u nizu: omotač i konstrukcija se množe, a zid između dve jedinice se oblaže jednom.
function applyUnits(lines, notes, scene) {
  const units = scene.units || 1
  if (units <= 1) return lines
  const SHELL = new Set(['Konstrukcija', 'Zidovi', 'Krov', 'Izolacija', 'Oluk', 'Temelj', 'Pod', 'Vrata', 'Stolarija', 'Spojni materijal'])
  const { width, length, height } = scene.dimensions
  const perimeter = (width + length) * 2 * height
  const wallFactor = (units * perimeter - (units - 1) * length * height) / perimeter
  notes.push(`Niz od ${units} jedinica: konstrukcija, krov, ploča i otvori su pomnoženi sa ${units}. Zid između dve jedinice oblaže se samo jednom. Struja, prostorije i dodaci važe za ceo niz.`)
  return lines.map((entry) => {
    if (!SHELL.has(entry.section) || entry.once) return entry
    const factor = entry.section === 'Zidovi' && (entry.unit === 'm²' || entry.unit === 'tabla') ? wallFactor : units
    const scale = (value) => (Number.isInteger(value) && factor === units ? value * units : Math.round(value * factor * 100) / 100)
    return {
      ...entry,
      quantity: entry.unit === 'tabla' ? Math.ceil(entry.quantity * factor) : scale(entry.quantity),
      meters: entry.meters == null ? entry.meters : Math.round(entry.meters * factor * 100) / 100,
      cuts: entry.cuts ? entry.cuts.map((cut) => ({ ...cut, count: cut.count * units })) : entry.cuts,
      detail: entry.detail ? `${units} jedinice · po jedinici: ${entry.detail}` : `${units} jedinice`,
    }
  })
}

function pushRooms(lines, notes, warnings, scene) {
  const rooms = scene.rooms || []
  if (rooms.length === 0) return
  let panel = 0
  let ceiling = 0
  rooms.forEach((room) => {
    const box = roomBox(room, scene.dimensions)
    panel += (room.width + room.depth) * box.height - box.doorWidth * box.doorHeight
    ceiling += room.width * room.depth
    if (roomBlocksOpening(room, scene.dimensions, scene.door.style === 'none' ? null : scene.door)) {
      warnings.push(`${roomKind(room.kind).name} stoji ispred glavnih vrata. Pomeri prostoriju u drugi ugao ili pomeri vrata.`)
    }
    if ((scene.pedestrianDoors || []).some((item) => roomBlocksOpening(room, scene.dimensions, item))) {
      notes.push(`Bočna vrata vode pravo u prostoriju „${roomKind(room.kind).name}”.`)
    }
  })
  const names = rooms.map((room) => `${roomKind(room.kind).name.toLowerCase()} ${fmt(room.width)} × ${fmt(room.depth)} m`).join(', ')
  lines.push(line('Prostorije', 'Pregradni sendvič panel 50 mm', round1(panel * 1.05), 'm²', names, { priceId: 'partition-m2', skill: 'konstrukcija' }))
  lines.push(line('Prostorije', 'Plafon prostorije, panel 50 mm', round1(ceiling * 1.05), 'm²', 'nosi se na pregrade i spoljne zidove', { priceId: 'partition-m2', skill: 'konstrukcija' }))
  lines.push(line('Prostorije', 'Unutrašnja vrata sa štokom', rooms.length, 'kom', '0,80 × 2,00 m', { priceId: 'interior-door', skill: 'stolarija' }))
  const toilets = rooms.filter((room) => room.kind === 'wc').length
  if (toilets) {
    lines.push(line('Prostorije', 'Sanitarni komplet', toilets, 'kompl', 'šolja, vodokotlić, lavabo i slavina', { priceId: 'wc-set', skill: 'oprema' }))
    warnings.push('WC traži dovod vode i odvod u kanalizaciju ili septičku jamu. Cevi idu u ploču, pa ih treba rešiti pre betoniranja.')
  }
  if (rooms.some((room) => room.kind === 'kotlarnica')) {
    warnings.push('Kotlarnica traži dimnjak, dovod svežeg vazduha i negorivu oblogu oko kotla. Za gas i veće kotlove obavezan je projekat.')
  }
  if (rooms.some((room) => room.kind === 'kancelarija') && scene.insulation === 'none') {
    notes.push('Kancelarija u hladnom objektu se teško greje. Pregradni panel je izolovan, ali spoljna dva zida nisu.')
  }
  notes.push('Prostorije su od pregradnog panela do 2,5 m, sa svojim plafonom. Prostor iznad plafona ostaje za odlaganje.')
}

// Nameštaj je rekvizit i ne ulazi u cenu, ali neka oprema postavlja uslove objektu.
function pushEquipmentNotes(notes, warnings, scene) {
  const items = scene.furniture || []
  if (items.some((item) => item.type === 'lift2' || item.type === 'lift4')) {
    warnings.push('Dizalica se ankeriše u ploču: ispod stubova treba bar 20 cm armiranog betona C25/30, a računica broji ploču od 15 cm. Reci to zidaru pre betoniranja.')
    if (scene.dimensions.height < 3.8) {
      warnings.push(`Za pun hod dizalice treba oko 3,8 m do krova. Objekat ima ${fmt(scene.dimensions.height)} m, pa se viši auto neće moći podići do kraja.`)
    }
    if (!scene.electric?.enabled || scene.electric.phase !== 'three') notes.push('Većina dizalica ima trofazni motor. Uključi trofaznu struju u delu Dodaci.')
  }
  if (items.some((item) => item.type === 'compressor' || item.type === 'welder') && scene.electric?.enabled && scene.electric.phase !== 'three') {
    notes.push('Kompresor i aparat za varenje vuku jaku struju. Proveri da li monofazni priključak to nosi.')
  }
  if (items.some((item) => item.type === 'stove' || item.type === 'boiler')) {
    notes.push('Peć i kotao traže dimnjak kroz krov sa opšivkom i razmak od limenog zida. To nije u računici.')
  }
}

function skillFor(entry) {
  if (entry.section === 'Struja') return 'struja'
  if (entry.section === 'Oprema') return 'oprema'
  if (entry.section === 'Oluk') return 'oluk'
  if (entry.section === 'Temelj' || entry.section === 'Pod') return 'temelj'
  if (entry.section === 'Krov') return 'krov'
  if (entry.section === 'Vrata' || entry.section === 'Stolarija') return 'stolarija'
  return 'konstrukcija'
}

function plateLengths(dimensions, metrics) {
  const { width, length } = dimensions
  const { roof, radians } = metrics
  const cosine = Math.cos(radians) || 1
  const horizontal = { front: width, back: width, left: length, right: length }
  if (roof.kind !== 'mono') return Object.values(horizontal).map(roundCut)
  const sloping = roof.fall === 'front' || roof.fall === 'back' ? ['left', 'right'] : ['front', 'back']
  return Object.entries(horizontal).map(([edge, span]) => roundCut(sloping.includes(edge) ? span / cosine : span))
}

function pushWallCover(lines, notes, scene, geometry) {
  const { dimensions, windows = [], door } = scene
  const areas = wallAreas(dimensions, geometry)
  sceneDoors({ ...scene, door }).forEach((item) => {
    if (areas[item.wall] != null) areas[item.wall] = Math.max(0, areas[item.wall] - item.width * item.height)
  })
  ;(scene.pedestrianDoors || []).forEach((item) => {
    if (areas[item.wall] != null) areas[item.wall] = Math.max(0, areas[item.wall] - item.width * item.height)
  })
  const windowArea = windows.reduce((sum, item) => sum + item.width * item.height, 0)
  const gross = areas.left + areas.right + areas.back + areas.front
  const net = Math.max(0, gross - windowArea)
  const material = findMaterial(WALL_MATERIALS, scene.wallMaterialId)
  const cover = material.cover ?? { kind: 'sheet', width: 1.1, name: 'Zidna obloga' }
  const colorNote = scene.wallColor ? `, RAL ${scene.wallColor}` : ''
  if (cover.kind === 'boards') {
    lines.push(line('Zidovi', `${cover.name}${colorNote}, sa 8% reza`, round1(net * SHEET_WASTE), 'm²', '', { priceId: material.priceId }))
    lines.push(line('Zidovi', cover.sub ?? 'Podkonstrukcija, letva 50×30', Math.ceil(net / 0.5), 'm', 'nosači obloge na 50 cm'))
    return net
  }
  const tallest = Math.max(areas.heightLeft, areas.heightRight, areas.heightBack, areas.heightFront)
  const sheetLength = roundCut(tallest)
  // Broj tabli je iz rasporeda po zidovima, da se predmer i raspored slažu.
  const sheets = wallSheets(scene)?.count ?? Math.max(1, Math.ceil((net * SHEET_WASTE) / (cover.width * sheetLength)))
  const trims = roundCut(tallest * 4 + (dimensions.width + dimensions.length) * 2)
  lines.push(line('Zidovi', `${cover.name}${colorNote}`, sheets, 'tabla', `korisna širina ${fmt(cover.width)} m, najduža ${fmt(sheetLength)} m, dužine po rasporedu tabli`))
  lines.push(line('Zidovi', 'Zidna obloga, neto', round1(net), 'm²', 'otvori su odbijeni', { priceId: material.priceId }))
  lines.push(line('Zidovi', 'Ugaone lajsne i sokla', trims, 'm', 'uglovi i donja ivica zida', { priceId: 'flashing-m' }))
  return net
}

function wallAreas(dimensions, geometry) {
  const { width, length } = dimensions
  const heightAt = (x, z) => geometry.underside(x, z) - FLOOR_LEVEL
  const run = (point) => {
    const samples = 8
    let area = 0
    let peak = 0
    for (let index = 0; index < samples; index += 1) {
      const a = point(index / samples)
      const b = point((index + 1) / samples)
      const hA = heightAt(a.x, a.z)
      const hB = heightAt(b.x, b.z)
      area += ((hA + hB) / 2) * Math.hypot(b.x - a.x, b.z - a.z)
      peak = Math.max(peak, hA, hB)
    }
    return { area, peak }
  }
  const left = run((t) => ({ x: -width / 2, z: -length / 2 + length * t }))
  const right = run((t) => ({ x: width / 2, z: -length / 2 + length * t }))
  const back = run((t) => ({ x: -width / 2 + width * t, z: -length / 2 }))
  const front = run((t) => ({ x: -width / 2 + width * t, z: length / 2 }))
  return {
    left: left.area,
    right: right.area,
    back: back.area,
    front: front.area,
    heightLeft: left.peak,
    heightRight: right.peak,
    heightBack: back.peak,
    heightFront: front.peak,
  }
}

function pushRoofCover(lines, notes, warnings, scene, metrics) {
  const material = findMaterial(ROOF_MATERIALS, scene.roofMaterialId)
  const cover = material.cover ?? { kind: 'sheet', useful: 1, name: material.name }
  const area = metrics.area
  const pitched = metrics.roof.kind !== 'flat'
  const pitch = pitched ? metrics.roof.pitch : 0
  const priceId = material.priceId
  const colorNote = scene.roofColor ? `, RAL ${scene.roofColor}` : ''

  if (cover.kind === 'membrane') {
    lines.push(line('Krov', cover.name, round1(area * (cover.waste ?? 1.15)), 'm²', cover.waste ? 'jedan komad, sa prepustom' : 'dva sloja na preklopu', { priceId }))
    lines.push(line('Krov', 'OSB podloga 18 mm', Math.ceil((area * 1.05) / OSB_SHEET), 'ploča', 'ploča 2,50 × 1,25 m'))
  } else {
    const useful = cover.useful ?? 1
    const longest = Math.max(...metrics.slopes.map((slope) => slope.slopeLength))
    let sheets
    let detail
    if (cover.fixedLength) {
      const rows = metrics.slopes.map((slope) => Math.ceil(slope.slopeLength / (cover.fixedLength - 0.2)))
      sheets = metrics.slopes.reduce((sum, slope, index) => sum + Math.ceil(slope.alongCover / useful) * rows[index], 0)
      detail = `korisna širina ${fmt(useful)} m, preklop 20 cm`
    } else {
      sheets = metrics.slopes.reduce((sum, slope) => sum + Math.ceil(slope.alongCover / useful), 0)
      detail = `korisna širina ${fmt(useful)} m, dužina ${fmt(roundCut(longest))} m`
    }
    lines.push(line('Krov', `${cover.name}${colorNote}`, sheets, cover.unit || 'tabla', detail))
    lines.push(line('Krov', 'Krovna površina', round1(area), 'm²', '', { priceId }))
    if (cover.unit === 'traka') lines.push(line('Krov', 'Separaciona strukturna membrana', round1(area * 1.1), 'm²', 'ispod falca'))
  }

  if (!pitched && cover.kind !== 'membrane') {
    warnings.push(`${material.name} na ravnom krovu zadržava vodu. Uzmi bar jednu vodu i pad od ${cover.minPitch ?? 5}°.`)
  } else if (pitched && cover.minPitch && pitch < cover.minPitch) {
    warnings.push(`${material.name} traži nagib od bar ${cover.minPitch}°. Na ${pitch}° voda može da se vraća ispod pokrivača.`)
  }
  if (cover.kind === 'membrane' && pitch > 20) {
    notes.push('Membrana na kosom krovu radi, ali obično se bira lim jer lepše izgleda.')
  }
  if (metrics.roof.kind === 'duo') {
    const ridge = (metrics.roof.ridge === 'length' ? scene.dimensions.length : scene.dimensions.width) + ROOF_OVERHANG * 2
    lines.push(line('Krov', 'Slemenska opšivka', roundCut(ridge), 'm', '', { priceId: 'ridge-m' }))
  }
  notes.push('Dužina table je kosina sa strehom, zaokružena na 5 cm naviše.')
}

function pushInsulation(lines, notes, scene, wallNet, metrics) {
  const mode = scene.insulation || 'none'
  if (mode === 'none') return
  const wall = findMaterial(WALL_MATERIALS, scene.wallMaterialId)
  const roof = findMaterial(ROOF_MATERIALS, scene.roofMaterialId)
  const ceiling = (scene.dimensions.width * scene.dimensions.length) / (Math.cos(metrics.radians) || 1)
  let area = 0
  if (wall.insulated) notes.push(`${wall.name} je već izolovan, pa zidovi ne dobijaju vunu.`)
  else area += wallNet
  if (mode === 'full') {
    if (roof.insulated) notes.push(`${roof.name} je već izolovan, pa krov ne dobija vunu.`)
    else area += ceiling
  }
  if (area <= 0) return
  lines.push(line('Izolacija', 'Mineralna vuna 10 cm', round1(area * 1.05), 'm²', mode === 'full' ? 'zidovi i krov' : 'zidovi', { priceId: 'wool-m2', skill: 'konstrukcija' }))
  lines.push(line('Izolacija', 'Parna brana', round1(area * 1.1), 'm²', 'sa preklopom 10 cm', { skill: 'konstrukcija' }))
  lines.push(line('Izolacija', 'OSB 12 mm, unutrašnja obloga', Math.ceil((area * 1.08) / OSB_SHEET), 'ploča', 'ploča 2,50 × 1,25 m', { priceId: 'osb-sheet', skill: 'konstrukcija' }))
}

function pushDrainage(lines, dimensions, metrics) {
  const drips = dripLengths(dimensions, metrics)
  drips.forEach((drip, index) => {
    const length = roundCut(drip)
    lines.push(line('Oluk', `Oluk, streha ${index + 1}`, length, 'm', 'polukružni, sa 2 čela', { priceId: 'gutter-m' }))
    const drops = drip > 10 ? 2 : 1
    lines.push(line('Oluk', `Vertikalna olučna cev, streha ${index + 1}`, drops, 'kom', 'dužina do poda, ovde nije sečena', { priceId: 'downpipe' }))
  })
}

function pushFoundation(lines, dimensions) {
  const area = dimensions.width * dimensions.length
  const volume = area * 0.15
  const bags = Math.ceil((volume * 300) / 50)
  const gravel = Math.round(volume * 0.8 * 100) / 100
  const sand = Math.round(volume * 0.45 * 100) / 100
  const rebar = Math.round(area * 8)
  lines.push(line('Temelj', 'Betonska ploča 15 cm', round1(area), 'm²', 'vidi se u prikazu, ispod poda'))
  lines.push(line('Temelj', 'Cement 50 kg', bags, 'vreća', 'oko 300 kg cementa po m³ betona', { priceId: 'cement-bag' }))
  lines.push(line('Temelj', 'Šljunak', gravel, 'm³', 'oko 0,8 m³ po m³ betona', { priceId: 'gravel-m3' }))
  lines.push(line('Temelj', 'Pesak', sand, 'm³', 'oko 0,45 m³ po m³ betona', { priceId: 'sand-m3' }))
  lines.push(line('Temelj', 'Armaturna mreža', rebar, 'kg', 'oko 8 kg/m², mreža Q188', { priceId: 'rebar-kg' }))
}

// Stope ispod donjeg rama i tucanik ispod objekta, umesto ploče.
// Srednji red: stubovi, podvlaka ili spona, i napomene. Stub je ceo, bez kosog reza.
function pushMiddleRow(lines, notes, warnings, scene, frame, sizing, lengthsOf) {
  const middle = sizing.middle
  const post = middle.post.profile
  pushCuts(lines, 'Konstrukcija', `Srednji red stubova, ${post.name}`, frame.middle.posts.map((entry) => entry.height), post.priceId)
  if (middle.beam) {
    pushCuts(lines, 'Konstrukcija', `Podvlaka srednjeg reda, ${middle.beam.profile.name}`, lengthsOf(frame.middle.beams), middle.beam.profile.priceId)
    notes.push(`Srednji red: ${middle.count} ${middle.count === 1 ? 'stub' : middle.count < 5 ? 'stuba' : 'stubova'} ${post.name} na oko ${fmt(Math.round(middle.spacing * 100) / 100)} m, a na njima podvlaka ${middle.beam.profile.name} od zabata do zabata. Nosači krova naležu na podvlaku, pa premošćuju samo pola širine (${fmt(Math.round(sizing.span * 100) / 100)} m). Stub je iskorišćen ${Math.round(middle.post.use * 100)}%, a podvlaka ${Math.round(middle.beam.use * 100)}%. Ovo nije statički proračun.`)
    if (middle.gableDoor) warnings.push('Podvlaka srednjeg reda naleže na zabat tačno iznad vrata. Nadvratnik tu mora da primi i silu sa podvlake: pomeri vrata u stranu ili neka statičar odredi jači nadvratnik.')
  } else if (frame.middle.beams.length) {
    pushCuts(lines, 'Konstrukcija', `Spona srednjeg reda, ${middle.tie.name}`, lengthsOf(frame.middle.beams), middle.tie.priceId)
    notes.push(`Srednji red: stub ${post.name} ispod svakog unutrašnjeg ${sizing.portal ? 'rama' : 'okvira'}, ${middle.count} komada, iskorišćen ${Math.round(middle.post.use * 100)}%. ${sizing.portal ? 'Rog rama' : 'Rešetka'} tako premošćuje dva polja od po ${fmt(Math.round(sizing.span * 100) / 100)} m, a spona ${middle.tie.name} drži vrhove stubova u liniji. Ovo nije statički proračun.`)
  }
  if (scene.buildingType === 'garaza') warnings.push('Stubovi po sredini garaže smetaju parkiranju i otvaranju vrata auta. Proveri raspored pre nego što ga zadržiš.')
  notes.push('Srednji stub nosi skoro dva puta više krova od ivičnog, pa ispod njega ide posebna temeljna stopa i kad postoji ploča.')
}

// Stope ispod srednjih stubova na ploči: ploča od 15 cm ne nosi sama tu silu.
function pushMiddleFootings(lines, count) {
  const volume = Math.round(count * 0.6 * 0.6 * 0.6 * 100) / 100
  lines.push(line('Temelj', 'Temeljne stope ispod srednjih stubova 60 × 60 × 60 cm', count, 'kom', `${fmt(volume)} m³ betona, sa ankerima za ploču stuba`))
  lines.push(line('Temelj', 'Cement 50 kg', Math.ceil((volume * 300) / 50), 'vreća', 'za stope srednjih stubova, oko 300 kg po m³', { priceId: 'cement-bag' }))
  lines.push(line('Temelj', 'Šljunak', Math.round(volume * 0.8 * 100) / 100, 'm³', 'za stope srednjih stubova', { priceId: 'gravel-m3' }))
  lines.push(line('Temelj', 'Pesak', Math.round(volume * 0.45 * 100) / 100, 'm³', 'za stope srednjih stubova', { priceId: 'sand-m3' }))
}

function pushFootings(lines, count, dimensions) {
  const each = 0.4 * 0.4 * 0.8
  const volume = count * each
  const bags = Math.ceil((volume * 300) / 50)
  const gravel = Math.round(volume * 0.8 * 100) / 100
  const sand = Math.round(volume * 0.45 * 100) / 100
  const stone = Math.round(dimensions.width * dimensions.length * 0.1 * 100) / 100
  lines.push(line('Temelj', 'Betonske stope 40 × 40 × 80 cm', count, 'kom', `ispod svakog stuba, ukupno ${fmt(Math.round(volume * 100) / 100)} m³ betona`))
  lines.push(line('Temelj', 'Cement 50 kg', bags, 'vreća', 'oko 300 kg cementa po m³ betona', { priceId: 'cement-bag' }))
  lines.push(line('Temelj', 'Šljunak', gravel, 'm³', 'oko 0,8 m³ po m³ betona', { priceId: 'gravel-m3' }))
  lines.push(line('Temelj', 'Pesak', sand, 'm³', 'oko 0,45 m³ po m³ betona', { priceId: 'sand-m3' }))
  lines.push(line('Temelj', 'Tucanik ispod objekta, 10 cm', stone, 'm³', 'izravnat i nabijen, ispod i oko rama', { priceId: 'gravel-m3' }))
}

function pushFloor(lines, dimensions, floorId) {
  const finish = findMaterial(FLOOR_FINISHES, floorId)
  if (!finish.priceId) return
  const area = round1(dimensions.width * dimensions.length)
  lines.push(line('Pod', finish.name, area, 'm²', finish.detail, { priceId: finish.priceId }))
}

function pushPedestrian(lines, doors) {
  if (!doors.length) return
  const area = doors.reduce((sum, item) => sum + item.width * item.height, 0)
  const glazed = doors.filter((item) => item.glass).length
  lines.push(line('Stolarija', 'Bočna pešačka vrata', doors.length, 'kom', `ukupno ${fmt(area)} m² otvora${glazed ? `, ${glazed} sa staklom` : ''}`))
}

function dripLengths(dimensions, metrics) {
  const { width, length } = dimensions
  const { roof } = metrics
  const overhang = ROOF_OVERHANG
  if (roof.kind === 'flat') {
    const long = Math.max(width, length) + overhang * 2
    return [long, long]
  }
  if (roof.kind === 'mono') {
    return [roof.fall === 'front' || roof.fall === 'back' ? width + overhang * 2 : length + overhang * 2]
  }
  const span = roof.ridge === 'length' ? length : width
  return [span + overhang * 2, span + overhang * 2]
}

function pushDoor(lines, notes, warnings, dimensions, door) {
  if (door.style === 'none') return
  if (door.style === 'opening') {
    lines.push(line('Vrata', 'Otvor bez krila', 1, 'kom', `${fmt(door.width)} × ${fmt(door.height)} m, nadvratnik je u konstrukciji`))
    return
  }
  const wallName = wallFrame(door.wall || 'front', dimensions).label.toLowerCase()
  const size = `${fmt(door.width)} × ${fmt(door.height)} m`
  const headroom = dimensions.height - door.height

  if (door.style === 'roller') {
    const extra = { skill: 'rolo' }
    lines.push(line('Vrata', 'Rolo kutija sa osovinom', 1, 'kom', `${wallName}, širina otvora ${fmt(door.width)} m`, extra))
    lines.push(line('Vrata', 'Vođice rolo vrata', 2, 'kom', `dužina ${fmt(door.height)} m`, extra))
    lines.push(line('Vrata', 'Rolo plašt', round1(door.width * door.height), 'm²', 'lamele pune visine otvora', extra))
    lines.push(line('Vrata', 'Završna lamela sa gumom', 1, 'kom', '', extra))
    if (door.motor) lines.push(line('Vrata', 'Cevni motor sa 2 daljinska', 1, 'kom', '', { ...extra, priceId: 'motor' }))
    else notes.push('Rolo je računat na ručni pogon. Motor možeš da uključiš kod vrata.')
    if (door.width > 5 && !door.motor) warnings.push('Rolo šire od 5 m obično traži motor i jaču osovinu. Uključi motor.')
    if (headroom < 0.3) warnings.push('Rolo kutija traži oko 30 cm iznad otvora. Spusti vrata ili podigni zid.')
    return
  }

  if (door.style === 'sectional') {
    const extra = { skill: 'rolo' }
    const panels = Math.max(4, Math.ceil(door.height / 0.5))
    lines.push(line('Vrata', 'Sekcijska vrata, paneli 40 mm', 1, 'kompl', `${size}, ${panels} panela`, extra))
    lines.push(line('Vrata', 'Vertikalne vođice i torziona opruga', 1, 'kompl', `${wallName}`, extra))
    lines.push(line('Vrata', 'Horizontalne šine pod plafonom', 2, 'kom', `dužina oko ${fmt(roundCut(door.height + 0.5))} m`, extra))
    if (door.motor) lines.push(line('Vrata', 'Motor na šini sa 2 daljinska', 1, 'kom', '', { ...extra, priceId: 'motor' }))
    if (headroom < 0.2) warnings.push('Sekcijska vrata traže bar 20 cm iznad otvora za oprugu i šinu. Spusti vrata ili podigni zid.')
    if (dimensions.length < door.height + 0.6) warnings.push('Šine sekcijskih vrata idu pod plafonom dublje od visine vrata. Objekat je prekratak.')
    return
  }

  if (door.style === 'sliding') {
    // Do 2,4 m jedno krilo, šire dva krila koja se razmiču na obe strane.
    const leaves = door.width > 2.4 ? 2 : 1
    const leafWidth = door.width / leaves + 0.05
    const span = wallFrame(door.wall || 'front', dimensions).span
    const room = sideRoom(door, span)
    lines.push(line('Vrata', leaves === 2 ? 'Klizna krila, limena' : 'Klizno krilo, limeno', leaves, 'kom', `${fmt(leafWidth)} × ${fmt(door.height)} m, preklop 5 cm`))
    lines.push(line('Vrata', 'Gornja šina sa kolicima', 1, 'kom', `${wallName}, dužina ${fmt(roundCut(door.width * 2 + 0.1))} m`))
    lines.push(line('Vrata', 'Donja vođica i graničnici', 1, 'kompl', ''))
    lines.push(line('Vrata', 'Brava za klizna vrata', 1, 'kom', ''))
    if (door.motor) lines.push(line('Vrata', 'Motor za klizna vrata sa 2 daljinska', 1, 'kom', '', { priceId: 'motor' }))
    const fits = leaves === 2 ? room.left >= leafWidth - 0.05 && room.right >= leafWidth - 0.05 : Math.max(room.left, room.right) >= leafWidth - 0.05
    if (!fits) warnings.push(`Klizna vrata (${wallName}): pored otvora nema dovoljno punog zida da krilo sklizne. Suzi vrata ili ih pomeri.`)
    notes.push('Klizna krila idu po šini sa spoljne strane zida, pa ne zauzimaju mesto unutra.')
    return
  }

  if (door.style === 'tilt') {
    lines.push(line('Vrata', 'Kipna vrata, krilo sa okvirom', 1, 'kom', size))
    lines.push(line('Vrata', 'Opružni mehanizam sa bočnim šinama', 2, 'kom', 'levo i desno'))
    lines.push(line('Vrata', 'Brava sa kvakom', 1, 'kom', ''))
    if (door.motor) lines.push(line('Vrata', 'Motor za kipna vrata sa 2 daljinska', 1, 'kom', '', { priceId: 'motor' }))
    if (door.width > 3.2) warnings.push('Kipna vrata šira od 3,2 m su teška i retka. Sekcijska su bolji izbor.')
    notes.push('Kipno krilo pri otvaranju ulazi u objekat oko 2/3 visine. Ne parkiraj auto do samih vrata.')
    return
  }

  const leafHeight = door.height
  const leaves = door.style === 'double' ? 2 : 1
  const leafWidth = door.style === 'double' ? door.width / 2 - 0.012 : door.width
  const hinges = hingeCount(leafHeight)
  lines.push(line('Vrata', door.style === 'double' ? 'Krila, limena' : 'Krilo, limeno', leaves, 'kom', `${fmt(leafWidth)} × ${fmt(leafHeight)} m`))
  lines.push(line('Vrata', 'Šarke na krilu', leaves * hinges, 'kom', hinges === 3 ? 'krilo je više od 2 m, idu 3 šarke' : 'krilo do 2 m, idu 2 šarke'))
  lines.push(line('Vrata', 'Brava sa kvakom', 1, 'kom', ''))
  if (door.style === 'double') lines.push(line('Vrata', 'Podni i gornji zasun pasivnog krila', 1, 'kom', ''))
  if (door.motor) lines.push(line('Vrata', 'Motor za krilna vrata, par ruku', 1, 'kom', 'sa 2 daljinska', { priceId: 'motor' }))
  if (leafWidth > 1.25) notes.push('Krilo šire od 1,25 m je teško za svakodnevno otvaranje. Dvokrilna ili sekcijska vrata su mirnija.')
  if (!door.wicket) return
  const wicketWidth = Math.min(0.9, leafWidth - 0.28)
  const wicketHeight = Math.min(HINGE_LIMIT, leafHeight - 0.16)
  if (wicketWidth < 0.72) return
  const wicketHinges = hingeCount(wicketHeight)
  lines.push(line('Vrata', 'Pešačka vrata na krilu', 1, 'kom', `${fmt(wicketWidth)} × ${fmt(wicketHeight)} m`))
  lines.push(line('Vrata', 'Šarke pešačkih vrata', wicketHinges, 'kom', wicketHinges === 3 ? 'preko 2 m' : 'do 2 m'))
  lines.push(line('Vrata', 'Brava pešačkih vrata', 1, 'kom', ''))
}

const WINDOW_NAMES = {
  fixed: 'Fiksni prozor',
  single: 'Jednokrilni prozor',
  double: 'Dvokrilni prozor',
  tilt: 'Ventus prozor',
  strip: 'Trakasti prozor',
  glassblock: 'Zid od staklenih prizmi',
}

function pushWindows(lines, windows) {
  if (windows.length === 0) return
  const groups = new Map()
  windows.forEach((item) => {
    const key = `${item.type}|${item.frame || 'bela'}`
    const group = groups.get(key) ?? { type: item.type, frame: item.frame || 'bela', count: 0, area: 0 }
    group.count += 1
    group.area += item.width * item.height
    groups.set(key, group)
  })
  groups.forEach((group) => {
    const frame = FRAME_COLORS.find((entry) => entry.id === group.frame)?.name ?? 'PVC bela'
    const detail = group.type === 'glassblock' ? `${fmt(group.area)} m², prizme 19×19 cm` : `${frame}, ${fmt(group.area)} m², okov i dihtung`
    lines.push(line('Stolarija', WINDOW_NAMES[group.type] ?? 'Prozor', group.count, 'kom', detail))
  })
  const barred = windows.filter((item) => item.bars)
  if (barred.length) {
    const area = barred.reduce((sum, item) => sum + item.width * item.height, 0)
    lines.push(line('Stolarija', 'Zaštitna rešetka', barred.length, 'kom', `${fmt(area)} m², kovano gvožđe`, { priceId: 'bars-m2', meters: area, priceUnit: 'm²' }))
  }
  const sills = windows.filter((item) => item.type !== 'glassblock').reduce((sum, item) => sum + item.width + 0.1, 0)
  if (sills > 0) lines.push(line('Stolarija', 'Spoljna limena solbanka', roundCut(sills), 'm', ''))
}

function pushFasteners(lines, squareMeters, postCount) {
  const screws = Math.max(100, Math.ceil((squareMeters * 8) / 100) * 100)
  lines.push(line('Spojni materijal', 'Samorezi 4,8×35 sa podloškom', screws, 'kom', 'oko 8 komada po m² lima', { priceId: 'screw' }))
  lines.push(line('Spojni materijal', 'Anker vijci za stubove', postCount * 2, 'kom', 'po 2 ankera na svaki stub', { priceId: 'anchor' }))
}

function pushElectric(lines, notes, warnings, scene) {
  const electric = scene.electric
  if (!electric?.enabled) return
  const three = electric.phase === 'three'
  const { width, length } = scene.dimensions
  const floods = electric.floods || 0
  const points = electric.sockets + electric.lights + floods + (scene.canopy?.enabled ? scene.canopy.lights || 0 : 0)
  const fixture = LIGHT_FIXTURES.find((entry) => entry.id === electric.fixture) ?? LIGHT_FIXTURES[0]
  const cable = roundCut((width + length) * 2 * 0.75 + points * 2)
  lines.push(line('Struja', three ? 'Razvodna tabla, trofazna' : 'Razvodna tabla, monofazna', 1, 'kom', 'sa osiguračima i zaštitnom sklopkom', { priceId: three ? 'el-board-3f' : 'el-board-1f' }))
  lines.push(line('Struja', 'Napojni kabl od brojila', roundCut(electric.distance + 3), 'm', 'udaljenost od brojila i 3 m za uvod', { priceId: three ? 'el-feed-3f' : 'el-feed-1f' }))
  lines.push(line('Struja', 'Instalacioni kabl', cable, 'm', 'procena po obimu objekta i broju tačaka', { priceId: 'el-cable-m' }))
  lines.push(line('Struja', 'Utičnice', electric.sockets, 'kom', '', { priceId: 'el-socket' }))
  if (three) lines.push(line('Struja', 'Trofazna utičnica', 1, 'kom', 'za kompresor ili mašinu', { priceId: 'el-socket-3f' }))
  lines.push(line('Struja', fixture.id === 'batten' ? 'LED svetiljke' : fixture.id === 'panel' ? 'LED paneli' : 'Industrijske viseće LED svetiljke', electric.lights, 'kom', fixture.detail, { priceId: fixture.priceId }))
  const tasks = electric.taskLights ? taskSpots(scene).length : 0
  if (tasks > 0) lines.push(line('Struja', 'Lampe iznad radnih stolova', tasks, 'kom', 'viseće, po jedna iznad svakog radnog i pisaćeg stola', { priceId: 'el-task-light' }))
  if (floods > 0) lines.push(line('Struja', 'LED reflektori sa senzorom pokreta', floods, 'kom', 'spolja, iznad vrata i na uglovima', { priceId: 'el-flood' }))
  if (fixture.id === 'highbay' && scene.dimensions.height < 4) warnings.push('Industrijske viseće svetiljke su za hale od 4 m naviše. Za niži objekat bolja je LED lampa ili panel.')
  const layout = electricLayout(scene)
  if (layout.switches.length) lines.push(line('Struja', 'Prekidači', layout.switches.length, 'kom', 'uz ulaz, na 1,10 m', { priceId: 'el-switch' }))
  if (layout.conduitLength > 0) lines.push(line('Struja', 'Kanalice i cevi', roundCut(layout.conduitLength), 'm', 'po rasporedu iz prikaza'))
  if (electric.charger === 'ready') {
    lines.push(line('Struja', 'Priprema za punjač', 1, 'kompl', 'cev, kabl i osigurač za kasniju ugradnju', { priceId: 'ev-ready' }))
  } else if (electric.charger === 'charger') {
    lines.push(line('Struja', three ? 'Punjač za auto 11 kW' : 'Punjač za auto 7,4 kW', 1, 'kom', 'zidni punjač sa ugradnjom', { priceId: three ? 'ev-charger-11' : 'ev-charger-7' }))
  }
  if (electric.charger !== 'none' || three) {
    warnings.push('Punjač i trofazne mašine zavise od priključne snage na lokaciji. Neka električar proveri snagu pre porudžbine.')
  }
  notes.push('Količine za struju su procena. Instalaciju izvodi i proverava električar.')
}

function pushSolar(lines, warnings, scene, metrics) {
  const solar = scene.electric?.solar || 0
  if (solar <= 0) return
  const panels = Math.ceil(solar / SOLAR_PANEL_KW)
  lines.push(line('Struja', 'Solarna elektrana', solar, 'kW', `oko ${panels} panela, invertor i nosači`, { priceId: 'pv-kw' }))
  warnings.push('Solarni paneli opterećuju krov. Proveri nosivost i uslove priključenja na mrežu pre porudžbine.')
  if (panels * SOLAR_PANEL_AREA > metrics.area) warnings.push('Ovoliko panela ne staje na krov. Smanji snagu elektrane.')
  if (solar > SOLAR_FREE_KW) warnings.push('Elektrana preko 10,8 kW traži rešenje o odobrenju. Vidi Vodič za dozvole.')
}

function pushCanopy(lines, warnings, scene) {
  const canopy = scene.canopy
  if (!canopy?.enabled) return
  const frame = canopyFrame(scene)
  const length = canopySpan(canopy, scene.dimensions)
  const area = round1(length * canopy.depth)
  const holds = frame.cantilever ? 'konzolna, na kosnicima uz zid' : `${frame.posts.length} ${frame.posts.length === 1 ? 'stub' : frame.posts.length < 5 ? 'stuba' : 'stubova'}, razmak do ${fmt(frame.maxGap || length)} m`
  const where = frame.free ? `slobodnostojeća, ${fmt(frame.gap)} m od zida` : 'uz zid'
  lines.push(line('Nadstrešnica', canopy.closed ? 'Aneks, konstrukcija i krovni lim' : 'Nadstrešnica, stubovi i krovni lim', area, 'm²', `${fmt(canopy.depth)} × ${fmt(length)} m, ${where}, ${holds}`, { priceId: 'canopy-m2', skill: 'konstrukcija' }))
  // Komplet po m² računa standardne profile; ono što statika traži preko toga ide posebno.
  const { beam, post, rafter, brace } = frame.sizing
  const why = `sneg ${fmt(frame.snow)} kN/m²`
  if (beam && heavierThan(beam.profile, CANOPY_STANDARD.beam)) {
    lines.push(line('Nadstrešnica', `Jača čeona greda, ${beam.profile.name}`, roundCut(length), 'm', `umesto ${CANOPY_STANDARD.beam}: raspon ${fmt(Math.max(frame.maxGap, frame.overhang * 2))} m, ${why}`, { priceId: beam.profile.priceId, skill: 'konstrukcija' }))
  }
  if (post && heavierThan(post.profile, CANOPY_STANDARD.post)) {
    lines.push(line('Nadstrešnica', `Jači stubovi, ${post.profile.name}`, roundCut(frame.posts.length * frame.low), 'm', `umesto ${CANOPY_STANDARD.post}, ${why}`, { priceId: post.profile.priceId, skill: 'konstrukcija' }))
  }
  if (heavierThan(rafter.profile, CANOPY_STANDARD.rafter)) {
    lines.push(line('Nadstrešnica', `Jači rogovi, ${rafter.profile.name}`, roundCut(frame.rafters.length * canopy.depth), 'm', `umesto ${CANOPY_STANDARD.rafter}: dubina ${fmt(canopy.depth)} m${frame.cantilever ? ', konzola' : ''}, ${why}`, { priceId: rafter.profile.priceId, skill: 'konstrukcija' }))
  }
  const standardPosts = Math.ceil(length / CANOPY_STANDARD.spacing) + 1
  if (!frame.cantilever && frame.posts.length > standardPosts) {
    const extra = frame.posts.length - standardPosts
    lines.push(line('Nadstrešnica', `Dodatni stub, ${post.profile.name}`, roundCut(extra * frame.low), 'm', `${extra} kom, da stub ne stoji ispred vrata`, { priceId: post.profile.priceId, skill: 'konstrukcija' }))
  }
  if (frame.middle) {
    const { middleBeam, middlePost } = frame.sizing
    const height = frame.top - frame.middle * 0.09
    lines.push(line('Nadstrešnica', `Srednja greda, ${middleBeam.profile.name}`, roundCut(length), 'm', `na ${fmt(frame.middle)} m od zida`, { priceId: middleBeam.profile.priceId, skill: 'konstrukcija' }))
    lines.push(line('Nadstrešnica', `Srednji red stubova, ${middlePost.profile.name}`, roundCut(frame.posts.length * height), 'm', `${frame.posts.length} kom`, { priceId: middlePost.profile.priceId, skill: 'konstrukcija' }))
  }
  if (frame.free) {
    lines.push(line('Nadstrešnica', `Stubovi uz objekat, ${post.profile.name}`, roundCut(frame.posts.length * frame.top), 'm', `${frame.posts.length} kom, umesto veze za zid`, { priceId: post.profile.priceId, skill: 'konstrukcija' }))
    lines.push(line('Nadstrešnica', `Zadnja greda, ${beam.profile.name}`, roundCut(length), 'm', 'nosi rogove na strani objekta', { priceId: beam.profile.priceId, skill: 'konstrukcija' }))
  }
  if (canopy.sides !== 'none') {
    const sideArea = round1(2 * canopy.depth * ((frame.top + frame.low) / 2))
    const wall = findMaterial(WALL_MATERIALS, scene.wallMaterialId)
    const side = { sheet: [`Bočne strane nadstrešnice, ${wall.name}`, wall.priceId], clear: ['Bočne strane nadstrešnice, polikarbonat', 'polycarb-m2'], slats: ['Bočne strane nadstrešnice, letvice', 'wpc-m2'] }[canopy.sides]
    lines.push(line('Nadstrešnica', side[0], sideArea, 'm²', 'oba kraja nadstrešnice', { priceId: side[1], skill: 'konstrukcija' }))
  }
  if (frame.solar?.count) {
    lines.push(line('Struja', 'Solarni paneli na nadstrešnici', frame.solar.kw, 'kW', `${frame.solar.count} panela, nosači i priključak na isti invertor`, { priceId: 'pv-kw' }))
    const total = frame.solar.kw + (scene.electric?.solar || 0)
    if (total > SOLAR_FREE_KW) warnings.push(`Elektrana na krovu i nadstrešnici zajedno ima ${fmt(total)} kW, preko 10,8 kW traži rešenje o odobrenju. Vidi Vodič za dozvole.`)
    warnings.push('Paneli na nadstrešnici su uračunati u teret na rogove, gredu i stubove.')
  }
  if (brace) {
    lines.push(line('Nadstrešnica', `Kosnici, ${brace.profile.name}`, roundCut(frame.rafters.length * brace.reach * Math.SQRT2), 'm', `po jedan ispod svakog roga, ${frame.rafters.length} kom`, { priceId: brace.profile.priceId, skill: 'konstrukcija' }))
  }
  if (canopy.cover === 'clear') lines.push(line('Nadstrešnica', 'Svetlosna ploča umesto lima', area, 'm²', 'propušta dnevno svetlo; razlika u ceni je mala', {}))
  if (canopy.gutter) {
    lines.push(line('Nadstrešnica', 'Oluk nadstrešnice', roundCut(length + 0.2), 'm', 'na spoljnoj ivici', { priceId: 'gutter-m', skill: 'krov' }))
    lines.push(line('Nadstrešnica', 'Olučna cev nadstrešnice', length > 10 ? 2 : 1, 'kom', 'niz krajnji stub', { priceId: 'downpipe', skill: 'krov' }))
  }
  if (canopy.lights > 0) {
    lines.push(line('Struja', 'LED plafonjere ispod nadstrešnice', canopy.lights, 'kom', 'IP65, za spoljnu upotrebu', { priceId: 'el-canopy-light' }))
    if (!scene.electric?.enabled) warnings.push('Svetla ispod nadstrešnice traže struju. Uključi struju u delu Dodaci.')
  }
  warnings.push(...frame.warnings)
  if (canopy.closed) {
    const wall = findMaterial(WALL_MATERIALS, scene.wallMaterialId)
    const wallArea = round1((length + canopy.depth * 2) * (scene.dimensions.height - 0.2) - 1.9)
    lines.push(line('Nadstrešnica', `Zidovi aneksa, ${wall.name}`, wallArea, 'm²', 'tri strane, četvrta je zid objekta', { priceId: wall.priceId, skill: 'konstrukcija' }))
    lines.push(line('Nadstrešnica', 'Ulazna vrata aneksa', 1, 'kom', '0,90 × 2,00 m'))
    warnings.push('Zatvoren aneks nije nadstrešnica: ulazi u površinu objekta kod dozvole. Vidi Vodič za dozvole.')
  }
  if (!canopy.closed && area > CANOPY_FREE_AREA) {
    warnings.push(`Nadstrešnica preko ${CANOPY_FREE_AREA} m² nije među objektima bez akta. Vidi Vodič za dozvole.`)
  }
}

function pushVentilation(lines, notes, warnings, scene) {
  const area = scene.dimensions.width * scene.dimensions.length
  if (scene.ventilation === 'grilles') {
    const count = Math.max(2, Math.ceil(area / 20) * 2)
    lines.push(line('Oprema', 'Ventilacione rešetke', count, 'kom', 'pri podu i ispod krova, na naspramnim zidovima', { priceId: 'vent-grille' }))
    notes.push('Broj rešetki je procena po površini poda.')
  } else if (scene.ventilation === 'fan') {
    const count = Math.max(1, Math.ceil(area / 40))
    lines.push(line('Oprema', 'Zidni ventilatori', count, 'kom', 'sa žaluzinom', { priceId: 'vent-fan' }))
    notes.push('Broj ventilatora je procena po površini poda. Za radionicu sa isparenjima traži proračun.')
    if (!scene.electric?.enabled) warnings.push('Ventilator traži struju. Uključi struju u delu Dodaci.')
  }
}

// Nagib dela prema horizontali, u stepenima.
function inclination(segment) {
  const run = Math.hypot(segment.b[0] - segment.a[0], segment.b[2] - segment.a[2])
  return (Math.atan2(Math.abs(segment.b[1] - segment.a[1]), run) * 180) / Math.PI
}

// Ugao između dva dela, od 0 do 90 stepeni.
function angleBetween(segment, other) {
  const v = [segment.b[0] - segment.a[0], segment.b[1] - segment.a[1], segment.b[2] - segment.a[2]]
  const w = [other.b[0] - other.a[0], other.b[1] - other.a[1], other.b[2] - other.a[2]]
  const dot = Math.abs(v[0] * w[0] + v[1] * w[1] + v[2] * w[2])
  const size = Math.hypot(...v) * Math.hypot(...w) || 1
  return (Math.acos(Math.min(1, dot / size)) * 180) / Math.PI
}

// Rez oštriji od 60° testera ne može da podesi, pa se obeležava i seče po meri.
function endLabel(pair) {
  const [first, second] = pair.map((value) => Math.round(value))
  if (first === 0 && second === 0) return 'ravno'
  if (first > 60 || second > 60) return 'po meri'
  return first === second ? `${first}°` : `${first}° i ${second}°`
}

// `ends` je par uglova reza za svaki komad, istim redom kao `lengths`. Bez njega su rezovi ravni.
function pushCuts(lines, section, item, lengths, priceId, ends) {
  const grouped = new Map()
  const labels = new Map()
  lengths.forEach((length, index) => {
    const cut = roundCut(length)
    grouped.set(cut, (grouped.get(cut) ?? 0) + 1)
    if (!labels.has(cut)) labels.set(cut, new Set())
    labels.get(cut).add(ends?.[index] ? endLabel(ends[index]) : 'ravno')
  })
  const parts = [...grouped.entries()].sort((left, right) => right[0] - left[0])
  const count = parts.reduce((sum, [, pieces]) => sum + pieces, 0)
  const total = parts.reduce((sum, [cut, pieces]) => sum + cut * pieces, 0)
  const detail = parts.map(([cut, pieces]) => `${pieces} × ${fmt(cut)} m`).join(', ')
  const cuts = parts.map(([length, pieces]) => ({ length, count: pieces, ends: [...labels.get(length)].join(' ili ') }))
  lines.push(line(section, item, count, 'kom', `${detail} · ukupno ${fmt(total)} m`, { priceId, meters: total, priceUnit: 'm', cuts }))
}

// Vrata na istom zidu koja zalaze jedna u druga.
function doorOverlaps(scene) {
  const doors = sceneDoors(scene)
  const labels = new Set()
  doors.forEach((a, i) => {
    doors.slice(i + 1).forEach((b) => {
      if (a.wall === b.wall && Math.abs(a.along - b.along) < (a.width + b.width) / 2 + 0.1) labels.add(wallFrame(a.wall, scene.dimensions).label.toLowerCase())
    })
  })
  return [...labels]
}

function line(section, item, quantity, unit, detail, extra = {}) {
  return { section, item, quantity, unit, detail, ...extra }
}

function roundCut(value) {
  return Math.ceil(value * 20 - 1e-9) / 20
}

function round1(value) {
  return Math.round(value * 10) / 10
}

function fmt(value) {
  return value.toFixed(2).replace('.', ',')
}
