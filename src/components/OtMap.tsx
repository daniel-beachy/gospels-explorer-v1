import { useEffect, useMemo, useRef, useState } from 'react'
import type { G, Index, OtLinkMeta, OtMeta, OtSide } from '../data'
import { ABBR, GOSPELS, NAME, OT_KIND, otClose, otHref, prettyRefs } from '../data'

const SHORT: Record<string, string> = {
  Genesis: 'Gen', Exodus: 'Exod', Leviticus: 'Lev', Numbers: 'Num', Deuteronomy: 'Deut', '2 Samuel': '2 Sam', Psalm: 'Psalms',
  Isaiah: 'Isa', Jeremiah: 'Jer', Daniel: 'Dan', Hosea: 'Hos', Jonah: 'Jon', Micah: 'Mic', Zechariah: 'Zech', Malachi: 'Mal',
}
const FULL = (name: string) => (name === 'Psalm' ? 'Psalms' : name)
export const CLOSE_LABEL: Record<OtSide, [string, string, string]> = {
  g: ['mostly other words', 'more than half the same words', 'nearly all the same words'],
  h: ['mostly something else', 'more than half says the same', 'nearly all says the same'],
}
const DASH = { quoted: undefined, alluded: '6 4', linked: '1.5 4' }

interface Line { p: OtMeta; l: OtLinkMeta; d: string; x0: number; y0: number }
type Hover = { p: OtMeta; l?: OtLinkMeta; x: number; y: number } | null

/** The whole section in one picture: a slot for every Old Testament passage, the four Gospels to scale, a line for every use. */
export default function OtMap({ index, passages, side, show }: {
  index: Index; passages: OtMeta[]; side: OtSide; show: (p: OtMeta, l: OtLinkMeta) => boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1100)
  const [hover, setHover] = useState<Hover>(null)
  const [touched, setTouched] = useState<Hover>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Everything is laid out along one axis: left to right on a wide screen, top to bottom on a phone.
  const tall = width < 700
  const g = useMemo(() => {
    const books: { name: string; items: OtMeta[] }[] = []
    for (const p of passages) {
      if (books[books.length - 1]?.name !== p.name) books.push({ name: p.name, items: [] })
      books[books.length - 1].items.push(p)
    }
    const bookGap = tall ? 9 : 11
    const pad = 4
    const length = tall ? passages.length * 13 + (books.length - 1) * bookGap + pad * 2 : width
    const slot = (length - pad * 2 - (books.length - 1) * bookGap) / passages.length
    const slots = new Map<string, number>()
    let at = pad
    const heads = books.map(b => {
      const from = at
      for (const p of b.items) { slots.set(p.id, at); at += slot }
      const to = at
      at += bookGap
      return { name: b.name, from, to, n: b.items.length }
    })
    const barGap = tall ? 26 : 22
    const words = GOSPELS.reduce((n, x) => n + index.stats.words[x], 0)
    const k = (length - pad * 2 - barGap * 3) / words
    const start = {} as Record<G, number>
    at = pad
    for (const x of GOSPELS) { start[x] = at; at += index.stats.words[x] * k + barGap }
    return { length, slot, slots, heads, k, start }
  }, [passages, index, width, tall])

  const across = tall ? { ot: 62, otT: 12, gos: width - 40, gosT: 14 } : { ot: 34, otT: 12, gos: 430, gosT: 16 }
  const W = tall ? width : width
  const H = tall ? g.length : across.gos + across.gosT + 48
  /** (along, across) -> x, y */
  const xy = (a: number, c: number): [number, number] => (tall ? [c, a] : [a, c])
  const lines: Line[] = passages.flatMap(p => {
    const shown = p.links.filter(l => show(p, l))
    return shown.map((l, i) => {
      // several lines leave one passage: spread them over its slot
      const a0 = g.slots.get(p.id)! + g.slot * ((i + 1) / (shown.length + 1))
      const a1 = g.start[l.g] + (l.pos + 8) * g.k
      const c0 = across.ot + across.otT + 2, c1 = across.gos - 2, m = (c0 + c1) / 2
      const pt = (a: number, c: number) => xy(a, c).map(n => n.toFixed(1)).join(',')
      const [x0, y0] = xy(a0, c0)
      return { p, l, x0, y0, d: `M${pt(a0, c0)} C${pt(a0, m)} ${pt(a1, m)} ${pt(a1, c1)}` }
    })
  }).sort((a, b) => otClose(a.l, side) - otClose(b.l, side))

  // A filter can take away the line that was tapped.
  if (touched && !lines.some(x => x.p.id === touched.p.id && (!touched.l || x.l === touched.l))) setTouched(null)
  const now = hover ?? touched
  const lit = (x: Line) => !now || (x.p.id === now.p.id && (!now.l || now.l === x.l))
  const spot = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const mouse = (p: OtMeta, l?: OtLinkMeta) => ({
    onPointerMove: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') setHover({ p, l, ...spot(e) }) },
    onPointerLeave: () => setHover(null),
    // a finger can't hover: the first tap shows what it is, the button in the box opens it
    onClick: (e: React.MouseEvent) => {
      if ((e.nativeEvent as PointerEvent).pointerType === 'touch') setTouched({ p, l, ...spot(e) })
      else window.location.hash = l ? otHref(p.id, l) : `#/ot/${p.id}`
    },
  })

  return (
    <div className="map-shell ot-map" ref={ref}>
      <svg className="map-svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img"
        aria-label={`${passages.length} Old Testament passages joined by lines to where the Gospels use them. The same links are in the list below.`}>
        {g.heads.map(b => {
          const mid = (b.from + b.to) / 2, room = b.to - b.from
          const name = !tall && room > FULL(b.name).length * 7 ? FULL(b.name) : tall && FULL(b.name).length < 8 ? FULL(b.name) : SHORT[b.name]
          const on = lines.some(x => x.p.name === b.name)
          return tall
            ? <text key={b.name} className="ot-book" x={across.ot - 7} y={mid + 4} textAnchor="end" opacity={on ? 1 : 0.35}>{name}</text>
            : <text key={b.name} className="ot-book" x={mid} y={across.ot - 9} textAnchor="middle" opacity={on ? 1 : 0.35}>{name}</text>
        })}
        <g fill="none">
          {lines.map(x => {
            const c = otClose(x.l, side), on = lit(x)
            return (
              <g key={`${x.p.id} ${x.l.g} ${x.l.ref} ${x.l.ot}`} className="ot-link" {...mouse(x.p, x.l)}>
                <path d={x.d} stroke="transparent" strokeWidth={tall ? 14 : 9} />
                <path className="ot-line-mark" d={x.d} stroke={`var(--close-${c})`} strokeWidth={now && on ? 3 : tall ? 1.4 : c === 2 ? 1.9 : 1.6}
                  strokeDasharray={DASH[x.l.kind]} strokeLinecap="round" opacity={on ? (now ? 1 : 0.85) : 0.08} />
              </g>
            )
          })}
        </g>
        {passages.map(p => {
          const [x, y] = xy(g.slots.get(p.id)! + 1, across.ot)
          const on = lines.some(l => l.p.id === p.id)
          return (
            <g key={p.id} className="ot-link" {...mouse(p)}>
              <rect x={x - (tall ? 6 : 1)} y={y - (tall ? 0 : 8)} width={tall ? across.otT + 12 : g.slot} height={tall ? g.slot : across.otT + 16} fill="transparent" />
              <rect x={x} y={y} width={tall ? across.otT : Math.max(2, g.slot - 2)} height={tall ? Math.max(2, g.slot - 2) : across.otT} rx={2.5}
                fill={now?.p.id === p.id ? 'var(--ink)' : 'var(--ink-2)'} opacity={!on ? 0.18 : now && now.p.id !== p.id ? 0.35 : 0.8} />
            </g>
          )
        })}
        {GOSPELS.map(x => {
          const a = g.start[x], len = index.stats.words[x] * g.k
          const [bx, by] = xy(a, across.gos)
          const [lx, ly] = tall ? [across.gos + across.gosT / 2, a - 7] : [a + len / 2, across.gos + across.gosT + 34]
          return (
            <g key={x}>
              <rect x={bx} y={by} width={tall ? across.gosT : len} height={tall ? len : across.gosT} rx={3} fill={`var(--${x})`} />
              <text className="band-label" x={lx} y={ly} textAnchor="middle" fill={`var(--${x})`}>{tall ? ABBR[x] : NAME[x]}</text>
              {index.chapters[x].map((off, i) => {
                const every = tall ? 5 : 5
                if (i && (i + 1) % every) return null
                const [tx, ty] = xy(a + off * g.k, across.gos + across.gosT)
                return <text key={i} className="ch-tick" x={tall ? tx + 5 : tx} y={tall ? ty + 4 : ty + 12} textAnchor="start">{i + 1}</text>
              })}
            </g>
          )
        })}
      </svg>
      {now && <Tip at={now} side={side} width={width} touch={now === touched} onClose={() => setTouched(null)} />}
    </div>
  )
}

