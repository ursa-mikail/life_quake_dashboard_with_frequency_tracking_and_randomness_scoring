import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Activity, PlusCircle, List, Search, BarChart2, type LucideProps } from 'lucide-react'
import EventInput from './components/EventInput'
import EventList from './components/EventList'
import AllEvents from './components/AllEvents'
import Heatmap from './components/Heatmap'
import InsightCards from './components/InsightCards'
import CategoryChart from './components/CategoryChart'
import ChaosMeters from './components/ChaosMeters'
import SearchPanel from './components/SearchPanel'
import LiveFeed from './components/LiveFeed'
import { useWebSocket } from './hooks/useWebSocket'
import { api } from './api/client'
import type { DashboardStats, LifeEvent } from './types'

type Tab = 'capture' | 'history' | 'search' | 'dashboard'

const TABS: { id: Tab; label: string; sub: string; Icon: React.FC<LucideProps> }[] = [
  {
    id: 'capture',
    label: 'CAPTURE',
    sub: 'Record something that just happened',
    Icon: PlusCircle,
  },
  {
    id: 'history',
    label: 'HISTORY',
    sub: 'Browse & filter every event you\'ve logged',
    Icon: List,
  },
  {
    id: 'search',
    label: 'SEARCH',
    sub: 'Find a specific event in your past',
    Icon: Search,
  },
  {
    id: 'dashboard',
    label: 'PATTERNS',
    sub: 'Frequency heatmaps & chaos analysis',
    Icon: BarChart2,
  },
]

