// Muzika za film, napravljena u kodu: nema tuđih snimaka, pa ni tuđih prava.
// node scripts/muzika.mjs public/muzika.wav
import fs from 'node:fs'

const RATE = 44100
const SECONDS = 34.2
const BEAT = 0.6 // 100 u minuti: takt je 2,4 s, tj. 72 kadra
const BAR = BEAT * 4
const total = Math.ceil(SECONDS * RATE)
const left = new Float32Array(total)
const right = new Float32Array(total)
let seed = 7
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)

function add(start, samples, gain, pan = 0) {
  const from = Math.round(start * RATE)
  const l = gain * Math.cos(((pan + 1) * Math.PI) / 4)
  const r = gain * Math.sin(((pan + 1) * Math.PI) / 4)
  for (let i = 0; i < samples.length && from + i < total; i += 1) {
    if (from + i < 0) continue
    left[from + i] += samples[i] * l
    right[from + i] += samples[i] * r
  }
}

// Trzaj žice (Karplus–Strong).
function pluck(midi, seconds, bright = 0.5) {
  const size = RATE / hz(midi) - 0.5
  const n = Math.floor(size)
  const mixIn = size - n
  const line = new Float32Array(n + 1)
  let low = 0
  for (let i = 0; i <= n; i += 1) line[i] = low += (random() - low) * bright
  const out = new Float32Array(Math.round(seconds * RATE))
  let index = 0
  let previous = 0
  for (let i = 0; i < out.length; i += 1) {
    const current = line[index]
    const following = line[(index + 1) % (n + 1)]
    const value = current * (1 - mixIn) + following * mixIn
    line[index] = 0.996 * (0.5 * value + 0.5 * previous)
    previous = value
    index = (index + 1) % (n + 1)
    out[i] = value * Math.min(1, i / 60) * Math.min(1, (out.length - i) / 3000)
  }
  return out
}

function tone(midi, seconds, attack, release, parts) {
  const out = new Float32Array(Math.round(seconds * RATE))
  const f = hz(midi)
  for (let i = 0; i < out.length; i += 1) {
    const t = i / RATE
    const envelope = Math.min(1, t / attack) * Math.min(1, (seconds - t) / release)
    out[i] = envelope * parts.reduce((sum, [ratio, gain]) => sum + gain * Math.sin(2 * Math.PI * f * ratio * t), 0)
  }
  return out
}

function kick() {
  const out = new Float32Array(RATE * 0.3)
  let phase = 0
  for (let i = 0; i < out.length; i += 1) {
    const t = i / RATE
    phase += (2 * Math.PI * (48 + 80 * Math.exp(-t * 35))) / RATE
    out[i] = Math.sin(phase) * Math.exp(-t * 14)
  }
  return out
}

function noise(seconds, decay, keep) {
  const out = new Float32Array(Math.round(seconds * RATE))
  let last = 0
  for (let i = 0; i < out.length; i += 1) {
    const value = random()
    out[i] = (value - last * keep) * Math.exp((-i / RATE) * decay)
    last = value
  }
  return out
}

// G, D, Em, C
const CHORDS = [
  { bass: 43, notes: [55, 59, 62, 67, 71] },
  { bass: 38, notes: [54, 57, 62, 66, 69] },
  { bass: 40, notes: [55, 59, 64, 67, 71] },
  { bass: 36, notes: [55, 60, 64, 67, 72] },
]
const PATTERN = [0, 2, 3, 1, 4, 2, 3, 1]
const MELODY = { 5: [74, 71, 69], 6: [71, 67, 66], 7: [67, 71, 74], 8: [76, 74, 72], 9: [74, 71, 69], 10: [71, 67, 66], 11: [67, 71, 74], 12: [76, 74, 79] }

