import type { HeatmapPoint } from '../types'

interface Props {
  data: HeatmapPoint[]
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const HOURS = Array.from({ length: 24 }, (_, i) => i)

export default function Heatmap({ data }: Props) {
  const maxCount = Math.max(...data.map(d => d.count), 1)

  const getCount = (day: number, hour: number) => {
    const pt = data.find(d => d.day === day && d.hour === hour)
    return pt?.count || 0
  }

  const getColor = (count: number) => {
    if (count === 0) return 'var(--bg3)'
    const intensity = count / maxCount
    if (intensity < 0.25) return 'rgba(124, 58, 237, 0.25)'
    if (intensity < 0.5) return 'rgba(124, 58, 237, 0.5)'
    if (intensity < 0.75) return 'rgba(236, 72, 153, 0.65)'
    return 'rgba(249, 115, 22, 0.9)'
  }

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-24" style={{ color: 'var(--text-dim)' }}>
        <p className="text-xs font-display">NO DATA YET — LOG SOME EVENTS</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <div className="min-w-max">
        {/* Hour labels */}
        <div className="flex gap-0.5 mb-1 ml-10">
          {HOURS.filter(h => h % 6 === 0).map(h => (
            <div
              key={h}
              className="text-xs font-display"
              style={{
                color: 'var(--text-dim)',
                width: `${(24 / 4) * 14 + (24 / 4 - 1) * 2}px`,
                fontSize: '9px',
              }}
            >
              {h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h}h`}
            </div>
          ))}
        </div>

        {/* Grid */}
        {DAYS.map((day, dayIdx) => (
          <div key={day} className="flex items-center gap-1 mb-0.5">
            <div
              className="text-xs font-display w-8 text-right"
              style={{ color: 'var(--text-dim)', fontSize: '9px', flexShrink: 0 }}
            >
              {day}
            </div>
            <div className="flex gap-0.5">
              {HOURS.map(hour => {
                const count = getCount(dayIdx, hour)
                return (
                  <div
                    key={hour}
                    title={`${day} ${hour}:00 — ${count} event${count !== 1 ? 's' : ''}`}
                    className="rounded-sm transition-all duration-300 cursor-pointer"
                    style={{
                      width: '14px',
                      height: '14px',
                      background: getColor(count),
                      border: count > 0 ? '1px solid rgba(255,255,255,0.1)' : '1px solid transparent',
                    }}
                  />
                )
              })}
            </div>
          </div>
        ))}

        {/* Legend */}
        <div className="flex items-center gap-2 mt-3 ml-10">
          <span className="text-xs" style={{ color: 'var(--text-dim)', fontSize: '9px', fontFamily: 'Space Mono' }}>
            LESS
          </span>
          {[0, 0.25, 0.5, 0.75, 1].map(v => (
            <div
              key={v}
              className="rounded-sm"
              style={{
                width: '14px',
                height: '14px',
                background: v === 0 ? 'var(--bg3)' : getColor(Math.ceil(v * maxCount)),
              }}
            />
          ))}
          <span className="text-xs" style={{ color: 'var(--text-dim)', fontSize: '9px', fontFamily: 'Space Mono' }}>
            MORE
          </span>
        </div>
      </div>
    </div>
  )
}
