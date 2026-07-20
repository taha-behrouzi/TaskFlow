export interface Task {
  id: string
  title: string
  description: string
  completed: boolean
  inProgress: boolean
  isArchived: boolean
  priority: Priority
  dueDate: string | null
  dueTime: string | null
  recurrence: Recurrence | null
  categoryId: string | null
  parentId: string | null
  sortOrder: number
  tagIds: string[]
  createdAt: string
  updatedAt: string
  subtasks?: Task[]
}

export interface Attachment {
  id: string
  taskId: string
  fileName: string
  filePath: string
  fileSize: number
  fileIv: string
  fileTag: string
  createdAt: string
}

export type Priority = 0 | 1 | 2 | 3 | 4

export const PriorityValues = {
  None: 0,
  Low: 1,
  Medium: 2,
  High: 3,
  Urgent: 4,
} as const

export type Recurrence = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly'

export interface Tag {
  id: string
  name: string
  color: string
  createdAt: string
}

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  sortOrder: number
  createdAt: string
}

export interface Stats {
  total: number
  completed: number
  pending: number
  overdue: number
  dueToday: number
  upcoming: number
  archived: number
}

export type Theme = 'light' | 'dark' | 'system'
export type SortBy = 'created' | 'dueDate' | 'priority' | 'title'
export type SortOrder = 'asc' | 'desc'
export type AccentColor = 'indigo' | 'violet' | 'rose' | 'teal' | 'emerald' | 'orange' | 'sky' | 'amber'

export interface Filters {
  categoryId?: string
  tagId?: string
  completed?: boolean
  search?: string
  sortBy: SortBy
  sortOrder: SortOrder
}

export type AppView = 'today' | 'upcoming' | 'all' | 'completed' | 'archived' | 'category' | 'tag' | 'calendar'
export type Language = 'en' | 'fa' | 'ar' | 'he' | 'ms' | 'es' | 'fr' | 'de' | 'tr' | 'ru' | 'zh' | 'ja' | 'pt' | 'it'

export interface LanguageConfig {
  code: Language
  name: string
  nativeName: string
  dir: 'ltr' | 'rtl'
}

export interface AppSettings {
  theme: Theme
  accentColor: AccentColor
  language: Language
  transparency: boolean
  animations: boolean
  showCompletedInAll: boolean
  dateFormat: 'relative' | 'absolute'
}
