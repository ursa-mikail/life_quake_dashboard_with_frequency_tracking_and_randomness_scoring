import type { Category } from '../types'

export const CATEGORY_COLORS: Record<string, string> = {
  work: '#60a5fa',
  love: '#f472b6',
  health: '#34d399',
  money: '#fbbf24',
  chaos: '#a78bfa',
  social: '#fb923c',
  existential: '#e879f9',
  mundane: '#94a3b8',
}

export const CATEGORY_ICONS: Record<string, string> = {
  work: '💼',
  love: '💔',
  health: '🫀',
  money: '💸',
  chaos: '⚡',
  social: '👥',
  existential: '🌀',
  mundane: '☕',
}

export const CATEGORIES: Category[] = [
  'work', 'love', 'health', 'money', 'chaos', 'social', 'existential', 'mundane'
]

export const LOCATIONS = [
  { value: 'home', label: '🏠 Home' },
  { value: 'work', label: '🏢 Work' },
  { value: 'thirdPlace', label: '☕ Third Place' },
  { value: 'transit', label: '🚌 Transit' },
  { value: 'void', label: '🕳️ The Void' },
  { value: 'unknown', label: '❓ Unknown' },
]

export function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

export function chaosColor(score: number): string {
  if (score < 30) return '#60a5fa'
  if (score < 60) return '#fbbf24'
  if (score < 90) return '#f97316'
  return '#ef4444'
}

export function moodEmoji(score: number): string {
  if (score <= 2) return '😭'
  if (score <= 4) return '😔'
  if (score <= 6) return '😐'
  if (score <= 8) return '🙂'
  return '😄'
}
