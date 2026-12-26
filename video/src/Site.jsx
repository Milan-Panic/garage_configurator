import { Easing } from 'remotion'
import { RAL_COLORS } from '@site/materials'
import { LogoMark } from '@site/components/SiteHeader'
import { CONDENSED, SANS } from './fonts.js'
import { linear, mix, ramp, T } from './timeline.js'

const INK = '#1f252a'
const TAPE = '#f5b800'
const COLORS = ['7016', '9002', '7035', '1015', '8004', '6005']

export function Header({ portrait }) {
  return (
    <div style={{ height: '100%', background: INK, color: 'white', display: 'flex', alignItems: 'flex-end', fontFamily: SANS }}>
      <div style={{ height: 104, flex: 1, display: 'flex', alignItems: 'center', gap: 20, padding: '0 48px' }}>
        <LogoMark size={60} />
        <div style={{ lineHeight: 1 }}>
          <div style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: 42 }}>Mera</div>
          <div style={{ fontSize: 21, color: '#98a0a8', marginTop: 5 }}>Montažni objekti po meri</div>
        </div>
        {!portrait && (
          <div style={{ display: 'flex', gap: 56, margin: '0 auto', height: '100%', fontSize: 28, fontWeight: 500, color: '#c2c7cd' }}>
            {['Gotovi modeli', 'Konfigurator', 'Majstori', 'Dozvole'].map((label, index) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', borderBottom: `6px solid ${index === 1 ? TAPE : 'transparent'}`, borderTop: '6px solid transparent', color: index === 1 ? 'white' : undefined }}>
                {label}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Mesta kontrola u panelu, da kursor pogodi tačno ono što se menja.
function spots(panel, portrait) {
  const pad = portrait ? 64 : 48
  const row = portrait ? [34, 156, 300] : [48, 216, 400, 570]
  const inner = panel.width - pad * 2
  const half = portrait ? (inner - 28) / 2 : inner
  return {
    pad,
    inner,
    half,
    width: row[0],
    color: row[1],
    roof: row[2],
    windows: portrait ? row[2] : row[3],
    windowsLeft: portrait ? pad + half + 28 : pad,
    price: portrait ? 446 : panel.height - 190,
  }
}

const Label = ({ children }) => <div style={{ fontSize: 28, color: '#515a63', height: 42 }}>{children}</div>

function Choice({ options, active, width }) {
  return (
    <div style={{ display: 'flex', width, height: 68, background: '#dcdfe3', borderRadius: 8, padding: 5, boxSizing: 'border-box' }}>
      {options.map((label, index) => (
        <div key={label} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 5, fontSize: 27, fontWeight: 500, background: index === active ? INK : 'transparent', color: index === active ? 'white' : INK }}>
          {label}
        </div>
      ))}
    </div>
  )
}

export function Panel({ frame, panel, portrait, scene, price }) {
  const s = spots(panel, portrait)
  const at = (scene.dimensions.width - 3) / 17
  const place = (top, left = s.pad) => ({ position: 'absolute', left, top })
  return (
    <div style={{ position: 'relative', height: '100%', background: '#f6f7f8', fontFamily: SANS, color: INK }}>
      <div style={{ ...place(s.width), width: s.inner }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', height: 50 }}>
          <span style={{ fontSize: 28, color: '#515a63' }}>Širina</span>
          <span style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: 44 }}>{scene.dimensions.width.toFixed(1).replace('.', ',')} m</span>
        </div>
        <div style={{ position: 'relative', height: 40, borderLeft: `3px solid ${INK}`, borderRight: `3px solid ${INK}` }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 18, height: 3, background: INK }} />
          <div style={{ position: 'absolute', left: `${at * 100}%`, top: 0, width: 26, height: 40, marginLeft: -13, background: TAPE, border: `3px solid ${INK}`, borderRadius: 4, boxSizing: 'border-box' }} />
        </div>
      </div>
      <div style={{ ...place(s.color), width: s.inner }}>
        <Label>Boja zidova</Label>
        <div style={{ display: 'flex', gap: 16 }}>
          {COLORS.map((id) => {
            const active = id === (scene.wallColor || '7016')
            return <div key={id} style={{ width: 66, height: 66, borderRadius: 8, background: RAL_COLORS.find((entry) => entry.id === id).hex, boxShadow: active ? `0 0 0 4px #f6f7f8, 0 0 0 8px ${TAPE}` : 'inset 0 0 0 2px #98a0a8' }} />
          })}
        </div>
      </div>
      <div style={place(s.roof)}>
        <Label>Krov</Label>
        <Choice options={['Jednovodni', 'Dvovodni']} active={scene.roof.kind === 'duo' ? 1 : 0} width={s.half} />
      </div>
      <div style={place(s.windows, s.windowsLeft)}>
        <Label>Prozori</Label>
        <Choice options={['Bez', 'Dva prozora']} active={scene.windows.length > 0 ? 1 : 0} width={s.half} />
      </div>
      <div style={{ ...place(s.price), width: s.inner, boxSizing: 'border-box', background: TAPE, borderRadius: 8, padding: '18px 28px' }}>
        <div style={{ fontSize: 25 }}>Okvirna cena materijala, sa PDV-om</div>
        <div style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: portrait ? 60 : 50, lineHeight: 1.15, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{price}</div>
      </div>
      {frame > T.site + 30 && frame < T.yard + 10 && <Cursor frame={frame} s={s} />}
    </div>
  )
}

