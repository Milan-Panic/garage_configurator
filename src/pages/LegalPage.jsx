import { useMeta } from '../meta'
import { navigate } from '../nav'
import { LEGAL_UPDATED, OWNER, PRIVACY_PATH, TERMS_PATH } from '../legal'

function Link({ to, children }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        event.preventDefault()
        navigate(to)
      }}
      className="underline"
    >
      {children}
    </a>
  )
}

function Page({ title, children }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-10 text-[16px] leading-relaxed text-stone-800 md:px-6">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-950">{title}</h1>
      <p className="mt-1 text-sm text-stone-500">Poslednja izmena: {LEGAL_UPDATED}</p>
      {children}
    </article>
  )
}

function H2({ children }) {
  return <h2 className="mt-8 text-xl font-semibold text-stone-950">{children}</h2>
}

function List({ items }) {
  return (
    <ul className="mt-2 list-disc space-y-1.5 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

// Dok vlasnik ne upiše podatke u src/legal.js, umesto njih stoji upadljiva oznaka.
function Missing({ value, label }) {
  if (value) return value
  return <span className="rounded bg-amber-100 px-1 text-amber-900">{label} (upisuje se)</span>
}

function Owner() {
  return (
    <div className="mt-3 rounded-xl border border-stone-300 bg-white p-4 text-sm">
      <p>
        Vlasnik sajta: <Missing value={OWNER.name} label="ime i prezime" />
        {OWNER.city ? `, ${OWNER.city}` : ''}
      </p>
      {OWNER.email && (
        <p>
          Kontakt:{' '}
          <a href={`mailto:${OWNER.email}`} className="underline">
            {OWNER.email}
          </a>
        </p>
      )}
    </div>
  )
}

export function TermsPage() {
  useMeta({ title: 'Uslovi korišćenja', description: 'Šta Mera jeste i šta nije: informativni alat i posrednik između kupaca, firmi i majstora.' })
  return (
    <Page title="Uslovi korišćenja">
      <p className="mt-4">
        Korišćenjem sajta prihvataš ove uslove. Napisani su jednostavno, da se zna šta sajt nudi, a šta ne. Ako se s nečim ne slažeš, nemoj
        koristiti sajt.
      </p>
      <Owner />

      <H2>Šta je Mera</H2>
      <p className="mt-2">
        Mera je alat za osmišljavanje montažnih objekata (garaže, nadstrešnice, šupe, hale i slično) i mesto gde kupac šalje upit firmama i
        majstorima. Mera ne prodaje objekte, ne izvodi radove i nije strana u ugovoru između kupca i izvođača.
      </p>

      <H2>Cene su procena, ne ponuda</H2>
      <List
        items={[
          'Sve cene na sajtu su okvirne. Izračunate su iz prosečnih cena materijala i rada i služe da se dobije red veličine.',
          'Okvirna cena nije ponuda u smislu Zakona o obligacionim odnosima i ne obavezuje ni Meru ni firmu.',
          'Obavezujuću cenu daje firma ili majstor u svojoj ponudi, posle provere mera, lokacije i terena.',
        ]}
      />

      <H2>Preseci, crteži i količine nisu projekat</H2>
      <List
        items={[
          'Preseci profila, provera nosača, crteži, spisak profila, raspored rezanja i lista za nabavku su pojednostavljena procena.',
          'To nije projekat konstrukcije ni statički proračun po SRPS EN standardima i ne zamenjuje ih.',
          'Pre izrade, a obavezno za rešenje o odobrenju i građevinsku dozvolu, konstrukciju mora da proveri i potpiše ovlašćeni inženjer sa licencom.',
          'Ko gradi po podacima sa sajta bez takve provere, radi to na sopstvenu odgovornost.',
        ]}
      />

      <H2>Dozvole i propisi</H2>
      <p className="mt-2">
        Tekstovi o dozvolama, uključujući stranu <Link to="/dozvole">Dozvole</Link>, su informativni i nisu pravni savet. Propisi se menjaju, a
        lokalni planovi se razlikuju od opštine do opštine. Pre gradnje proveri šta važi za tvoju parcelu u lokalnoj upravi ili kod projektanta.
      </p>

      <H2>Firme i majstori</H2>
      <List
        items={[
          'Firme i majstori na sajtu su samostalni. Ugovor o izradi, montaži, ceni, roku, avansu i garanciji kupac sklapa direktno sa njima.',
          'Garancije, rokove i uslove sa profila daje firma ili majstor, ne Mera.',
          'Mera ne odgovara za kvalitet, rokove, cenu ni štetu iz posla između kupca i izvođača. Pre ugovora proveri izvođača, traži pisanu ponudu i račun.',
          'Oznake kao što su „PIB proveren“ ili broj završenih poslova znače samo ono što piše: ne jamče kvalitet rada.',
        ]}
      />

      <H2>Upiti</H2>
      <p className="mt-2">
        Upit je besplatan i ne obavezuje kupca. Kad pošalješ upit, tvoje ime, kontakt, napomena i projekat idu izabranim firmama ili majstorima da
        bi ti odgovorili. Detalje o podacima piše u <Link to={PRIVACY_PATH}>politici privatnosti</Link>.
      </p>

      <H2>Komentari, ocene i fotografije</H2>
      <List
        items={[
          'Za ono što objaviš (komentar, ocenu, fotografiju) odgovaraš ti. Objavi samo istinito i samo fotografije koje si sam napravio ili imaš pravo da ih objaviš.',
          'Nije dozvoljeno vređanje, lažne ocene, reklame, tuđi lični podaci ni sadržaj koji krši zakon.',
          'Mera komentare odobrava pre objave i može da ukloni ili sakrije sadržaj koji krši ova pravila, bez obrazloženja.',
          'Objavom daješ Meri besplatno pravo da sadržaj prikazuje na sajtu, uz tvoje ime i mesto kako si ih upisao. Ako želiš da se nešto ukloni, javi se vlasniku sajta.',
          'Firme i majstori koji objavljuju radove garantuju da imaju pravo na te fotografije.',
          'Oznaka „Pisani uslovi“ je izjava firme ili majstora o tome kako radi. Mera je ne proverava i ne garantuje za nju; ako se izjava ne poštuje, Mera skida oznaku.',
        ]}
      />

      <H2>Nalog</H2>
      <p className="mt-2">
        Za čuvanje projekata i praćenje upita treba nalog. Čuvaj lozinku; za ono što se uradi sa tvog naloga odgovaraš ti. Nalog možeš da obrišeš
        sam, na strani Nalog.
      </p>

      <H2>Naplata</H2>
      <p className="mt-2">
        Kupac sajt koristi besplatno i Meri ništa ne plaća: ni konfigurator, ni crteže i spisak materijala, ni upite i kontakt sa majstorom. Majstori i
        firme imaju poseban dogovor sa Merom za poslove koje dobiju preko sajta. Cenu radova i plaćanje kupac dogovara direktno sa majstorom ili firmom.
      </p>

      <H2>Odgovornost</H2>
      <p className="mt-2">
        Sajt se daje takav kakav jeste. Trudimo se da podaci budu tačni, ali ne garantujemo da su potpuni, tačni ili primenljivi na tvoj slučaj.
        U meri u kojoj zakon dozvoljava, Mera ne odgovara za štetu nastalu oslanjanjem na procene, crteže i tekstove sa sajta. Ovo ne ograničava
        prava potrošača koja se ugovorom ne mogu isključiti.
      </p>

      <H2>Izmene</H2>
      <p className="mt-2">
        Uslovi mogu da se menjaju; datum poslednje izmene piše na vrhu. Na odnose iz korišćenja sajta primenjuje se pravo Republike Srbije.
      </p>
    </Page>
  )
}

export function PrivacyPage() {
  useMeta({ title: 'Politika privatnosti', description: 'Koje podatke Mera čuva, zašto, kome ih daje i kako ih obrisati.' })
  return (
    <Page title="Politika privatnosti">
      <p className="mt-4">
        Ovde piše koje podatke o tebi sajt čuva, zašto, kome ih daje i kako da ih obrišeš, u skladu sa Zakonom o zaštiti podataka o ličnosti.
      </p>
      <H2>Ko odgovara za podatke</H2>
      <Owner />

      <H2>Koje podatke čuvamo i zašto</H2>
      <List
        items={[
          <><strong>Nalog:</strong> ime, imejl, telefon ako ga upišeš, lozinka (samo u šifrovanom obliku koji se ne može vratiti) i sačuvani projekti. Ako se prijaviš preko Google-a, čuvamo i Google oznaku naloga. Svrha: da sačuvaš projekte i pratiš upite.</>,
          <><strong>Upit firmi ili majstoru:</strong> ime i prezime, telefon, imejl, napomena, projekat i skice ili fotografije koje priložiš. Svrha: da ti izvođač odgovori i pošalje ponudu.</>,
          <><strong>Komentari:</strong> ime, mesto i tekst. Objavljuju se javno posle odobrenja.</>,
          <><strong>Ocene:</strong> ime, mesto, ocena, komentar i fotografija ako je priložiš. Objavljuju se javno na profilu izvođača.</>,
          <><strong>Firme i majstori:</strong> podaci sa profila (naziv, mesto, telefon, imejl, sajt, opis, radovi) i javno su vidljivi kupcima.</>,
          <><strong>Imejlovi koje sajt šalje:</strong> čuvamo zapis o poslatom imejlu (primalac, naslov, tekst) da bismo mogli da proverimo da li je stigao.</>,
        ]}
      />
      <p className="mt-2">
        Osnov za obradu je tvoj zahtev (nalog, upit) i tvoj pristanak kad nešto objaviš. Ne prodajemo podatke i ne koristimo ih za reklame.
      </p>

      <H2>Kome idu podaci</H2>
      <List
        items={[
          'Firmama i majstorima kojima pošalješ upit: dobijaju tvoje ime, kontakt, napomenu i projekat. Od tog trenutka i oni odgovaraju za te podatke.',
          'Pružaocima usluga bez kojih sajt ne radi: smeštaj servera i isporuka sajta (Cloudflare), slanje imejlova i, ako se prijaviš preko Google-a, Google.',
          'Asistent na sajtu: pitanja koja mu napišeš obrađuje AI servis Groq da bi odgovorio. Mera taj razgovor ne čuva. Ne upisuj lične podatke.',
          'Slova na sajtu se učitavaju sa Google Fonts servisa, pa Google pri otvaranju strane vidi tvoju IP adresu.',
          'Državnim organima, samo kad to zakon zahteva.',
        ]}
      />

      <H2>Kolačići i podaci u pregledaču</H2>
      <p className="mt-2">
        Sajt ne koristi kolačiće za reklame ni praćenje i nema analitiku trećih strana. Koristi samo ono što je potrebno da radi:
      </p>
      <List
        items={[
          'kolačić za prijavu na nalog,',
          'lokalnu memoriju pregledača za nacrt projekta, započet kviz, listu objekata za upit i link za praćenje upita bez naloga,',
          'nasumičnu oznaku posetioca, bez imena, da se broji koliko ljudi je pogledalo koji model.',
        ]}
      />
      <p className="mt-2">Sve to možeš da obrišeš brisanjem podataka sajta u pregledaču.</p>

      <H2>Koliko dugo</H2>
      <p className="mt-2">
        Podatke naloga čuvamo dok nalog postoji. Upite, komentare i ocene čuvamo dok su potrebni za svrhu zbog koje su dati ili dok ne zatražiš
        brisanje, osim kad zakon traži duže čuvanje.
      </p>

      <H2>Tvoja prava</H2>
      <List
        items={[
          'da saznaš koje podatke o tebi imamo i dobiješ kopiju,',
          'da ispraviš netačne podatke,',
          'da tražiš brisanje: nalog brišeš sam na strani Nalog, a za ostalo se javi vlasniku sajta,',
          'da povučeš pristanak i uložiš prigovor na obradu,',
          <>da podneseš pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti (<a href="https://www.poverenik.rs" target="_blank" rel="noopener" className="underline">poverenik.rs</a>).</>,
        ]}
      />

      <H2>Izmene</H2>
      <p className="mt-2">
        Ako se promeni šta čuvamo ili kome dajemo, izmenićemo ovu stranu; datum piše na vrhu. Vidi i <Link to={TERMS_PATH}>uslove korišćenja</Link>.
      </p>
    </Page>
  )
}
