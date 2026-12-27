import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { G, OtLink, OtPassage, OtRef, OtVerse } from '../data'
import { ABBR, NAME, OT_KIND, loadOt, loadOtIndex, loadIndex, prettyRefs } from '../data'
import { decodeMorph, translit } from '../greek'
import { AIBadge, DataBadge, usePromise } from '../ui'

/** Which original the Gospel is held against: the old Greek translation or the Hebrew. */
type Side = 'g' | 'h'
/** One word on the page: "gos 12", "g 7:14.11" or "h 7:14.8". */
type Key = string

const LEVEL_CLASS = { same: 'a-exact', root: 'a-lemma', changed: 'a-chg' } as const
const at = (r: OtRef | null) => (r ? `${r[0]}.${r[1]}` : '')

export function OtRefs({ p, link }: { p: { name: string }; link: { ot: string } }) {
  return <>{p.name} {prettyRefs(link.ot)}</>
}

export default function OldPassage({ id, use }: { id: string; use: string | null }) {
  const p = usePromise(() => loadOt(id), [id])
  const all = usePromise(loadOtIndex, [])
  const units = usePromise(loadIndex, [])
  if (!p || !all || !units || p.id !== id) return <div className="loading">Loading passage…</div>
  const i = Math.max(0, p.links.findIndex(l => `${l.g}-${l.ref}` === use))
  const n = all.passages.findIndex(x => x.id === id)
  const prev = all.passages[n - 1], next = all.passages[n + 1]
  const link = p.links[i]
  return (
    <div className="wrap ot-page">
      <div className="passage-top">
        <div className="crumbs"><a href="#/ot">The Old Testament in the Gospels</a><span>›</span><span>{p.name}</span></div>
        <h1>{p.title}</h1>
        <div className="ref-row">
          <strong className="serif" style={{ fontSize: 19 }}>{p.name} {prettyRefs(p.ref)}</strong>
          <span className="trad-tag" style={{ color: 'var(--ink-2)' }} title={OT_KIND[p.kind].hint}>{OT_KIND[p.kind].label}</span>
        </div>
        <p className="ot-reason">{p.reason}{p.also && <span className="muted"> See also: {p.also}</span>}</p>
      </div>

      <div className="ot-uses" role="group" aria-label="Where the Gospels use it">
        <span className="muted" style={{ fontSize: 13 }}>{p.links.length === 1 ? 'Used in' : 'Choose a Gospel'}</span>
        {p.links.map((l, j) => (
          <a key={j} href={`#/ot/${id}?in=${l.g}-${l.ref}`} aria-current={j === i ? 'true' : undefined}
            className={`pill g-${l.g} ${j === i ? 'on-g' : ''}`} title={`${OT_KIND[l.kind].label}: ${NAME[l.g]} ${l.ref}`}>
            <span className="gdot" />{ABBR[l.g]} {prettyRefs(l.ref)}{p.links.some(x => x.ot !== p.links[0].ot) && <small className="muted">{prettyRefs(l.ot)}</small>}
          </a>
        ))}
      </div>

      <Compare key={`${id}:${i}`} p={p} link={link} unitTitle={units.units.find(u => u.id === link.unit)?.title} />
      <Around p={p} link={link} key={id} />

      <section className="ot-readings">
        <h2>How it is read</h2>
        <p className="muted">The readings for this passage aren't written yet: its own setting, Jewish reading and Christian reading, side by side.</p>
      </section>

      <nav className="unit-nav">
        {prev ? <a className="card" href={`#/ot/${prev.id}`}><div className="dir">← {prev.name} {prettyRefs(prev.ref)}</div><div className="t">{prev.title}</div></a> : <span />}
        {next && <a className="card" href={`#/ot/${next.id}`} style={{ textAlign: 'right' }}><div className="dir">{next.name} {prettyRefs(next.ref)} →</div><div className="t">{next.title}</div></a>}
      </nav>
    </div>
  )
}

