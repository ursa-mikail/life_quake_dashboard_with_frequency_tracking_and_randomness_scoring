import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../utils'

interface Props {
  breakdown: Record<string, number>
}

export default function CategoryChart({ breakdown }: Props) {
  const data = Object.entries(breakdown || {}).map(([name, value]) => ({ name, value }))
  if (data.length === 0) return null

  const total = data.reduce((s, d) => s + d.value, 0)

  return (
    <div className="flex flex-col gap-3">
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={3}
            dataKey="value"
            stroke="none"
          >
            {data.map((entry) => (
              <Cell
                key={entry.name}
                fill={CATEGORY_COLORS[entry.name] || '#94a3b8'}
                opacity={0.85}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: 'var(--bg2)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              color: 'var(--text)',
              fontFamily: 'Space Mono, monospace',
              fontSize: '11px',
            }}
            formatter={(value: number, name: string) => [
              `${value} (${((value / total) * 100).toFixed(0)}%)`,
              `${CATEGORY_ICONS[name] || ''} ${name}`,
            ]}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Legend */}
      <div className="grid grid-cols-2 gap-1.5">
        {data.map(d => (
          <div key={d.name} className="flex items-center gap-2">
            <div
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: CATEGORY_COLORS[d.name] || '#94a3b8' }}
            />
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
              {CATEGORY_ICONS[d.name]} {d.name}
            </span>
            <span className="text-xs font-display ml-auto" style={{ color: 'var(--text)' }}>
              {d.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
