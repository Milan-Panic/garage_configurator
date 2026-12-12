import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// Radovi izvođača: fotografije objekata koje je firma ili majstor uradio, po vrsti objekta.
// Za razliku od ocena, ove šalje sam izvođač, pa galerija to i piše.
const MAX_PHOTO = 2_500_000
const MAX_WORKS = 24
const PHOTO_NAME = /^rad-[a-z0-9]+\.jpg$/
export const WORK_CATEGORIES = ['garaze', 'nadstresnice', 'terase', 'ostave', 'radionice', 'servis', 'magacini', 'poljoprivreda', 'poslovni', 'hobi', 'konstrukcija']

let database
let photoDir

export function openWorks(db, root) {
  database = db
  photoDir = path.resolve(root, 'data/works')
  fs.mkdirSync(photoDir, { recursive: true })
  database.exec(`
    CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      kind TEXT NOT NULL,
      target_id TEXT NOT NULL,
      category TEXT NOT NULL,
      caption TEXT NOT NULL,
      city TEXT NOT NULL,
      photo TEXT NOT NULL,
      hidden_at TEXT
    );
    CREATE INDEX IF NOT EXISTS works_target ON works (kind, target_id);
  `)
}

function clean(value, max) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function present(row, admin = false) {
  return {
    id: row.id,
    createdAt: row.created_at,
    kind: row.kind,
    targetId: row.target_id,
    category: row.category,
    caption: row.caption,
    city: row.city,
    photo: `/api/work-photos/${row.photo}`,
    ...(admin ? { hidden: Boolean(row.hidden_at) } : {}),
  }
}

export function addWork(kind, targetId, input) {
  const category = WORK_CATEGORIES.includes(input.category) ? input.category : null
  if (!category) return { error: 'Izaberi vrstu objekta.' }
  const count = database.prepare('SELECT COUNT(*) AS count FROM works WHERE kind = ? AND target_id = ?').get(kind, targetId).count
  if (count >= MAX_WORKS) return { error: `Najviše ${MAX_WORKS} fotografija. Obriši neku staru.` }
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(input.photo || ''))
  if (!match) return { error: 'Fotografija mora biti JPEG.' }
  const buffer = Buffer.from(match[1], 'base64')
  if (buffer.length > MAX_PHOTO) return { error: 'Fotografija je prevelika.' }
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return { error: 'Fotografija mora biti JPEG.' }
  const name = `rad-${Date.now().toString(36)}${randomBytes(3).toString('hex')}.jpg`
  fs.writeFileSync(path.join(photoDir, name), buffer)
  const id = `rad-${Date.now().toString(36)}${randomBytes(2).toString('hex')}`
  database.prepare('INSERT INTO works (id, created_at, kind, target_id, category, caption, city, photo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, new Date().toISOString(), kind, targetId, category, clean(input.caption, 140), clean(input.city, 60), name)
  return { works: worksOf(kind, targetId, true) }
}

export function removeWork(kind, targetId, id) {
  const row = database.prepare('SELECT * FROM works WHERE id = ? AND kind = ? AND target_id = ?').get(clean(id, 60), kind, targetId)
  if (!row) return { error: 'Fotografija nije pronađena.' }
  database.prepare('DELETE FROM works WHERE id = ?').run(row.id)
  fs.rmSync(path.join(photoDir, row.photo), { force: true })
  return { works: worksOf(kind, targetId, true) }
}

// own: izvođač vidi i sakrivene, da zna šta admin nije pustio.
export function worksOf(kind, targetId, own = false) {
  const rows = database.prepare(`SELECT * FROM works WHERE kind = ? AND target_id = ? ${own ? '' : 'AND hidden_at IS NULL'} ORDER BY created_at DESC`).all(kind, targetId)
  return rows.map((row) => present(row, own))
}

export function galleryWorks(limit = 96) {
  return database.prepare('SELECT * FROM works WHERE hidden_at IS NULL ORDER BY created_at DESC LIMIT ?').all(limit).map((row) => present(row))
}

export function adminWorks() {
  return database.prepare('SELECT * FROM works ORDER BY created_at DESC LIMIT 200').all().map((row) => present(row, true))
}

export function setWorkHidden(id, hidden) {
  const row = database.prepare('SELECT id FROM works WHERE id = ?').get(clean(id, 60))
  if (!row) return { error: 'Fotografija nije pronađena.' }
  database.prepare('UPDATE works SET hidden_at = ? WHERE id = ?').run(hidden ? new Date().toISOString() : null, row.id)
  return { works: adminWorks() }
}

export function workPhotoPath(name) {
  const file = path.basename(String(name || ''))
  return PHOTO_NAME.test(file) ? path.join(photoDir, file) : null
}