for (let bar = 0; bar < 13; bar += 1) {
  const chord = CHORDS[bar % 4]
  const start = bar * BAR
  const full = bar >= 5 && bar !== 9 // dvorište; u garaži kratko utiša
  PATTERN.forEach((step, index) => {
    if (bar === 0 && index % 2) return
    const swing = random() * 0.006
    add(start + index * (BEAT / 2) + swing, pluck(chord.notes[step], 1.8, 0.45), index % 4 === 0 ? 0.42 : 0.3, index % 2 ? 0.35 : -0.3)
  })
  if (bar >= 2) {
    add(start, tone(chord.bass, BEAT * 1.9, 0.01, 0.4, [[1, 0.8], [2, 0.25], [3, 0.08]]), 0.3)
    add(start + BEAT * 2.5, tone(chord.bass, BEAT * 1.4, 0.01, 0.3, [[1, 0.8], [2, 0.25], [3, 0.08]]), 0.26)
    chord.notes.slice(0, 3).forEach((note, index) => add(start, tone(note, BAR + 0.5, 0.5, 0.6, [[1, 0.5], [1.004, 0.4], [2, 0.12]]), 0.05, index * 0.6 - 0.6))
  }
  if (bar >= 2 && bar !== 9) {
    for (let beat = 0; beat < 4; beat += 1) {
      if (beat % 2 === 0) add(start + beat * BEAT, kick(), full ? 0.55 : 0.4)
      else add(start + beat * BEAT, noise(0.16, 34, 0.5), full ? 0.17 : 0.1, 0.1)
      if (full) for (const half of [0, 0.5]) add(start + (beat + half) * BEAT, noise(0.06, 80, 0.95), half ? 0.05 : 0.03, 0.4)
    }
  }
  MELODY[bar]?.forEach((note, index) => add(start + [0, 1.5, 3][index] * BEAT, tone(note + 12, 1.1, 0.005, 0.9, [[1, 0.7], [2, 0.15], [4, 0.08]]).map((s, i) => s * Math.exp((-i / RATE) * 3.5)), 0.17, 0.2))
}
// Završni akord na završnoj karti.
CHORDS[0].notes.forEach((note, index) => add(13 * BAR + index * 0.035, pluck(note, 2.9, 0.5), 0.42, index * 0.3 - 0.6))
add(13 * BAR, tone(43, 2.8, 0.01, 2.2, [[1, 0.8], [2, 0.25]]), 0.32)
add(13 * BAR, kick(), 0.5)

// Malo prostora: tri kratka odjeka, naizmenično levo i desno.
for (const [delay, gain] of [[0.031, 0.16], [0.047, 0.13], [0.073, 0.1]]) {
  const shift = Math.round(delay * RATE)
  for (let i = total - 1; i >= shift; i -= 1) {
    const l = left[i - shift]
    left[i] += right[i - shift] * gain
    right[i] += l * gain
  }
}

let peak = 0
for (let i = 0; i < total; i += 1) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
const data = Buffer.alloc(total * 4)
for (let i = 0; i < total; i += 1) {
  const fade = Math.min(1, (total - i) / (RATE * 0.8))
  const shape = (value) => Math.round((Math.tanh((value / peak) * 1.7) / Math.tanh(1.7)) * 0.85 * fade * 32767)
  data.writeInt16LE(shape(left[i]), i * 4)
  data.writeInt16LE(shape(right[i]), i * 4 + 2)
}
const head = Buffer.alloc(44)
head.write('RIFF', 0)
head.writeUInt32LE(36 + data.length, 4)
head.write('WAVEfmt ', 8)
head.writeUInt32LE(16, 16)
head.writeUInt16LE(1, 20)
head.writeUInt16LE(2, 22)
head.writeUInt32LE(RATE, 24)
head.writeUInt32LE(RATE * 4, 28)
head.writeUInt16LE(4, 32)
head.writeUInt16LE(16, 34)
head.write('data', 36)
head.writeUInt32LE(data.length, 40)
fs.writeFileSync(process.argv[2], Buffer.concat([head, data]))
console.log(`vrh pre obrade ${peak.toFixed(2)}, ${SECONDS} s`)
