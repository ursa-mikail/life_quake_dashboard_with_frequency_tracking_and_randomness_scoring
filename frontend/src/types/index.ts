export interface FrequencyPattern {
  daily: number
  weekly: number
  monthly: number
  evidence_strength: number
}

export interface LifeEvent {
  id: string
  user_id: string
  event_title: string
  event_category: Category
  randomness_score: number
  frequency_pattern?: FrequencyPattern
  timestamp: string
  location_rough: Location
  mood_before?: number
  mood_after?: number
  is_recurring_trigger?: string
  tags: string[]
  raw_entropy?: number
  created_at: string
}

export type Category = 'work' | 'love' | 'health' | 'money' | 'chaos' | 'social' | 'existential' | 'mundane'
export type Location = 'home' | 'work' | 'thirdPlace' | 'transit' | 'void' | 'unknown'

export interface AutocompleteResult {
  suggestion: string
  suggestion_type: 'learned' | 'wild' | 'hybrid'
  weight: number
  category?: string
}

export interface InsightCard {
  title: string
  body: string
  category: string
  intensity: number
  icon: string
}

export interface HeatmapPoint {
  hour: number
  day: number
  count: number
}

export interface DashboardStats {
  total_events: number
  chaos_index: number
  top_category: string
  avg_mood_delta: number
  frequency_cards: InsightCard[]
  recent_events: LifeEvent[]
  heatmap_data: HeatmapPoint[]
  category_breakdown: Record<string, number>
}

export interface RandomEventSuggestion {
  title: string
  category: string
  chaos: number
}

export interface WSMessage {
  type: 'new_event' | 'search_activity' | 'connected'
  payload: unknown
}

export interface CreateEventRequest {
  event_title: string
  event_category: Category
  location_rough: Location
  mood_before?: number
  mood_after?: number
  is_recurring_trigger?: string
  tags: string[]
}
