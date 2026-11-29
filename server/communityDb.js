import { randomBytes } from 'node:crypto'

// Deljeni crteži (link za Viber i slično) i komentari ispod dozvola i vodiča.
// Komentar se vidi tek kad ga admin odobri, pa nema spama ni neproverenih saveta na strani.

const MAX_SCENE = 300_000
export const GUEST_KEY = /^gost-[a-f0-9]{24}$/

let database

export function openCommunity(db) {
  database = db
  database.exec(`
    CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      name TEXT NOT NULL,
      scene_json TEXT NOT NULL,
      channel TEXT NOT NULL,
      opens INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      topic TEXT NOT NULL,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      body TEXT NOT NULL,
      approved_at TEXT,
      reply TEXT NOT NULL DEFAULT '',
      replied_at TEXT
    );
    CREATE INDEX IF NOT EXISTS comments_topic ON comments (topic, approved_at);
  `)
}

function clean(value, max) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

// Ključ za upit bez naloga: tajni, služi i kao link za praćenje.
export function newGuestKey() {
  return `gost-${randomBytes(12).toString('hex')}`
}

/* ---------- Deljeni crteži ---------- */

export function createShare(input) {
  const scene = input?.scene
  if (!scene || typeof scene !== 'object' || !scene.dimensions) return { error: 'Crtež nije poslat.' }
  const json = JSON.stringify(scene)
  if (json.length > MAX_SCENE) return { error: 'Crtež je prevelik za deljenje.' }
  const id = randomBytes(5).toString('hex')
  const channel = ['viber', 'share', 'copy'].includes(input.channel) ? input.channel : 'copy'
  database.prepare('INSERT INTO shares (id, created_at, name, scene_json, channel) VALUES (?, ?, ?, ?, ?)').run(id, new Date().toISOString(), clean(input.name, 80), json, channel)
  return { id }
}

export function openShare(id) {
  const row = database.prepare('SELECT * FROM shares WHERE id = ?').get(clean(id, 20))
  if (!row) return null
  database.prepare('UPDATE shares SET opens = opens + 1 WHERE id = ?').run(row.id)
  return { id: row.id, name: row.name, scene: JSON.parse(row.scene_json) }
}

// Koliko ljudi koristi deljenje: test da li je dugme za Viber vredno.
export function shareStats() {
  const rows = database.prepare('SELECT channel, COUNT(*) AS count, SUM(opens) AS opens FROM shares GROUP BY channel').all()
  const last30 = database.prepare('SELECT COUNT(*) AS count FROM shares WHERE created_at >= ?').get(new Date(Date.now() - 30 * 86_400_000).toISOString()).count
  return { channels: rows.map((row) => ({ channel: row.channel, count: row.count, opens: row.opens || 0 })), last30 }
}

/* ---------- Komentari ---------- */

const TOPIC = /^[a-z0-9-]{2,60}$/

function presentComment(row, admin = false) {
  const view = { id: row.id, createdAt: row.created_at, name: row.name, city: row.city, body: row.body, reply: row.reply || '', repliedAt: row.replied_at || null }
  if (admin) {
    view.topic = row.topic
    view.approved = Boolean(row.approved_at)
  }
  return view
}

export function createComment(input) {
  const topic = clean(input.topic, 60)
  if (!TOPIC.test(topic)) return { error: 'Nepoznata tema.' }
  const name = clean(input.name, 40)
  const body = String(input.body ?? '').trim().slice(0, 1500)
  if (!name || body.length < 10) return { error: 'Upiši ime i pitanje ili iskustvo (bar 10 znakova).' }
  const id = `kom-${Date.now().toString(36)}${randomBytes(2).toString('hex')}`
  database.prepare('INSERT INTO comments (id, created_at, topic, name, city, body) VALUES (?, ?, ?, ?, ?, ?)').run(id, new Date().toISOString(), topic, name, clean(input.city, 60), body)
  return { ok: true }
}

export function topicComments(topic) {
  return database.prepare('SELECT * FROM comments WHERE topic = ? AND approved_at IS NOT NULL ORDER BY created_at DESC LIMIT 100').all(clean(topic, 60)).map((row) => presentComment(row))
}

export function adminComments() {
  return database.prepare('SELECT * FROM comments ORDER BY approved_at IS NOT NULL, created_at DESC LIMIT 200').all().map((row) => presentComment(row, true))
}

export function moderateComment(id, input) {
  const row = database.prepare('SELECT * FROM comments WHERE id = ?').get(clean(id, 60))
  if (!row) return { error: 'Komentar nije pronađen.' }
  if (input.remove) {
    database.prepare('DELETE FROM comments WHERE id = ?').run(row.id)
    return { comments: adminComments() }
  }
  const approvedAt = input.approved ? row.approved_at || new Date().toISOString() : null
  const reply = Object.hasOwn(input, 'reply') ? String(input.reply ?? '').trim().slice(0, 1500) : row.reply
  const repliedAt = reply ? (reply === row.reply ? row.replied_at : new Date().toISOString()) : null
  database.prepare('UPDATE comments SET approved_at = ?, reply = ?, replied_at = ? WHERE id = ?').run(approvedAt, reply, repliedAt, row.id)
  return { comments: adminComments() }
}

export function pendingComments() {
  return database.prepare('SELECT COUNT(*) AS count FROM comments WHERE approved_at IS NULL').get().count
}

// Posle prijave upiti poslati bez naloga prelaze na nalog, pa kupac može da potvrdi posao i oceni ga.
export function claimGuest(key, userId) {
  if (!GUEST_KEY.test(String(key || '')) || !userId) return 0
  const a = database.prepare('UPDATE inquiries SET customer_key = ? WHERE customer_key = ?').run(userId, key).changes
  const b = database.prepare('UPDATE partner_leads SET customer_key = ? WHERE customer_key = ?').run(userId, key).changes
  return Number(a) + Number(b)
}