function Tip({ at, side, width, touch, onClose }: { at: NonNullable<Hover>; side: OtSide; width: number; touch: boolean; onClose: () => void }) {
  const { p, l } = at
  const left = Math.min(Math.max(0, at.x + 14 - (at.x > width - 300 ? 300 : 0)), Math.max(0, width - 280))
  return (
    <div className={`map-tip ${touch ? 'touch' : ''}`} style={{ left, top: at.y + 16 }}>
      {touch && <button className="close" onClick={onClose} aria-label="Close">×</button>}
      <h4>{p.title}</h4>
      <div className="muted" style={{ fontSize: 12.5 }}>{p.name} {prettyRefs(l ? l.ot : p.ref)}</div>
      <div className="refs">
        {(l ? [l] : p.links).map((x, i) => (
          <span key={i} className={`gchip g-${x.g}`} style={{ whiteSpace: 'normal' }}><span className="gdot" />{NAME[x.g]} {prettyRefs(x.ref)}
            <span className="muted" style={{ fontWeight: 400 }}>{OT_KIND[x.kind].label.toLowerCase()}</span></span>
        ))}
      </div>
      {l && <div style={{ fontSize: 12.5 }}><i className="ot-key" style={{ background: `var(--close-${otClose(l, side)})` }} />{CLOSE_LABEL[side][otClose(l, side)]}</div>}
      {touch
        ? <a className="btn" style={{ marginTop: 10, padding: '7px 14px', fontSize: 13.5 }} href={l ? otHref(p.id, l) : `#/ot/${p.id}`}>Open</a>
        : <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>Click to compare the words →</div>}
    </div>
  )
}
