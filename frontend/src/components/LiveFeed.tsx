import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect } from 'react'
import type { WSMessage } from '../types'

interface Props {
  lastMessage: WSMessage | null
  connected: boolean
}

interface Tick {
  id: number
  text: string
  color: string
}

let tickId = 0

export default function LiveFeed({ lastMessage, connected }: Props) {
  const [ticks, setTicks] = useState<Tick[]>([])
  const [retryCount, setRetryCount] = useState(0)

  // Count reconnect attempts to show helpful message
  useEffect(() => {
    if (!connected) {
      const t = setTimeout(() => setRetryCount(c => c + 1), 4000)
      return () => clearTimeout(t)
    } else {
      setRetryCount(0)
    }
  }, [connected])

  useEffect(() => {
    if (!lastMessage) return

    let text = ''
    let color = 'var(--text-dim)'

    if (lastMessage.type === 'connected') {
      text = 'Stream connected — monitoring your chaos'
      color = '#34d399'
    } else if (lastMessage.type === 'new_event') {
      const p = lastMessage.payload as { event_title?: string; randomness_score?: number }
      text = `NEW EVENT: "${p.event_title}" — chaos score: ${p.randomness_score?.toFixed(0)}`
      color = '#a78bfa'
    } else if (lastMessage.type === 'search_activity') {
      const p = lastMessage.payload as { query?: string; result_count?: number }
      text = `SEARCH: "${p.query}" → ${p.result_count} result${p.result_count !== 1 ? 's' : ''}`
      color = '#60a5fa'
    }

    if (text) {
      setTicks(prev => [{ id: ++tickId, text, color }, ...prev].slice(0, 6))
    }
  }, [lastMessage])

  return (
    <div
      className="rounded-lg border p-3"
      style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
    >
      {/* Status bar */}
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-2 h-2 rounded-full shrink-0"
          style={{
            background: connected ? '#34d399' : '#f97316',
            boxShadow: connected ? '0 0 6px #34d399' : '0 0 6px #f97316',
            animation: connected ? 'none' : 'pulse-chaos 1.5s infinite',
          }}
        />
        <p className="text-xs font-display tracking-widest flex-1" style={{ color: 'var(--text-dim)' }}>
          {connected ? 'LIVE STREAM' : 'RECONNECTING...'}
        </p>
        {!connected && (
          <span className="text-xs" style={{ color: '#f97316' }}>
            WS :8080
          </span>
        )}
      </div>

      {/* Not connected help text */}
      {!connected && retryCount > 1 && (
        <div
          className="rounded p-2 mb-2 text-xs"
          style={{ background: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.3)', color: '#f97316' }}
        >
          <p className="font-display mb-0.5">Can't reach backend</p>
          <p style={{ color: 'var(--text-dim)' }}>Make sure port 8080 is open.</p>
          <p style={{ color: 'var(--text-dim)' }}>Try: <code>docker compose logs backend</code></p>
        </div>
      )}

      {/* Event ticks */}
      <div className="flex flex-col gap-1 min-h-[48px]">
        <AnimatePresence initial={false}>
          {ticks.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
              {connected ? 'Waiting for events...' : 'Stream offline'}
            </p>
          ) : (
            ticks.map(tick => (
              <motion.div
                key={tick.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="text-xs font-display truncate"
                style={{ color: tick.color }}
              >
                ▶ {tick.text}
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