function versesOf(p: OtPassage, link: OtLink): OtVerse[] {
  const m = /^(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/.exec(link.ot)
  if (!m) return p.verses
  const lo = +m[1] * 1000 + +m[2], hi = +(m[3] ?? m[1]) * 1000 + +(m[4] ?? m[2])
  return p.verses.filter(v => { const [c, x] = v.r.split(':').map(Number); return c * 1000 + x >= lo && c * 1000 + x <= hi })
}

function Compare({ p, link, unitTitle }: { p: OtPassage; link: OtLink; unitTitle?: string }) {
  const [side, setSide] = useState<Side>(() => { try { return localStorage.getItem('ge-ot-side') === 'h' ? 'h' : 'g' } catch { return 'g' } })
  const [hover, setHover] = useState<Key | null>(null)
  const [pick, setPick] = useState<Key | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const verses = useMemo(() => versesOf(p, link), [p, link])
  const choose = (s: Side) => { setSide(s); try { localStorage.setItem('ge-ot-side', s) } catch { /* private mode */ } }

  // word in the original -> the Gospel words that answer to it
  const back = useMemo(() => {
    const m = new Map<Key, number[]>()
    link.words.forEach((w, i) => {
      for (const [s, r] of [['g', w[6]], ['h', w[7]]] as const) if (r) m.set(`${s} ${at(r)}`, [...(m.get(`${s} ${at(r)}`) ?? []), i])
    })
    return m
  }, [link])

  // In a quotation, words of the original that the Gospel skips. The rest of the verse is just the rest of the verse.
  const left = useMemo(() => {
    const out = new Set<Key>()
    if (link.kind !== 'quoted') return out
    for (const s of ['g', 'h'] as Side[]) {
      const keys = verses.flatMap(v => (s === 'g' ? v.g : v.h).map((_, i) => `${s} ${v.r}.${i}`))
      const hit = keys.map((k, i) => (back.has(k) ? i : -1)).filter(i => i >= 0)
      if (hit.length) keys.slice(hit[0], hit[hit.length - 1] + 1).forEach(k => { if (!back.has(k)) out.add(k) })
    }
    return out
  }, [verses, back, link])

  const partners = (k: Key | null): Set<Key> => {
    const out = new Set<Key>()
    if (!k) return out
    const [s, r] = k.split(' ')
    const gospel = s === 'gos' ? [+r] : back.get(k) ?? []
    for (const i of gospel) {
      out.add(`gos ${i}`)
      const w = link.words[i]
      if (s !== 'h' && w?.[6]) out.add(`g ${at(w[6])}`)
      if (s !== 'g' && w?.[7]) out.add(`h ${at(w[7])}`)
    }
    out.add(k)
    return out
  }
  const active = hover ?? pick
  const lit = partners(active)

  useEffect(() => {
    if (!pick) return
    const off = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setPick(null) }
    window.addEventListener('keydown', off)
    return () => window.removeEventListener('keydown', off)
  }, [pick])

  const word = (k: Key, cls: string, top: ReactNode, bottom: ReactNode, label: string, style?: CSSProperties, first = false) => (
    <button key={k} data-k={k} tabIndex={first || pick === k ? 0 : -1} style={style} aria-pressed={pick === k} aria-label={label}
      className={`tok ${cls} ${lit.has(k) ? (k === active ? 'hover' : 'partner') : ''}`}
      onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setPick(k) }}
      onClick={() => setPick(pick === k ? null : k)}>
      <span className="gl">{top}</span><span className="gk">{bottom}</span>
    </button>
  )
  const orig = (s: Side) => (k: Key) => {
    const hit = back.get(k)
    if (!hit) return left.has(k) ? 'a-left' : 'a-rest'
    const kinds = hit.map(i => link.words[i][s === 'g' ? 6 : 7]![2])
    // One Hebrew word often answers to several Greek ones; if any of them says something else, show that.
    if (s === 'h') return LEVEL_CLASS[kinds.includes('changed') ? 'changed' : 'same']
    return LEVEL_CLASS[kinds.includes('same') ? 'same' : kinds.includes('root') ? 'root' : 'changed']
  }

  const color: CSSProperties = { ['--hc' as string]: `var(--${link.g})` }
  return (
    <div className={`ot-compare show-${side} ${pick ? 'has-pick' : ''}`} ref={root} style={color} onKeyDown={arrows}>
      <div className="ot-bar">
        <div className="ctrl-group">
          <label className="sm">Compare with</label>
          <div className="seg" role="group" aria-label="Compare the Gospel with">
            <button className={side === 'g' ? 'on' : ''} aria-pressed={side === 'g'} onClick={() => choose('g')}>Old Greek translation</button>
            <button className={side === 'h' ? 'on' : ''} aria-pressed={side === 'h'} onClick={() => choose('h')}>Hebrew</button>
          </div>
        </div>
        <Legend side={side} link={link} left={[...left].some(k => k.startsWith(side))} />
      </div>
      <Tally link={link} side={side} />

      <div className="ot-cols">
        <div className={`ot-col ot-gos g-${link.g}`}>
          <div className="ot-head"><h2>{NAME[link.g]}</h2><span className="r">{prettyRefs(link.ref)}</span></div>
          {link.starts.map(([from, r], vi) => {
            const to = link.starts[vi + 1]?.[0] ?? link.words.length
            return (
              <div className="verse" key={r}>
                <div className="toks mode-both">
                  <span className="vnum">{r}</span>
                  {link.words.slice(from, to).map((w, j) => {
                    const i = from + j, m = side === 'g' ? w[6] : w[7]
                    const cls = !w[5] ? 'a-rest' : m ? LEVEL_CLASS[m[2]] : 'a-add'
                    return word(`gos ${i}`, cls, w[2] || '—', <>{w[0]}<span className="p">{w[1]}</span></>, `${w[0]}, ${w[2]}`, undefined, i === 0)
                  })}
                </div>
                <p className="en-line">{link.en[vi]?.[1]}</p>
              </div>
            )
          })}
          <p className="ot-more"><a href={`#/p/${link.unit}`}>{unitTitle ?? 'The whole passage'} →</a> <a href={`#/read/${link.g}/${link.ref.split(':')[0]}?v=${link.ref.split(':')[1].split('-')[0]}`}>Read the chapter →</a></p>
          {link.note && <p className="ot-note">{link.note}</p>}
        </div>

        {(['g', 'h'] as Side[]).map(s => (
          <div className={`ot-col ot-${s}`} key={s}>
            <div className="ot-head"><h2>{s === 'g' ? 'Old Greek translation' : 'Hebrew'}</h2><span className="r">{p.name} {prettyRefs(link.ot)}</span></div>
            {verses.map((v, vi) => {
              const num = s === 'g' ? v.lxx : v.heb
              return (
                <div className="verse" key={v.r}>
                  <div className={`toks mode-both ${s === 'h' ? 'rtl' : ''}`} dir={s === 'h' ? 'rtl' : undefined} lang={s === 'h' ? 'he' : undefined}>
                    <span className="vnum" dir="ltr">{v.r}{num !== v.r && <> ({num})</>}</span>
                    {s === 'g'
                      ? v.g.map((w, i) => word(`g ${v.r}.${i}`, orig('g')(`g ${v.r}.${i}`), w[3], <>{w[0]}<span className="p">{w[1]}</span></>, `${w[0]}, ${w[3]}`, undefined, vi === 0 && i === 0))
                      : v.h.map((w, i) => word(`h ${v.r}.${i}`, orig('h')(`h ${v.r}.${i}`), w[2], w[0], `${w[1]}, ${w[2]}`, undefined, vi === 0 && i === 0))}
                  </div>
                  {s === 'h' && <p className="en-line" title="Berean Standard Bible">{v.en}</p>}
                </div>
              )
            })}
            {verses.some(v => (s === 'g' ? v.lxx : v.heb) !== v.r) && (
              <p className="ot-note">In brackets: the number in {s === 'g' ? 'the Greek' : 'Hebrew'} Bibles, which count differently here.</p>
            )}
          </div>
        ))}
      </div>
      {pick && <WordCard p={p} link={link} k={pick} back={back} left={left} onClose={() => setPick(null)} />}
    </div>
  )
}