export default function App() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentEvents, setRecentEvents] = useState<LifeEvent[]>([])
  const [activeTab, setActiveTab] = useState<Tab>('capture')
  const [newEventId, setNewEventId] = useState<string | undefined>()
  const [eventsRefreshKey, setEventsRefreshKey] = useState(0)
  const { lastMessage, connected } = useWebSocket()

  const loadData = useCallback(async () => {
    try {
      const [dashData, eventsData] = await Promise.all([
        api.getDashboard(),
        api.getEvents(30),
      ])
      setStats(dashData)
      setRecentEvents(eventsData || [])
    } catch (e) {
      console.error('Load data failed:', e)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  useEffect(() => {
    if (lastMessage?.type === 'new_event') {
      const newEvent = lastMessage.payload as LifeEvent
      setNewEventId(newEvent.id)
      setRecentEvents(prev => [newEvent, ...prev].slice(0, 30))
      setTimeout(() => loadData(), 500)
      setTimeout(() => setNewEventId(undefined), 3000)
    }
  }, [lastMessage, loadData])

  const handleEventCreated = useCallback(() => {
    loadData()
    setEventsRefreshKey(k => k + 1)
  }, [loadData])

  const activeTabMeta = TABS.find(t => t.id === activeTab)!

  return (
    <div className="noise min-h-screen grid-lines">
      {/* ── Header ── */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{ background: 'rgba(10,10,15,0.94)', backdropFilter: 'blur(12px)', borderColor: 'var(--border)' }}
      >
        {/* Brand row */}
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div
              animate={{ rotate: [0, 5, -5, 0] }}
              transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            >
              <Activity size={20} style={{ color: 'var(--accent)' }} />
            </motion.div>
            <div>
              <h1 className="font-display text-base font-bold tracking-tight" style={{ color: 'var(--text)' }}>
                LIFE<span style={{ color: 'var(--accent)' }}>QUAKE</span>
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-dim)', lineHeight: 1 }}>
                Your life isn't random. But it's not <em>not</em> random.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {stats && (
              <div className="hidden sm:flex items-center gap-3">
                <Pill label="CHAOS" value={`${stats.chaos_index.toFixed(0)}%`}
                  color={stats.chaos_index > 70 ? '#ef4444' : stats.chaos_index > 40 ? '#fbbf24' : '#60a5fa'} />
                <Pill label="EVENTS" value={String(stats.total_events)} color="var(--accent)" />
              </div>
            )}
            <div
              className="w-2 h-2 rounded-full"
              style={{
                background: connected ? '#34d399' : '#6b7280',
                boxShadow: connected ? '0 0 8px #34d399' : 'none',
              }}
              title={connected ? 'Live stream connected' : 'Disconnected'}
            />
          </div>
        </div>

        {/* Tab bar */}
        <div className="max-w-6xl mx-auto px-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex">
            {TABS.map(tab => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className="relative flex items-center gap-1.5 px-4 py-2.5 text-xs font-display tracking-widest transition-colors"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-dim)', border: 'none', background: 'transparent' }}
                  title={tab.sub}
                >
                  <tab.Icon size={11} />
                  {tab.label}
                  {active && (
                    <motion.div
                      layoutId="tab-indicator"
                      className="absolute bottom-0 left-0 right-0 h-0.5"
                      style={{ background: 'var(--accent)' }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Active tab subtitle — makes purpose crystal clear */}
        <div
          className="max-w-6xl mx-auto px-4 py-1.5 border-t"
          style={{ borderColor: 'var(--border)', background: 'rgba(124,58,237,0.05)' }}
        >
          <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-dim)' }}>
            <activeTabMeta.Icon size={10} />
            {activeTabMeta.sub}
          </p>
        </div>
      </header>

      {/* ── Content ── */}
      <main className="max-w-6xl mx-auto px-4 py-6">

        {/* ════ CAPTURE TAB — input form + last 30 for context ════ */}
        {activeTab === 'capture' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 flex flex-col gap-5">
            {/* How it works — one-liner */}
              <div
                className="rounded border px-4 py-2.5 flex items-center gap-3 text-xs"
                style={{ background: 'rgba(124,58,237,0.08)', borderColor: 'rgba(124,58,237,0.25)', color: 'var(--text-dim)' }}
              >
                <span className="text-base shrink-0">💡</span>
                <span>
                  <strong style={{ color: 'var(--text)' }}>How it works:</strong>{' '}
                  Record something here →{' '}
                  it's saved to your history →{' '}
                  the algorithm detects patterns →{' '}
                  patterns appear in <strong style={{ color: 'var(--accent)' }}>PATTERNS</strong>.
                  Use <strong style={{ color: 'var(--accent)' }}>HISTORY</strong> to browse everything you've ever recorded.
                </span>
              </div>
              <EventInput onEventCreated={handleEventCreated} />

              {/* Recent — clearly labelled as context, not the full list */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-display text-xs tracking-widest" style={{ color: 'var(--text-dim)' }}>
                      YOUR LAST {recentEvents.length} EVENTS
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
                      Just so you remember what you've already logged.
                    </p>
                  </div>
                  {stats && stats.total_events > 0 && (
                    <button
                      onClick={() => setActiveTab('history')}
                      className="text-xs font-display tracking-widest transition-colors shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      ALL {stats.total_events} →
                    </button>
                  )}
                </div>
                {recentEvents.length === 0 ? (
                  <div
                    className="rounded-lg border p-6 text-center"
                    style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
                  >
                    <p className="text-3xl mb-2">👆</p>
                    <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
                      Nothing logged yet. Use the form above to record your first event.
                    </p>
                    <p className="text-xs mt-2" style={{ color: 'var(--text-dim)' }}>
                      Try: <span style={{ color: 'var(--accent)' }}>"missed the bus"</span>,{' '}
                      <span style={{ color: 'var(--accent)' }}>"found $5"</span>,{' '}
                      <span style={{ color: 'var(--accent)' }}>"cried during a commercial"</span>
                    </p>
                  </div>
                ) : (
                  <EventList events={recentEvents} newEventId={newEventId} />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <LiveFeed lastMessage={lastMessage} connected={connected} />
              {stats && stats.total_events > 0 && (
                <>
                  <div
                    className="rounded-lg border p-4"
                    style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
                  >
                    <p className="font-display text-xs tracking-widest mb-3" style={{ color: 'var(--text-dim)' }}>
                      YOUR CHAOS PROFILE
                    </p>
                    <ChaosMeters
                      value={stats.chaos_index}
                      totalEvents={stats.total_events}
                      avgMoodDelta={stats.avg_mood_delta}
                    />
                  </div>
                  {stats.frequency_cards?.length > 0 && (
                    <div>
                      <p className="font-display text-xs tracking-widest mb-3" style={{ color: 'var(--text-dim)' }}>
                        PATTERN INSIGHTS
                      </p>
                      <InsightCards cards={stats.frequency_cards.slice(0, 2)} />
                    </div>
                  )}
                </>
              )}
              {stats && stats.total_events === 0 && (
                <div
                  className="rounded-lg border p-4 text-center"
                  style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
                >
                  <p className="text-2xl mb-2">🌀</p>
                  <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
                    Log a few events and your chaos profile will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ════ HISTORY TAB — full filterable list of every logged event ════ */}
        {activeTab === 'history' && (
          <AllEvents refreshKey={eventsRefreshKey} />
        )}

        {/* ════ SEARCH TAB ════ */}
        {activeTab === 'search' && (
          <div className="max-w-2xl mx-auto">
            <div className="mb-5">
              <p className="font-display text-xs tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>
                SEARCH YOUR LOGGED EVENTS
              </p>
              <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
                Searches event titles in real-time as you type. Results come directly from the database.
              </p>
            </div>
            <div
              className="rounded-lg border p-5"
              style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
            >
              <SearchPanel />
            </div>
          </div>
        )}

        {/* ════ PATTERNS / DASHBOARD TAB ════ */}
        {activeTab === 'dashboard' && stats && stats.total_events === 0 && (
          <div
            className="rounded-lg border p-12 text-center"
            style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
          >
            <p className="text-4xl mb-3">📊</p>
            <p className="font-display text-sm mb-2" style={{ color: 'var(--text-dim)' }}>
              NO PATTERNS YET
            </p>
            <p className="text-sm mb-4" style={{ color: 'var(--text-dim)' }}>
              Patterns emerge after you log some events.
              <br />Go to <strong style={{ color: 'var(--accent)' }}>CAPTURE</strong> and record a few things that happened today.
            </p>
            <button
              onClick={() => setActiveTab('capture')}
              className="px-6 py-2.5 rounded font-display text-xs tracking-widest"
              style={{ background: 'var(--accent)', color: 'white' }}
            >
              ⚡ START LOGGING
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && stats && stats.total_events > 0 && (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'TOTAL LOGGED', value: stats.total_events, color: 'var(--accent)' },
                { label: 'CHAOS INDEX',  value: `${stats.chaos_index.toFixed(0)}%`,
                  color: stats.chaos_index > 70 ? '#ef4444' : '#fbbf24' },
                { label: 'TOP CATEGORY', value: stats.top_category?.toUpperCase() || '—', color: '#34d399' },
                { label: 'AVG MOOD Δ',
                  value: `${stats.avg_mood_delta >= 0 ? '+' : ''}${stats.avg_mood_delta.toFixed(1)}`,
                  color: stats.avg_mood_delta >= 0 ? '#34d399' : '#f87171' },
              ].map(s => (
                <div key={s.label} className="rounded border p-4" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                  <p className="font-display text-2xl font-bold mb-1" style={{ color: s.color }}>{s.value}</p>
                  <p className="text-xs font-display" style={{ color: 'var(--text-dim)' }}>{s.label}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-lg border p-5" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <p className="font-display text-xs tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>
                  WHEN DO THINGS HAPPEN TO YOU?
                </p>
                <p className="text-xs mb-4" style={{ color: 'var(--text-dim)' }}>
                  Each cell = one hour slot. Darker = more events logged then.
                </p>
                <Heatmap data={stats.heatmap_data || []} />
              </div>
              <div className="rounded-lg border p-5" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <p className="font-display text-xs tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>
                  WHAT KIND OF CHAOS ARE YOU MADE OF?
                </p>
                <p className="text-xs mb-4" style={{ color: 'var(--text-dim)' }}>
                  Breakdown of all {stats.total_events} logged events by category.
                </p>
                <CategoryChart breakdown={stats.category_breakdown || {}} />
              </div>
            </div>

            {stats.frequency_cards?.length > 0 && (
              <div className="rounded-lg border p-5" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <p className="font-display text-xs tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>
                  WHAT THE ALGORITHM NOTICED
                </p>
                <p className="text-xs mb-4" style={{ color: 'var(--text-dim)' }}>
                  Pattern insights derived from your logged history using Shannon entropy + Poisson frequency analysis.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <InsightCards cards={stats.frequency_cards} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="rounded-lg border p-5 flex flex-col items-center" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <ChaosMeters value={stats.chaos_index} totalEvents={stats.total_events} avgMoodDelta={stats.avg_mood_delta} />
              </div>
              <div className="sm:col-span-2 rounded-lg border p-5" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <p className="font-display text-xs tracking-widest mb-3" style={{ color: 'var(--text-dim)' }}>
                  HOW THE CHAOS SCORE IS CALCULATED
                </p>
                <div className="flex flex-col gap-2 text-sm" style={{ color: 'var(--text-dim)' }}>
                  <p>📐 <strong style={{ color: 'var(--text)' }}>Shannon Entropy</strong> — H = -Σ p(x) log₂ p(x) across your last 30 logged events</p>
                  <p>🎲 <strong style={{ color: 'var(--text)' }}>Novel Events</strong> — something you've never logged before scores 100–120</p>
                  <p>📊 <strong style={{ color: 'var(--text)' }}>Poisson Patterns</strong> — λ = avg events/period, anomaly flagged at λ + 2σ</p>
                  <p>⚡ <strong style={{ color: 'var(--text)' }}>Chaos Index</strong> — normalized entropy × recent chaos weight, personal to you</p>
                  <p>🔄 <strong style={{ color: 'var(--text)' }}>Recalculates</strong> — automatically every 6 hours in the background</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'dashboard' && !stats && (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: 'linear' }} className="text-4xl mb-4">🌀</motion.div>
              <p className="font-display text-sm" style={{ color: 'var(--text-dim)' }}>LOADING YOUR PATTERNS...</p>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t mt-12 py-6" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs font-display" style={{ color: 'var(--text-dim)' }}>
            LIFEQUAKE ENGINE · <span style={{ color: 'var(--accent)' }}>STATISTICALLY IMPOSSIBLE? PROBABLY.</span>
          </p>
          <div className="flex gap-4">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="text-xs font-display transition-colors"
                style={{ color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-dim)' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}

function Pill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded"
      style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}
    >
      <span className="text-xs font-display" style={{ color: 'var(--text-dim)' }}>{label}</span>
      <span className="text-sm font-display font-bold" style={{ color }}>{value}</span>
    </div>
  )
}
