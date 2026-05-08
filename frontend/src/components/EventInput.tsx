import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Zap, MapPin, Heart, Loader2, Shuffle } from 'lucide-react'
import { useAutocomplete } from '../hooks/useAutocomplete'
import { api } from '../api/client'
import type { Category, CreateEventRequest, Location, RandomEventSuggestion } from '../types'
import { CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS, LOCATIONS, moodEmoji } from '../utils'

interface Props {
  onEventCreated: () => void
}

export default function EventInput({ onEventCreated }: Props) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category>('mundane')
  const [location, setLocation] = useState<Location>('unknown')
  const [moodBefore, setMoodBefore] = useState<number>(5)
  const [moodAfter, setMoodAfter] = useState<number>(5)
  const [trigger, setTrigger] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [randomSuggestions, setRandomSuggestions] = useState<RandomEventSuggestion[]>([])
  const [loadingRandom, setLoadingRandom] = useState(false)
  const [justSubmitted, setJustSubmitted] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const { results: autocompleteResults, loading: acLoading } = useAutocomplete(title)

  useEffect(() => {
    setShowDropdown(title.length >= 2 && autocompleteResults.length > 0)
  }, [autocompleteResults, title])

  const handleSubmit = async () => {
    if (!title.trim() || submitting) return
    setSubmitting(true)
    try {
      const req: CreateEventRequest = {
        event_title: title.trim(),
        event_category: category,
        location_rough: location,
        mood_before: moodBefore,
        mood_after: moodAfter,
        is_recurring_trigger: trigger || undefined,
        tags: [],
      }
      await api.createEvent(req)
      setTitle('')
      setTrigger('')
      setShowDropdown(false)
      setJustSubmitted(true)
      setTimeout(() => setJustSubmitted(false), 2000)
      onEventCreated()
    } catch (e) {
      console.error(e)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSelect = (suggestion: string) => {
    setTitle(suggestion)
    setShowDropdown(false)
    inputRef.current?.focus()
  }

  const handleRandom = async () => {
    setLoadingRandom(true)
    try {
      const data = await api.getRandomEvents()
      setRandomSuggestions(data)
    } catch {}
    finally { setLoadingRandom(false) }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSubmit()
    if (e.key === 'Escape') setShowDropdown(false)
  }

  return (
    <div className="relative">
      {/* Main input card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-lg border p-6"
        style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
      >
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-base">⚡</span>
            <p className="font-display text-xs tracking-widest" style={{ color: 'var(--accent)' }}>
              RECORD A NEW EVENT
            </p>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
            Something just happened? Type it below and hit{' '}
            <span style={{ color: 'var(--accent)' }}>SAVE EVENT</span>.
            It gets stored, scored, and added to your pattern history.
          </p>
        </div>

        {/* Input */}
        <div className="relative mb-4">
          <input
            ref={inputRef}
            value={title}
            onChange={e => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => title.length >= 2 && autocompleteResults.length > 0 && setShowDropdown(true)}
            placeholder="e.g. missed the bus, found $5, cried during a commercial..."
            className="w-full px-4 py-3 rounded text-sm font-display outline-none transition-all"
            style={{
              background: 'var(--bg3)',
              border: `1px solid ${title.length > 0 ? 'var(--accent)' : 'var(--border)'}`,
              color: 'var(--text)',
              fontSize: '14px',
            }}
            autoComplete="off"
          />
          {acLoading && (
            <Loader2
              size={14}
              className="absolute right-3 top-3.5 animate-spin"
              style={{ color: 'var(--text-dim)' }}
            />
          )}

          {/* Autocomplete dropdown */}
          <AnimatePresence>
            {showDropdown && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="absolute z-50 w-full top-full mt-1 rounded border overflow-hidden"
                style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
              >
                {autocompleteResults.map((r, i) => (
                  <div
                    key={i}
                    onClick={() => handleSelect(r.suggestion)}
                    className={`autocomplete-item px-4 py-2.5 flex items-center gap-3 ${
                      r.suggestion_type === 'wild' ? 'suggestion-wild' :
                      r.suggestion_type === 'hybrid' ? 'suggestion-hybrid' : 'suggestion-learned'
                    }`}
                  >
                    <span className="text-base">
                      {r.category ? CATEGORY_ICONS[r.category] || '📍' : 
                        r.suggestion_type === 'wild' ? '⚡' : 
                        r.suggestion_type === 'hybrid' ? '🔀' : '📎'}
                    </span>
                    <span className="text-sm flex-1" style={{ color: 'var(--text)' }}>{r.suggestion}</span>
                    <span
                      className="text-xs font-display"
                      style={{ color: r.suggestion_type === 'wild' ? 'var(--chaos)' : 'var(--text-dim)' }}
                    >
                      {r.suggestion_type}
                    </span>
                  </div>
                ))}
                <div
                  className="px-4 py-1.5 text-xs font-display"
                  style={{ color: 'var(--text-dim)', borderTop: '1px solid var(--border)', background: 'var(--bg)' }}
                >
                  Click a suggestion to use it · these are learned from your past events
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Category selector */}
        <div className="flex flex-wrap gap-2 mb-4">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className="cat-badge transition-all"
              style={{
                background: category === cat ? CATEGORY_COLORS[cat] + '33' : 'transparent',
                color: category === cat ? CATEGORY_COLORS[cat] : 'var(--text-dim)',
                border: `1px solid ${category === cat ? CATEGORY_COLORS[cat] : 'var(--border)'}`,
              }}
            >
              {CATEGORY_ICONS[cat]} {cat}
            </button>
          ))}
        </div>

        {/* Advanced toggle */}
        <button
          onClick={() => setShowAdvanced(v => !v)}
          className="text-xs font-display tracking-widest mb-4 transition-colors"
          style={{ color: showAdvanced ? 'var(--accent)' : 'var(--text-dim)' }}
        >
          {showAdvanced ? '▼' : '▶'} ADVANCED OPTIONS
        </button>

        <AnimatePresence>
          {showAdvanced && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 gap-4 mb-4">
                {/* Location */}
                <div>
                  <label className="flex items-center gap-1 text-xs font-display mb-1.5" style={{ color: 'var(--text-dim)' }}>
                    <MapPin size={10} /> LOCATION
                  </label>
                  <select
                    value={location}
                    onChange={e => setLocation(e.target.value as Location)}
                    className="w-full px-3 py-2 rounded text-sm outline-none"
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)' }}
                  >
                    {LOCATIONS.map(l => (
                      <option key={l.value} value={l.value}>{l.label}</option>
                    ))}
                  </select>
                </div>

                {/* Mood sliders */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1 text-xs font-display mb-1.5" style={{ color: 'var(--text-dim)' }}>
                      <Heart size={10} /> MOOD BEFORE {moodEmoji(moodBefore)}
                    </label>
                    <input
                      type="range" min={1} max={10} value={moodBefore}
                      onChange={e => setMoodBefore(+e.target.value)}
                      className="w-full accent-violet-600"
                    />
                    <div className="flex justify-between text-xs" style={{ color: 'var(--text-dim)' }}>
                      <span>💀</span><span>{moodBefore}/10</span><span>🌟</span>
                    </div>
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs font-display mb-1.5" style={{ color: 'var(--text-dim)' }}>
                      <Heart size={10} /> MOOD AFTER {moodEmoji(moodAfter)}
                    </label>
                    <input
                      type="range" min={1} max={10} value={moodAfter}
                      onChange={e => setMoodAfter(+e.target.value)}
                      className="w-full accent-violet-600"
                    />
                    <div className="flex justify-between text-xs" style={{ color: 'var(--text-dim)' }}>
                      <span>💀</span><span>{moodAfter}/10</span><span>🌟</span>
                    </div>
                  </div>
                </div>

                {/* Recurring trigger */}
                <div>
                  <label className="text-xs font-display mb-1.5 block" style={{ color: 'var(--text-dim)' }}>
                    RECURRING TRIGGER (optional)
                  </label>
                  <input
                    value={trigger}
                    onChange={e => setTrigger(e.target.value)}
                    placeholder="lack of sleep, full moon, monday morning..."
                    className="w-full px-3 py-2 rounded text-sm outline-none"
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)' }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Actions */}
        <div className="flex gap-3">
          <motion.button
            onClick={handleSubmit}
            disabled={!title.trim() || submitting}
            whileTap={{ scale: 0.97 }}
            className="flex-1 py-3 rounded font-display text-sm tracking-widest flex items-center justify-center gap-2 transition-all disabled:opacity-40"
            style={{
              background: justSubmitted ? '#16a34a' : 'var(--accent)',
              color: 'white',
            }}
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
            {justSubmitted ? 'SAVED ✓' : submitting ? 'SAVING...' : 'SAVE EVENT'}
          </motion.button>

          <motion.button
            onClick={handleRandom}
            disabled={loadingRandom}
            whileTap={{ scale: 0.97 }}
            className="px-4 py-3 rounded font-display text-xs tracking-widest flex items-center gap-2 transition-all"
            style={{
              background: 'var(--bg3)',
              border: '1px solid var(--border)',
              color: 'var(--text-dim)',
            }}
            title="Suggest random events"
          >
            {loadingRandom ? <Loader2 size={12} className="animate-spin" /> : <Shuffle size={12} />}
            RANDOM
          </motion.button>
        </div>
      </motion.div>

      {/* Random suggestions */}
      <AnimatePresence>
        {randomSuggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="mt-3 rounded-lg border p-4"
            style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}
          >
            <p className="text-xs font-display tracking-widest mb-3" style={{ color: 'var(--text-dim)' }}>
              ⚡ MAYBE SOMETHING LIKE THIS HAPPENED?
            </p>
            <div className="flex flex-col gap-2">
              {randomSuggestions.map((s, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setTitle(s.title)
                    setCategory(s.category as Category)
                    setRandomSuggestions([])
                    inputRef.current?.focus()
                  }}
                  className="text-left px-3 py-2 rounded text-sm transition-all"
                  style={{
                    background: 'var(--bg3)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span className="mr-2">{CATEGORY_ICONS[s.category] || '📍'}</span>
                  {s.title}
                  <span className="ml-2 text-xs font-display" style={{ color: 'var(--chaos)' }}>
                    {s.chaos.toFixed(0)}% chaos
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