/** Left and right arrows walk through the words of a column; Tab moves from column to column. */
function arrows(e: KeyboardEvent<HTMLDivElement>) {
  const el = e.target as HTMLElement
  if (!el.classList.contains('tok') || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
  const all = [...el.closest('.ot-col')!.querySelectorAll<HTMLElement>('.tok')]
  const rtl = !!el.closest('[dir=rtl]')
  const i = all.indexOf(el)
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : i + ((e.key === 'ArrowRight') !== rtl ? 1 : -1)
  if (all[to]) { e.preventDefault(); all[to].focus() }
}

function Legend({ side, link, left }: { side: Side; link: OtLink; left: boolean }) {
  const has = (l: string) => link.words.some(w => w[5] && (side === 'g' ? w[6] : w[7])?.[2] === l)
  const added = link.words.some(w => w[5] && !(side === 'g' ? w[6] : w[7]))
  return (
    <div className="syn-legend" style={{ padding: 0 }}>
      {has('same') && <span><i className="sw k-same" />{side === 'g' ? 'same word' : 'same sense'}</span>}
      {has('root') && <span><i className="sw k-root" />same root, another form</span>}
      {has('changed') && <span><i className="sw k-chg" />{side === 'g' ? 'different word in its place' : 'different sense in its place'}</span>}
      {added && <span><i className="sw k-add" />not in the {side === 'g' ? 'Greek' : 'Hebrew'}</span>}
      {left && <span><i className="k-left">word</i> left out by the Gospel</span>}
    </div>
  )
}

const some = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

function Tally({ link, side }: { link: OtLink; side: Side }) {
  const [same, second, third] = side === 'g' ? link.greek : [link.hebrew[0], 0, link.hebrew[1]]
  const added = link.n - same - second - third
  const what = link.kind === 'quoted' ? 'quoted' : 'in the echo'
  const parts = side === 'g'
    ? [same && some(same, 'is', 'are') + ' in the old Greek translation as they stand', second && some(second, 'has', 'have') + ' the same root in another form',
      third && some(third, 'is a different word', 'are different words') + ' in the same place', added && some(added, "isn't there", "aren't there")]
    : [same && some(same, 'says', 'say') + ' what the Hebrew says', third && some(third, 'says', 'say') + ' something else in the same place', added && some(added, 'has', 'have') + ' no Hebrew behind them']
  const text = parts.filter(Boolean).join(', ').replace(/^1 is (.*?) as they stand/, '1 is $1 as it stands').replace(/1 has no Hebrew behind them/, '1 has no Hebrew behind it')
  return (
    <p className="ot-tally">
      Of the {some(link.n, 'Greek word', 'Greek words')} {what} in {NAME[link.g]}, {text}.{' '}
      {side === 'g' ? <DataBadge label="Counted from the texts" /> : <AIBadge label="Lined up by AI" />}
    </p>
  )
}

function WordCard({ p, link, k, back, left, onClose }: { p: OtPassage; link: OtLink; k: Key; back: Map<Key, number[]>; left: Set<Key>; onClose: () => void }) {
  const [s, r] = k.split(' ')
  const get = (ref: string) => { const [v, i] = ref.split('.'); const x = p.verses.find(y => y.r === v)!; return { g: x.g[+i], h: x.h[+i] } }
  const gk = (r: OtRef) => { const w = get(at(r)).g; return <><span className="greek">{w[0]}</span> <span className="muted">{translit(w[0])}</span> “{w[3]}”</> }
  const he = (r: OtRef) => { const w = get(at(r)).h; return <><span className="hebrew" dir="rtl" lang="he">{w[0]}</span> <span className="muted">{w[1]}</span> “{w[2]}”</> }
  const say = { g: { same: 'The same word', root: 'The same root in another form', changed: 'A different word stands here' }, h: { same: 'Says the same', root: '', changed: 'Says something different' } }
  let head: ReactNode, body: ReactNode
  if (s === 'gos') {
    const w = link.words[+r]
    head = <><span className="w">{w[0]}</span> <span className="tr">{translit(w[0])} · “{w[2]}”</span></>
    body = (
      <dl>
        <dt>In {NAME[link.g]}</dt><dd><span className="greek">{w[3]}</span>, {decodeMorph(w[4])}</dd>
        <dt>Old Greek</dt><dd>{w[6] ? <>{gk(w[6])}<br /><span className="muted">{say.g[w[6][2]]}</span></> : w[5] ? 'Not there' : 'Not part of the quotation'}</dd>
        <dt>Hebrew</dt><dd>{w[7] ? <>{he(w[7])}<br /><span className="muted">{say.h[w[7][2]]}</span></> : w[5] ? 'Nothing answers to it' : 'Not part of the quotation'}</dd>
      </dl>
    )
  } else {
    const w = get(r), hit = back.get(k)
    head = s === 'g' ? <><span className="w">{w.g[0]}</span> <span className="tr">{translit(w.g[0])} · “{w.g[3]}”</span></>
      : <><span className="w hebrew" dir="rtl" lang="he">{w.h[0]}</span> <span className="tr">{w.h[1]} · “{w.h[2]}”</span></>
    body = (
      <dl>
        {s === 'g' && <><dt>Dictionary form</dt><dd className="greek">{w.g[2]}</dd></>}
        <dt>In {NAME[link.g]}</dt>
        <dd>{hit ? hit.map(i => <span key={i} style={{ marginRight: 10 }}><span className="greek">{link.words[i][0]}</span> “{link.words[i][2]}”</span>)
          : left.has(k) ? 'Left out' : link.kind === 'quoted' ? 'Outside the part quoted' : 'Not echoed'}
          {hit && <><br /><span className="muted">{s === 'g' ? say.g[link.words[hit[0]][6]![2]] : say.h[hit.some(i => link.words[i][7]![2] === 'changed') ? 'changed' : 'same']}</span></>}</dd>
      </dl>
    )
  }
  return (
    <div className="word-pop ot-card" role="dialog" aria-label="About this word">
      <button className="close" onClick={onClose} aria-label="Close">×</button>
      <div>{head}</div>{body}
    </div>
  )
}

function Around({ p, link }: { p: OtPassage; link: OtLink }) {
  const [open, setOpen] = useState(false)
  const [orig, setOrig] = useState<'none' | Side>('none')
  const used = new Set(versesOf(p, link).map(v => v.r))
  return (
    <section className="ot-around">
      <button className="pill" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Read'} the verses around it</button>
      {open && (
        <div className="card ot-around-text">
          <div className="seg" role="group" aria-label="Show the original too">
            {([['none', 'English'], ['g', '+ Old Greek'], ['h', '+ Hebrew']] as const).map(([k, l]) => (
              <button key={k} className={orig === k ? 'on' : ''} aria-pressed={orig === k} onClick={() => setOrig(k)}>{l}</button>
            ))}
          </div>
          {p.around.map(v => (
            <div key={v.r} className={`rverse ${used.has(v.r) ? 'on' : ''}`}>
              <div className="n">{v.r}</div>
              <div>
                <div className="en">{v.en}</div>
                {orig === 'g' && <div className="greek ot-line">{v.g}{v.lxx !== v.r && <span className="muted"> ({v.lxx})</span>}</div>}
                {orig === 'h' && <div className="hebrew ot-line" dir="rtl" lang="he">{v.h}{v.heb !== v.r && <span className="muted" dir="ltr"> ({v.heb})</span>}</div>}
              </div>
            </div>
          ))}
          <p className="muted" style={{ fontSize: 13, margin: '10px 0 0' }}>English: Berean Standard Bible, translated from the Hebrew.</p>
        </div>
      )}
    </section>
  )
}

export function otHref(id: string, g: G, ref: string) { return `#/ot/${id}?in=${g}-${ref}` }
