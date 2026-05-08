import { motion } from 'framer-motion'

interface Props {
  value: number
  totalEvents: number
  avgMoodDelta: number
}

export default function ChaosMeters({ value, totalEvents, avgMoodDelta }: Props) {
  const arcAngle = (value / 100) * 180
  const r = 70
  const cx = 90
  const cy = 90
  const startAngle = 180
  const endAngle = startAngle + arcAngle
  const toRad = (d: number) => (d * Math.PI) / 180
  const x1 = cx + r * Math.cos(toRad(startAngle))
  const y1 = cy + r * Math.sin(toRad(startAngle))
  const x2 = cx + r * Math.cos(toRad(endAngle))
  const y2 = cy + r * Math.sin(toRad(endAngle))
  const largeArc = arcAngle > 180 ? 1 : 0

  const chaosGradient =
    value < 30 ? '#60a5fa' :
    value < 60 ? '#fbbf24' :
    value < 80 ? '#f97316' : '#ef4444'

  const label =
    value < 20 ? 'ROBOTIC' :
    value < 40 ? 'STABLE' :
    value < 60 ? 'HUMAN' :
    value < 80 ? 'CHAOTIC' : 'ANOMALY'

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Gauge */}
      <div className="relative">
        <svg width="180" height="100" viewBox="0 0 180 100">
          {/* Background arc */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="var(--bg3)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Value arc */}
          {value > 0 && (
            <motion.path
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1, ease: 'easeOut' }}
              d={`M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`}
              fill="none"
              stroke={chaosGradient}
              strokeWidth="12"
              strokeLinecap="round"
            />
          )}
          {/* Center text */}
          <text x={cx} y={cy - 8} textAnchor="middle" fill={chaosGradient} fontSize="28" fontFamily="Space Mono" fontWeight="700">
            {value.toFixed(0)}
          </text>
          <text x={cx} y={cy + 8} textAnchor="middle" fill="var(--text-dim)" fontSize="9" fontFamily="Space Mono">
            {label}
          </text>
        </svg>
        <p className="text-center text-xs font-display tracking-widest mt-1" style={{ color: 'var(--text-dim)' }}>
          CHAOS INDEX
        </p>
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-2 gap-3 w-full">
        <div
          className="rounded p-3 text-center"
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}
        >
          <p className="font-display text-lg" style={{ color: 'var(--accent)' }}>{totalEvents}</p>
          <p className="text-xs font-display tracking-widest" style={{ color: 'var(--text-dim)' }}>EVENTS</p>
        </div>
        <div
          className="rounded p-3 text-center"
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}
        >
          <p
            className="font-display text-lg"
            style={{ color: avgMoodDelta >= 0 ? '#34d399' : '#f87171' }}
          >
            {avgMoodDelta >= 0 ? '+' : ''}{avgMoodDelta.toFixed(1)}
          </p>
          <p className="text-xs font-display tracking-widest" style={{ color: 'var(--text-dim)' }}>AVG MOOD Δ</p>
        </div>
      </div>
    </div>
  )
}
