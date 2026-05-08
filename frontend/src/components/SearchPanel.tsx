import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, Loader2 } from 'lucide-react'
import { api } from '../api/client'
import type { LifeEvent } from '../types'
import { CATEGORY_COLORS, CATEGORY_ICONS, chaosColor, formatTimeAgo } from '../utils'

export default function SearchPanel() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<LifeEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const timerRef = { current: null as ReturnType<typeof setTimeout> | null }

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([])
      setHasSearched(false)
      return
    }
    setLoading(true)
    setHasSearched(true)
    try {
      const data = await api.searchEvents(q)
      setResults(data || [])
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value
    setQuery(q)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => doSearch(q), 300)
  }

  const clear = () => {
    setQuery('')
    setResults([])
    setHasSearched(false)
  }

  return (
    <div>
      {/* Search input */}
      <div className="relative mb-4">
        <Search
          size={14}
          className="absolute left-3 top-3"
          style={{ color: 'var(--text-dim)' }}
        />
        <input
          value={query}
          onChange={handleChange}
          placeholder="Type to search your recorded events..."
          className="w-full pl-9 pr-9 py-2.5 rounded text-sm outline-none"
          style={{
            background: 'var(--bg3)',
            border: `1px solid ${query ? 'var(--accent)' : 'var(--border)'}`,
            color: 'var(--text)',
          }}
        />
        {loading && (
          <Loader2
            size={14}
            className="absolute right-3 top-3 animate-spin"
            style={{ color: 'var(--text-dim)' }}
          />
        )}
        {query && !loading && (
          <button onClick={clear} className="absolute right-3 top-3">
            <X size={14} style={{ color: 'var(--text-dim)' }} />
          </button>
        )}
      </div>

      {/* Results */}
      <AnimatePresence mode="wait">
        {hasSearched && (
          <motion.div
            key={query}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {results.length === 0 ? (
              <div className="text-center py-6" style={{ color: 'var(--text-dim)' }}>
                <p className="text-2xl mb-2">🔍</p>
                <p className="text-xs font-display">NOTHING RECORDED MATCHING "{query.toUpperCase()}"</p>
                <p className="text-xs mt-1">Either it didn't happen, or you didn't record it yet.</p>
                <p className="text-xs mt-1" style={{ color: 'var(--accent)' }}>
                  Go to CAPTURE to record it now.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-display mb-1" style={{ color: 'var(--text-dim)' }}>
                  {results.length} RECORDED EVENT{results.length !== 1 ? 'S' : ''} MATCH "{query}"
                </p>
                {results.map((event) => {
                  const color = CATEGORY_COLORS[event.event_category] || '#94a3b8'
                  return (
                    <div
                      key={event.id}
                      className="rounded border p-3"
                      style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-start gap-2">
                        <span>{CATEGORY_ICONS[event.event_category] || '📍'}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm mb-1" style={{ color: 'var(--text)' }}>
                            {highlightMatch(event.event_title, query)}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="cat-badge"
                              style={{ color, background: `${color}22`, border: `1px solid ${color}44` }}
                            >
                              {event.event_category}
                            </span>
                            <span className="text-xs font-display" style={{ color: chaosColor(event.randomness_score) }}>
                              ⚡ {event.randomness_score.toFixed(0)}
                            </span>
                            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
                              {formatTimeAgo(event.timestamp)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function highlightMatch(text: string, query: string) {
  if (!query) return <>{text}</>
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <mark style={{ background: 'rgba(124,58,237,0.3)', color: 'inherit', borderRadius: '2px' }}>
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  )
}
