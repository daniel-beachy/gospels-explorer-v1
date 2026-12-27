import type { OtReadings, ReadingBit, ReadingPart } from '../data'
import { ABBR, loadOtReadings } from '../data'
import { AIBadge, SchBadge, inline, usePromise } from '../ui'

const THREE: [ReadingPart, string][] = [['setting', 'In its own setting'], ['jewish', 'In Jewish reading'], ['christian', 'In Christian reading']]
const TRADITION = { jewish: 'Jewish', christian: 'Christian', scholarly: 'Scholarship' }

function Bit({ b, i, sources }: { b: ReadingBit; i: number; sources: OtReadings['sources'] }) {
  if (typeof b === 'string') return <>{inline(b, `b${i}`)}</>
  if ('w' in b) return b.l === 'he'
    ? <bdi className="hebrew" lang="he" dir="rtl">{b.w}</bdi>
    : <span className="greek" lang="grc">{b.w}</span>
  const n = 'n' in b ? b.n : undefined
  const src = n ? sources[n - 1] : undefined
  const mark = src
    ? <sup><a href={src.url} target="_blank" rel="noreferrer" title={`${src.title} (${src.when})`} aria-label={`Source ${n}: ${src.title}`}>{n}</a></sup>
    : 'r' in b && b.r ? <sup>{' '}<span>{b.g ? `${ABBR[b.g]} ` : ''}{b.r}</span></sup> : null
  return 'q' in b ? <><q>{b.q}</q>{mark}</> : mark
}

/** The three readings of a passage, always in the same order and the same style, then what is disputed and what the texts can show. */
export default function Readings({ id }: { id: string }) {
  const r = usePromise(() => loadOtReadings(id), [id])
  if (!r) return null
  const parts = r.parts
  if (!parts) return (
    <section className="ot-readings">
      <h2>How it is read</h2>
      <p className="muted">The readings for this passage aren't written yet: its own setting, Jewish reading and Christian reading, side by side.</p>
    </section>
  )
  const body = (k: ReadingPart) => parts[k].map((p, j) => <p key={j}>{p.map((b, i) => <Bit key={i} b={b} i={i} sources={r.sources} />)}</p>)
  return (
    <section className="ot-readings">
      <h2>How it is read</h2>
      <p className="how"><SchBadge label="Sourced summaries" /> Written by Claude, an AI, from the sources listed below. Each small number opens its source, and the words in quotation marks were checked against it. This section doesn't say whether a prophecy was fulfilled.</p>
      <div className="rd-three">
        {THREE.map(([k, title]) => <div key={k} className="rd" data-part={k}><h3>{title}</h3>{body(k)}</div>)}
      </div>
      <div className="rd-two">
        <div className="rd" data-part="disputed"><SchBadge /><h3>What's disputed</h3>{body('disputed')}</div>
        <div className="rd ai" data-part="limits"><AIBadge /><h3>What the texts can and can't show</h3>{body('limits')}</div>
      </div>
      <div className="rd-sources">
        <h3>Sources</h3>
        <ol>
          {r.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a><br />{TRADITION[s.tradition]} · {s.when}</li>)}
        </ol>
      </div>
    </section>
  )
}
