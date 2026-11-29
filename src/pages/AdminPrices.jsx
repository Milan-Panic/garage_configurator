import { useEffect, useState } from 'react'
import { useOfferPartners } from '../partners'
import { formatDin, mergePrices } from '../prices'

// Osnovne cene materijala u adminu. Računica ih koristi dok kupac ne izabere ponudu dobavljača;
// ispod svake stavke su cene aktivnih dobavljača, radi poređenja.
export function AdminPrices({ token }) {
  const [prices, setPrices] = useState(() => mergePrices(null))
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const partners = useOfferPartners()

  useEffect(() => {
    fetch('/api/prices')
      .then((response) => response.json())
      .then((payload) => setPrices(mergePrices(payload.prices)))
      .catch(() => setError('Cene nisu učitane. Prikazane su početne.'))
  }, [])

  const groups = []
  prices.forEach((item) => {
    const group = groups.find((entry) => entry.name === item.group)
    if (group) group.items.push(item)
    else groups.push({ name: item.group, items: [item] })
  })

  function setPrice(id, value) {
    const price = Number(String(value).replace(',', '.'))
    setPrices((current) => current.map((item) => (item.id === id ? { ...item, price: Number.isFinite(price) ? price : 0 } : item)))
  }

  async function save() {
    setStatus('')
    setError('')
    try {
      const response = await fetch('/api/prices', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prices }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Cene nisu sačuvane.')
      setPrices(mergePrices(payload.prices))
      setStatus('Cene su sačuvane. Računica i upiti posle ovoga koriste ove iznose.')
    } catch (reason) {
      setError(reason.message || 'Cene nisu sačuvane.')
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-stone-950">Osnovne cene materijala</h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-700">
          Računica koristi ove cene dok kupac ne izabere ponudu dobavljača materijala. Kad izabere dobavljača, za taj paket važe njegove cene. Svaka stavka ima cenu po jedinici mere:
          prozor, krilo i rolo vrata po površini otvora, bočna vrata po komadu. Ispod stavke su cene aktivnih dobavljača.
        </p>
      </div>
      {groups.map((group) => (
        <div key={group.name} className="rounded-xl border border-stone-300 bg-white p-4">
          <h3 className="font-semibold text-stone-950">{group.name}</h3>
          <div className="mt-3 space-y-2">
            {group.items.map((item) => (
              <label key={item.id} className="grid grid-cols-[1fr_140px] items-center gap-3 text-sm">
                <span>
                  {item.name}
                  <span className="ml-2 text-stone-500">po {item.unit}</span>
                  {partners.some((partner) => partner.prices[item.id] > 0) && (
                    <span className="block text-xs text-stone-500">
                      {partners
                        .filter((partner) => partner.prices[item.id] > 0)
                        .map((partner) => `${partner.name} ${formatDin(partner.prices[item.id])}`)
                        .join(' · ')}
                    </span>
                  )}
                </span>
                <input
                  inputMode="decimal"
                  aria-label={`${item.name} cena`}
                  value={item.price}
                  onChange={(event) => setPrice(item.id, event.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2"
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      {error && <p className="text-sm text-red-700">{error}</p>}
      {status && <p className="text-sm text-emerald-900">{status}</p>}
      <button type="button" onClick={save} className="sticky bottom-3 rounded-lg bg-stone-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
        Sačuvaj cene
      </button>
    </section>
  )
}
