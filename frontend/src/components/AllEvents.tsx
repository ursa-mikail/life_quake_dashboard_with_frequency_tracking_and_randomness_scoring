import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Loader2, ChevronDown, Filter, ArrowUpDown } from 'lucide-react'
import { api } from '../api/client'
import type { Category, LifeEvent } from '../types'
import { CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS, chaosColor, formatTimeAgo, moodEmoji } from '../utils'

const PAGE_SIZE = 25

interface Props {
  refreshKey: number
}

type SortField = 'timestamp' | 'randomness_score' | 'mood_after'
type SortDir = 'desc' | 'asc'

export default function AllEvents({ refreshKey }: Props) {
  const [events, setEvents] = useState<LifeEvent[]>([])
  const [displayed, setDisplayed] = useState<LifeEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [filterCat, setFilterCat] = useState<Category | 'all'>('all')
  const [sortField, setSortField] = useState<SortField>('timestamp')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [showFilters, setShowFilters] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getEvents(500)  // load all, paginate client-side
      setEvents(data || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  // Filter + sort + paginate
  useEffect(() => {
    let filtered = filterCat === 'all'
      ? [...events]
      : events.filter(e => e.event_category === filterCat)

    filtered.sort((a, b) => {
      let av: number, bv: number
      if (sortField === 'timestamp') {
        av = new Date(a.timestamp).getTime()
        bv = new Date(b.timestamp).getTime()
      } else if (sortField === 'randomness_score') {
        av = a.randomness_score
        bv = b.randomness_score
      } else {
        av = a.mood_after ?? 5
        bv = b.mood_after ?? 5
      }
      return sortDir === 'desc' ? bv - av : av - bv
    })

    setDisplayed(filtered.slice(0, page * PAGE_SIZE))
  }, [events, filterCat, sortField, sortDir, page])

  const loadMore = async () => {
    setLoadingMore(true)
    await new Promise(r => setTimeout(r, 150))  // tiny delay for feel
    setPage(p => p + 1)
    setLoadingMore(false)
  }

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    } else {
      setSortField(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  const filteredTotal = filterCat === 'all'
    ? events.length
    : events.filter(e => e.event_category === filterCat).length

  const hasMore = displayed.length < filteredTotal

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 size={20} className="animate-spin" style={{ color: 'var(--accent)' }} />
      </div>
    )
  }

  return (
    <div>
      {/* Header bar */}
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div>
          <p className="font-display text-xs tracking-widest" style={{ color: 'var(--text-dim)' }}>
            YOUR EVENT HISTORY
          </p>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
            Every event you've recorded, sorted and filterable.{' '}
            <span style={{ color: 'var(--text)' }}>{filteredTotal}</span> event{filteredTotal !== 1 ? 's' : ''}
            {filterCat !== 'all' ? ` in "${filterCat}"` : ' total'}.
            Showing <span style={{ color: 'var(--text)' }}>{displayed.length}</span>.
          </p>
        </div>

        <button
          onClick={() => setShowFilters(v => !v)}
          className="flex items-center gap-2 px-3 py-1.5 rounded text-xs font-display transition-all"
          style={{
            background: showFilters ? 'var(--accent)' : 'var(--bg3)',
            border: '1px solid var(--border)',
            color: showFilters ? 'white' : 'var(--text-dim)',
          }}
        >
          <Filter size={11} />
          FILTER & SORT
        </button>
      </div>

      {/* Filter / sort panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border p-4 mb-4"
          style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
        >
          {/* Category filter */}
          <p className="text-xs font-display tracking-widest mb-2" style={{ color: 'var(--text-dim)' }}>
            FILTER BY CATEGORY
          </p>
          <div className="flex flex-wrap gap-2 mb-4">
            <button
              onClick={() => { setFilterCat('all'); setPage(1) }}
              className="cat-badge transition-all"
              style={{
                background: filterCat === 'all' ? 'rgba(124,58,237,0.2)' : 'transparent',
                color: filterCat === 'all' ? 'var(--accent)' : 'var(--text-dim)',
                border: `1px solid ${filterCat === 'all' ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              ALL ({events.length})
            </button>
            {CATEGORIES.map(cat => {
              const count = events.filter(e => e.event_category === cat).length
              if (count === 0) return null
              const color = CATEGORY_COLORS[cat]
              return (
                <button
                  key={cat}
                  onClick={() => { setFilterCat(cat); setPage(1) }}
                  className="cat-badge transition-all"
                  style={{
                    background: filterCat === cat ? `${color}33` : 'transparent',
                    color: filterCat === cat ? color : 'var(--text-dim)',
                    border: `1px solid ${filterCat === cat ? color : 'var(--border)'}`,
                  }}
                >
                  {CATEGORY_ICONS[cat]} {cat} ({count})
                </button>
              )
            })}
          </div>

          {/* Sort */}
          <p className="text-xs font-display tracking-widest mb-2" style={{ color: 'var(--text-dim)' }}>
            SORT BY
          </p>
          <div className="flex gap-2 flex-wrap">
            {([
              { field: 'timestamp', label: '🕐 DATE' },
              { field: 'randomness_score', label: '⚡ CHAOS' },
              { field: 'mood_after', label: '😐 MOOD' },
            ] as { field: SortField; label: string }[]).map(({ field, label }) => (
              <button
                key={field}
                onClick={() => toggleSort(field)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-display transition-all"
                style={{
                  background: sortField === field ? 'var(--accent)' : 'var(--bg3)',
                  color: sortField === field ? 'white' : 'var(--text-dim)',
                  border: '1px solid var(--border)',
                }}
              >
                <ArrowUpDown size={10} />
                {label} {sortField === field ? (sortDir === 'desc' ? '↓' : '↑') : ''}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Event table */}
      {displayed.length === 0 ? (
        <div
          className="rounded-lg border p-10 text-center"
          style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
        >
          <p className="text-3xl mb-2">🌌</p>
          <p className="font-display text-sm" style={{ color: 'var(--text-dim)' }}>
            NO EVENTS{filterCat !== 'all' ? ` IN "${filterCat.toUpperCase()}"` : ''}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-dim)' }}>
            Log something in the LOG tab first.
          </p>
        </div>
      ) : (
        <>
          {/* Column headers */}
          <div
            className="grid gap-2 px-3 py-2 rounded-t text-xs font-display tracking-widest mb-0.5"
            style={{
              background: 'var(--bg3)',
              color: 'var(--text-dim)',
              gridTemplateColumns: '1fr 90px 70px 80px 80px',
            }}
          >
            <span>EVENT</span>
            <span>CATEGORY</span>
            <span>⚡ CHAOS</span>
            <span>MOOD</span>
            <span>WHEN</span>
          </div>

          <div className="flex flex-col gap-0.5">
            {displayed.map((event, idx) => {
              const color = CATEGORY_COLORS[event.event_category] || '#94a3b8'
              const chaos = chaosColor(event.randomness_score)
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: Math.min(idx * 0.01, 0.3) }}
                  className="grid gap-2 px-3 py-2.5 rounded items-center group transition-colors"
                  style={{
                    background: 'var(--bg2)',
                    gridTemplateColumns: '1fr 90px 70px 80px 80px',
                    borderLeft: `2px solid ${color}44`,
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg3)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg2)')}
                >
                  {/* Title */}
                  <div className="min-w-0">
                    <p className="text-sm truncate" style={{ color: 'var(--text)' }} title={event.event_title}>
                      {CATEGORY_ICONS[event.event_category]} {event.event_title}
                    </p>
                    {event.is_recurring_trigger && (
                      <p className="text-xs truncate" style={{ color: 'var(--text-dim)' }}>
                        🔁 {event.is_recurring_trigger}
                      </p>
                    )}
                  </div>

                  {/* Category */}
                  <span
                    className="cat-badge truncate"
                    style={{ color, background: `${color}22`, border: `1px solid ${color}44` }}
                  >
                    {event.event_category}
                  </span>

                  {/* Chaos score */}
                  <div>
                    <span className="text-xs font-display" style={{ color: chaos }}>
                      {event.randomness_score.toFixed(0)}
                    </span>
                    <div
                      className="h-0.5 mt-1 rounded"
                      style={{
                        width: `${Math.min(100, event.randomness_score)}%`,
                        background: chaos,
                        opacity: 0.5,
                      }}
                    />
                  </div>

                  {/* Mood */}
                  <span className="text-xs">
                    {event.mood_before !== undefined && event.mood_after !== undefined ? (
                      <>
                        {moodEmoji(event.mood_before)}
                        <span style={{ color: 'var(--text-dim)' }}> → </span>
                        {moodEmoji(event.mood_after)}
                        <span
                          className="ml-1 font-display text-xs"
                          style={{
                            color: event.mood_after > event.mood_before ? '#34d399' :
                                   event.mood_after < event.mood_before ? '#f87171' : 'var(--text-dim)'
                          }}
                        >
                          {event.mood_after > event.mood_before ? '+' : ''}
                          {event.mood_after !== event.mood_before ? (event.mood_after - event.mood_before) : '±0'}
                        </span>
                      </>
                    ) : (
                      <span style={{ color: 'var(--text-dim)' }}>—</span>
                    )}
                  </span>

                  {/* Timestamp */}
                  <span className="text-xs font-display" style={{ color: 'var(--text-dim)' }}>
                    {formatTimeAgo(event.timestamp)}
                  </span>
                </motion.div>
              )
            })}
          </div>

          {/* Load more */}
          {hasMore && (
            <motion.button
              onClick={loadMore}
              disabled={loadingMore}
              whileTap={{ scale: 0.97 }}
              className="w-full mt-3 py-3 rounded text-xs font-display tracking-widest flex items-center justify-center gap-2 transition-all"
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                color: 'var(--text-dim)',
              }}
            >
              {loadingMore
                ? <><Loader2 size={12} className="animate-spin" /> LOADING...</>
                : <><ChevronDown size={12} /> LOAD MORE ({filteredTotal - displayed.length} remaining)</>
              }
            </motion.button>
          )}

          {!hasMore && filteredTotal > PAGE_SIZE && (
            <p className="text-center text-xs font-display mt-3" style={{ color: 'var(--text-dim)' }}>
              ✓ ALL {filteredTotal} EVENTS LOADED
            </p>
          )}
        </>
      )}
    </div>
  )
}