function Cursor({ frame, s }) {
  const slider = (value) => [s.pad + ((value - 3) / 17) * s.inner, s.width + 72]
  const stops = [
    [T.site + 34, [s.inner * 0.8, s.price - 20]],
    [T.width[0] - 6, slider(5)],
    [T.width[0], slider(5)],
    [T.width[1], slider(6.4)],
    [T.color - 6, [s.pad + 82 + 36, s.color + 78]],
    [T.color + 6, [s.pad + 82 + 36, s.color + 78]],
    [T.roof - 6, [s.pad + s.half * 0.75, s.roof + 80]],
    [T.roof + 6, [s.pad + s.half * 0.75, s.roof + 80]],
    [T.windows - 6, [s.windowsLeft + s.half * 0.75, s.windows + 80]],
    [T.windows + 30, [s.windowsLeft + s.half * 0.75, s.windows + 80]],
  ]
  const next = Math.max(1, stops.findIndex(([at]) => at > frame) === -1 ? stops.length - 1 : stops.findIndex(([at]) => at > frame))
  const [from, a] = stops[next - 1]
  const [to, b] = stops[next]
  const t = ramp(frame, from, to, Easing.inOut(Easing.cubic))
  const clicks = [T.color, T.roof, T.windows]
  const click = clicks.find((at) => frame >= at && frame < at + 14)
  const pressed = (frame >= T.width[0] - 4 && frame <= T.width[1]) || clicks.some((at) => Math.abs(frame - at) < 4)
  return (
    <div style={{ position: 'absolute', left: mix(a[0], b[0], t), top: mix(a[1], b[1], t) }}>
      {click !== undefined && (
        <div style={{ position: 'absolute', left: -50, top: -50, width: 100, height: 100, borderRadius: 50, border: `5px solid ${TAPE}`, opacity: 1 - linear(frame, click, click + 14), transform: `scale(${mix(0.3, 1.1, linear(frame, click, click + 14))})` }} />
      )}
      <svg width="52" height="60" viewBox="0 0 26 30" style={{ position: 'absolute', transform: `scale(${pressed ? 0.85 : 1})`, transformOrigin: '0 0' }}>
        <path d="M1 1v22l6-5 4 9 4-2-4-8.500h8z" fill={INK} stroke="white" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export function EndCard({ frame, portrait }) {
  const show = (delay) => ({ opacity: ramp(frame, T.end + delay, T.end + delay + 16), transform: `translateY(${mix(30, 0, ramp(frame, T.end + delay, T.end + delay + 20, Easing.out(Easing.cubic)))}px)` })
  const size = portrait ? 118 : 128
  return (
    <div style={{ position: 'absolute', inset: 0, background: INK, color: 'white', fontFamily: SANS, clipPath: `inset(${(1 - ramp(frame, T.end, T.end + 20)) * 100}% 0 0 0)`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 44 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, ...show(10) }}>
        <LogoMark size={104} />
        <span style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: 92, lineHeight: 1 }}>Mera</span>
      </div>
      <div style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: size, lineHeight: 1.05, ...show(18) }}>
        Nacrtaj garažu u 3D.
        <br />
        Vidi cenu odmah.
      </div>
      <div style={{ background: TAPE, color: INK, borderRadius: 8, padding: '18px 36px', fontSize: portrait ? 44 : 46, fontWeight: 700, ...show(28) }}>konfigurator.12101988.xyz</div>
    </div>
  )
}
