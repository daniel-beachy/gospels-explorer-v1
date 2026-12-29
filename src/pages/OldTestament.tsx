import OtMap, { CLOSE_LABEL } from '../components/OtMap'
import type { G, OtKind, OtLinkMeta, OtMeta, OtSide } from '../data'
import { ABBR, GOSPELS, NAME, OT_KIND, loadIndex, loadOtIndex, otClose, otHref, prettyRefs } from '../data'
import { AIBadge, DataBadge, Loading, usePromise } from '../ui'

const KINDS: OtKind[] = ['quoted', 'alluded', 'linked']

export default function OldTestament({ query }: { query: URLSearchParams }) {
  const index = usePromise(loadIndex, [])
  const ot = usePromise(loadOtIndex, [])
  if (!index || !ot) return <Loading>Loading the passages…</Loading>

  // The choices live in the address, so Back and shared links keep them.
  const g = GOSPELS.find(x => x === query.get('gospel')), kind = KINDS.find(k => k === query.get('kind'))
  const books = [...new Map(ot.passages.map(p => [p.book, p.name === 'Psalm' ? 'Psalms' : p.name])).entries()]
  const book = books.find(([b]) => b === query.get('book'))?.[0]
  const side: OtSide = query.get('with') === 'hebrew' ? 'h' : 'g'
  const set = (key: string, value?: string) => {
    // from the address itself: `query` is a moment behind it, and a quick second choice would undo the first
    const q = new URLSearchParams(window.location.hash.split('?')[1])
    if (value) q.set(key, value); else q.delete(key)
    window.location.replace(`#/ot${q.size ? `?${q}` : ''}`)
  }
  const show = (p: OtMeta, l: OtLinkMeta) => (!g || l.g === g) && (!kind || l.kind === kind) && (!book || p.book === book)
  const total = ot.passages.reduce((n, p) => n + p.links.length, 0)
  const shown = ot.passages.map(p => ({ p, links: p.links.filter(l => show(p, l)) })).filter(x => x.links.length)
  const count = shown.reduce((n, x) => n + x.links.length, 0)
  const top = [...books].map(([b, name]) => ({ name, n: ot.passages.filter(p => p.book === b).length })).sort((a, b) => b.n - a.n)

  return (
    <div className="wrap ot-page">
      <section className="hero" style={{ paddingBottom: 0 }}>
        <div className="eyebrow">The Old Testament in the Gospels</div>
        <h1 style={{ marginTop: 14, maxWidth: '24ch' }}>The older words <em>inside the story.</em></h1>
        <p className="lede">
          The Gospels quote and echo the Hebrew scriptures, often through an old Greek translation. Here are {ot.passages.length} passages
          they use, {top[0].n} of them from {top[0].name} and {top[1].n} from {top[1].name}. Each line runs from a passage to a place where a
          Gospel uses it. Open one to see the words side by side and judge for yourself how close they are.
        </p>
      </section>

      <div className="ot-filters">
        <div className="ctrl-group" role="group" aria-label="Gospel">
          {([undefined, ...GOSPELS] as (G | undefined)[]).map(x => (
            <button key={x ?? 'all'} className={`pill ${g === x ? 'on' : ''}`} aria-pressed={g === x} onClick={() => set('gospel', x)}>
              {x ? <><span className={`gdot g-${x}`} style={{ background: `var(--${x})` }} /><span className="wide">{NAME[x]}</span><span className="narrow">{ABBR[x]}</span></> : 'All'}
            </button>
          ))}
        </div>
        <label className="ot-select">Book{' '}
          <select value={book ?? ''} onChange={e => set('book', e.target.value || undefined)}>
            <option value="">All books</option>
            {books.map(([b, name]) => <option key={b} value={b}>{name}</option>)}
          </select>
        </label>
        <div className="seg" role="group" aria-label="Kind of use">
          <button className={!kind ? 'on' : ''} aria-pressed={!kind} onClick={() => set('kind')}>Any use</button>
          {KINDS.map(k => <button key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} title={OT_KIND[k].hint} onClick={() => set('kind', k)}>{OT_KIND[k].label}</button>)}
        </div>
        <div className="ctrl-group">
          <span className="sm">Color by closeness to</span>
          <div className="seg" role="group" aria-label="Color by closeness to">
            <button className={side === 'g' ? 'on' : ''} aria-pressed={side === 'g'} onClick={() => set('with')}>Old Greek</button>
            <button className={side === 'h' ? 'on' : ''} aria-pressed={side === 'h'} onClick={() => set('with', 'hebrew')}>Hebrew</button>
          </div>
        </div>
      </div>

      <div className="legend ot-legend">
        {([2, 1, 0] as const).map(c => <span key={c}><i className="ot-key" style={{ background: `var(--close-${c})` }} />{CLOSE_LABEL[side][c]}</span>)}
        {KINDS.map(k => <span key={k}><svg width="26" height="8" aria-hidden><path d="M1 4H25" stroke="var(--ink-2)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray={{ quoted: undefined, alluded: '6 4', linked: '1.5 4' }[k]} /></svg>{OT_KIND[k].label.toLowerCase()}</span>)}
        {side === 'g' ? <DataBadge label="Counted from the texts" /> : <AIBadge label="Lined up by AI" />}
      </div>
      <p className="muted" role="status" style={{ fontSize: 13.5, margin: '10px 0 0' }}>
        {count === total ? `All ${total} uses` : count === 0 ? 'Nothing matches. Try another book or kind.' : `${count} of ${total} uses, from ${shown.length} ${shown.length === 1 ? 'passage' : 'passages'}`}
      </p>
      <OtMap index={index} passages={ot.passages} side={side} show={show} />

      <section className="ot-list">
        <h2>Every passage</h2>
        {books.map(([b, name]) => {
          const rows = shown.filter(x => x.p.book === b)
          if (!rows.length) return null
          return (
            <div key={b} className="ot-list-book">
              <h3>{name}</h3>
              <div>
                {rows.map(({ p, links }) => (
                  <div key={p.id} className="ot-row">
                    <a className="ot-row-title" href={`#/ot/${p.id}`}><b>{prettyRefs(p.ref)}</b> <span className="serif">{p.title}</span></a>
                    <span className="ot-row-uses">
                      {links.map((l, i) => <a key={i} className={`gchip g-${l.g}`} href={otHref(p.id, l)} title={`${OT_KIND[l.kind].label}, ${CLOSE_LABEL[side][otClose(l, side)]}`}>
                        <i className="ot-key" style={{ background: `var(--close-${otClose(l, side)})` }} />{ABBR[l.g]} {prettyRefs(l.ref)}</a>)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
