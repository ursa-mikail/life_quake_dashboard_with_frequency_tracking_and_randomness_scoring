import { motion } from 'framer-motion'
import type { InsightCard } from '../types'
import { CATEGORY_COLORS } from '../utils'

interface Props {
  cards: InsightCard[]
}

export default function InsightCards({ cards }: Props) {
  if (!cards || cards.length === 0) return null

  return (
    <div className="grid grid-cols-1 gap-3">
      {cards.map((card, i) => {
        const color = CATEGORY_COLORS[card.category] || '#94a3b8'
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.35 }}
            className="rounded border p-4 relative overflow-hidden"
            style={{
              background: `linear-gradient(135deg, var(--bg2) 0%, ${color}08 100%)`,
              borderColor: `${color}44`,
            }}
          >
            {/* Intensity bar */}
            <div
              className="absolute bottom-0 left-0 h-0.5"
              style={{
                width: `${card.intensity * 100}%`,
                background: color,
                opacity: 0.7,
              }}
            />

            <div className="flex items-start gap-3">
              <span className="text-2xl shrink-0">{card.icon}</span>
              <div>
                <p
                  className="font-display text-xs tracking-wide mb-1"
                  style={{ color }}
                >
                  {card.title.toUpperCase()}
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-dim)' }}>
                  {card.body}
                </p>
              </div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
