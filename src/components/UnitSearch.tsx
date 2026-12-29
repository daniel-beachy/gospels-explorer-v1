import { useMemo, useState } from 'react'
import type { Index } from '../data'
import { ABBR, gospelsOf } from '../data'
import { findUnits } from '../search'
import { Icon } from '../ui'

/** Find a passage by title or reference ("Mk 4:3", "prodigal", "Lord's prayer"). */
export default function UnitSearch({ index }: { index: Index }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const results = useMemo(() => findUnits(index.units, q), [q, index])
  const go = (id: string) => { setQ(''); window.location.hash = `#/p/${id}` }
  return (
    <div className="search">
      <Icon.search />
      <input value={q} placeholder="Find a passage: “sower”, “Lk 15:11”…" aria-label="Find a passage"
        onChange={e => { setQ(e.target.value); setSel(0) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { setSel(Math.min(sel + 1, results.length - 1)); e.preventDefault() }
          if (e.key === 'ArrowUp') { setSel(Math.max(sel - 1, 0)); e.preventDefault() }
          if (e.key === 'Enter' && results[sel]) go(results[sel].id)
          if (e.key === 'Escape') setQ('')
        }} />
      {results.length > 0 && (
        <div className="card search-results">
          {results.map((u, i) => (
            <a key={u.id} href={`#/p/${u.id}`} className={i === sel ? 'sel' : ''} ref={i === sel ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined} onClick={() => setQ('')}>
              <span>{u.title}</span>
              <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{gospelsOf(u).map(g => ABBR[g]).join(' · ')}</span>
            </a>
          ))}
        </div>
      )}
      {q.trim() !== '' && !results.length && <div className="card search-results none" role="status">No passage found. Try a word from its title, or a verse such as Lk 15:11.</div>}
    </div>
  )
}
