import { randomBytes } from 'node:crypto'

// Pozivi za majstore i dobavljače materijala. Javne registracije nema: admin pravi poziv,
// link stiže imejlom ili ga admin prosledi sam, a nalog se otvara samo preko važećeg poziva.

const DAYS = 14
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const INVITE_KINDS = ['craftsman', 'partner']

let database

export function openInvites(db) {
  database = db
  database.exec(`
    CREATE TABLE IF NOT EXISTS invites (
      token TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      revoked_at TEXT
    );
  `)
}

function clean(value, max) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function present(row) {
  const now = new Date().toISOString()
  const state = row.used_at ? 'used' : row.revoked_at ? 'revoked' : row.expires_at < now ? 'expired' : 'open'
  return { token: row.token, kind: row.kind, email: row.email, name: row.name, createdAt: row.created_at, expiresAt: row.expires_at, usedAt: row.used_at, state }
}

export function createInvite(input) {
  const kind = INVITE_KINDS.includes(input.kind) ? input.kind : null
  const email = clean(input.email, 80).toLowerCase()
  if (!kind) return { error: 'Izaberi da li je poziv za majstora ili za dobavljača.' }
  if (!EMAIL.test(email)) return { error: 'Imejl mora biti pravi.' }
  const token = randomBytes(18).toString('hex')
  const now = new Date()
  database.prepare('INSERT INTO invites (token, kind, email, name, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    token,
    kind,
    email,
    clean(input.name, 80),
    now.toISOString(),
    new Date(now.getTime() + DAYS * 86_400_000).toISOString(),
  )
  return { invite: present(database.prepare('SELECT * FROM invites WHERE token = ?').get(token)) }
}

// Važeći poziv: nije iskorišćen, nije povučen i nije istekao.
export function openInvite(token, kind) {
  const row = database.prepare('SELECT * FROM invites WHERE token = ?').get(clean(token, 64))
  if (!row) return null
  const invite = present(row)
  if (invite.state !== 'open') return null
  if (kind && invite.kind !== kind) return null
  return invite
}

export function useInvite(token) {
  database.prepare('UPDATE invites SET used_at = ? WHERE token = ?').run(new Date().toISOString(), token)
}

export function revokeInvite(token) {
  database.prepare('UPDATE invites SET revoked_at = ? WHERE token = ? AND used_at IS NULL').run(new Date().toISOString(), clean(token, 64))
  return { invites: listInvites() }
}

export function listInvites() {
  return database.prepare('SELECT * FROM invites ORDER BY created_at DESC LIMIT 100').all().map(present)
}
