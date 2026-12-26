// Asistent na sajtu: kratko znanje (chatKnowledge.js) i poziv modelu preko Groq-a.
// Ključ stoji u .env (GROQ_API_KEY), nije u git-u i nikad ne ide u pregledač.
// Razgovor se na serveru ne čuva.
import fs from 'node:fs/promises'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { KNOWLEDGE, RULES } from './chatKnowledge.js'

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'
const MAX_MESSAGE = 500
const MAX_HISTORY = 6
const DOWN = 'Asistent trenutno nije dostupan. Pokušaj ponovo kasnije.'

// .env se čita pri svakoj poruci, pa promena ključa ne traži ponovno pokretanje.
async function settings(root) {
  const text = await fs.readFile(path.resolve(root, '.env'), 'utf8').catch(() => '')
  const env = { ...parseEnv(text), ...process.env }
  return { key: env.GROQ_API_KEY || '', model: env.GROQ_MODEL || 'openai/gpt-oss-120b' }
}

// Model ponekad ubaci ćirilično slovo usred latinične reči.
const CYRILLIC = 'абвгдђежзијклљмнњопрстћуфхцчџш'
const LATIN = 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')
function toLatin(text) {
  return text.replace(/[Ѐ-ӿ]/g, (letter) => {
    const small = letter.toLowerCase()
    const latin = LATIN[CYRILLIC.indexOf(small)] ?? letter
    return letter === small ? latin : latin.charAt(0).toUpperCase() + latin.slice(1)
  })
}

function cleanHistory(list) {
  return (Array.isArray(list) ? list : [])
    .slice(-MAX_HISTORY)
    .filter((entry) => ['user', 'assistant'].includes(entry?.role) && typeof entry.content === 'string')
    .map(({ role, content }) => ({ role, content: content.slice(0, 800) }))
}

// Vraća { status, body } za sendJson.
export async function answerChat(root, raw) {
  const message = typeof raw.message === 'string' ? raw.message.trim() : ''
  if (!message || message.length > MAX_MESSAGE) return { status: 400, body: { error: `Poruka treba da ima od 1 do ${MAX_MESSAGE} znakova.` } }

  const { key, model } = await settings(root)
  if (!key) {
    console.error('Asistent: nedostaje GROQ_API_KEY u .env')
    return { status: 503, body: { error: DOWN } }
  }

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_completion_tokens: 1024,
        temperature: 0.2,
        reasoning_effort: 'low',
        include_reasoning: false,
        messages: [{ role: 'system', content: `${RULES}\n\n${KNOWLEDGE}` }, ...cleanHistory(raw.history), { role: 'user', content: message }],
      }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) {
      console.error(`Asistent: Groq HTTP ${response.status}`)
      if (response.status === 429) return { status: 429, body: { error: 'Trenutno ima previše pitanja. Pokušaj ponovo za minut.' } }
      return { status: 502, body: { error: DOWN } }
    }
    const data = await response.json()
    const reply = toLatin(String(data.choices?.[0]?.message?.content ?? '')).trim()
    return reply ? { status: 200, body: { reply } } : { status: 502, body: { error: DOWN } }
  } catch (error) {
    console.error(`Asistent: ${error.name}`)
    return { status: 502, body: { error: DOWN } }
  }
}
