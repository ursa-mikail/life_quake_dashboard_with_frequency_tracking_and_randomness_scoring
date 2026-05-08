import { motion, AnimatePresence } from 'framer-motion'
import type { LifeEvent } from '../types'
import { CATEGORY_COLORS, CATEGORY_ICONS, chaosColor, formatTimeAgo, moodEmoji } from '../utils'

interface Props {
  events: LifeEvent[]
  newEventId?: string
}

export default function EventList({ events, newEventId }: Props) {
  if (events.length === 0) {
    return (
      <div
        className="rounded-lg border p-8 text-center"
        style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
      >
        <p className="text-4xl mb-3">🌌</p>
        <p className="font-display text-sm" style={{ color: 'var(--text-dim)' }}>
          NOTHING YET
        </p>
        <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>
          The universe awaits your chaos.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {events.map((event, idx) => {
          const isNew = event.id === newEventId
          const color = CATEGORY_COLORS[event.event_category] || '#94a3b8'
          const chaosC = chaosColor(event.randomness_score)

          return (
            <motion.div
              key={event.id}
              initial={isNew ? { opacity: 0, x: -20, scale: 0.97 } : { opacity: 1 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ duration: 0.3, delay: isNew ? 0 : idx * 0.02 }}
              className="rounded border p-4 relative overflow-hidden group"
              style={{
                background: isNew ? `${color}11` : 'var(--bg2)',
                borderColor: isNew ? color : 'var(--border)',
                transition: 'border-color 0.5s',
              }}
            >
              {/* Chaos score bar */}
              <div
                className="absolute top-0 left-0 h-0.5 chaos-bar"
                style={{
                  width: `${event.randomness_score}%`,
                  background: `linear-gradient(90deg, ${chaosC}, transparent)`,
                }}
              />

              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-base">{CATEGORY_ICONS[event.event_category] || '📍'}</span>
                    <span
                      className="cat-badge"
                      style={{
                        color,
                        background: `${color}22`,
                        border: `1px solid ${color}44`,
                      }}
                    >
                      {event.event_category}
                    </span>
                    {event.location_rough && event.location_rough !== 'unknown' && (
                      <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
                        📍 {event.location_rough}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-medium mb-1.5" style={{ color: 'var(--text)' }}>
                    {event.event_title}
                  </p>

                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-xs font-display" style={{ color: chaosC }}>
                      ⚡ {event.randomness_score.toFixed(0)} CHAOS
                    </span>

                    {event.mood_before !== undefined && event.mood_after !== undefined && (
                      <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
                        {moodEmoji(event.mood_before)} → {moodEmoji(event.mood_after)}
                        <span
                          className="ml-1 font-display"
                          style={{
                            color: event.mood_after > event.mood_before ? '#34d399' :
                                   event.mood_after < event.mood_before ? '#f87171' : 'var(--text-dim)'
                          }}
                        >
                          {event.mood_after > event.mood_before ? '+' : ''}
                          {event.mood_after - event.mood_before}
                        </span>
                      </span>
                    )}

                    {event.is_recurring_trigger && (
                      <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
                        🔁 {event.is_recurring_trigger}
                      </span>
                    )}

                    {event.frequency_pattern && event.frequency_pattern.evidence_strength > 0.3 && (
                      <span className="text-xs" style={{ color: 'var(--accent2)' }}>
                        📊 {(event.frequency_pattern.evidence_strength * 100).toFixed(0)}% pattern confidence
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs font-display" style={{ color: 'var(--text-dim)' }}>
                    {formatTimeAgo(event.timestamp)}
                  </p>
                  {event.tags && event.tags.length > 0 && (
                    <div className="flex gap-1 mt-1 justify-end">
                      {event.tags.slice(0, 2).map(tag => (
                        <span key={tag} className="text-xs px-1.5 rounded" style={{ background: 'var(--bg3)', color: 'var(--text-dim)' }}>
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
