import { create } from 'zustand'
import type { Task, Tag, Category, Stats, Filters, Theme, AppView, SortBy, SortOrder, Attachment } from '../types'
import { toYmd } from '../lib/dateEngine'

function getMonthStart(date: Date): string {
  return toYmd(new Date(date.getFullYear(), date.getMonth(), 1))
}

interface AppState {
  tasks: Task[]
  archivedTasks: Task[]
  tags: Tag[]
  categories: Category[]
  stats: Stats
  filters: Filters
  theme: Theme
  currentView: AppView
  selectedCategoryId: string | null
  selectedTagId: string | null
  isQuickAddOpen: boolean
  quickAddDate: string | null
  searchQuery: string
  isLoading: boolean
  isBackupLoading: boolean
  calendarDate: string
  /** Attachment list per task — key is taskId */
  taskAttachments: Record<string, Attachment[]>

  setTasks: (tasks: Task[]) => void
  setArchivedTasks: (tasks: Task[]) => void
  addTask: (task: Task) => void
  updateTask: (id: string, updates: Partial<Task>) => void
  removeTask: (id: string) => void
  archiveTask: (id: string) => Promise<void>
  unarchiveTask: (id: string) => Promise<void>
  setTags: (tags: Tag[]) => void
  addTag: (tag: Tag) => void
  removeTag: (id: string) => void
  setCategories: (categories: Category[]) => void
  addCategory: (category: Category) => void
  removeCategory: (id: string) => void
  setStats: (stats: Stats) => void
  setFilters: (filters: Partial<Filters>) => void
  setTheme: (theme: Theme) => void
  setCurrentView: (view: AppView) => void
  setSelectedCategoryId: (id: string | null) => void
  setSelectedTagId: (id: string | null) => void
  setQuickAddOpen: (open: boolean) => void
  setQuickAddDate: (date: string | null) => void
  setSearchQuery: (query: string) => void
  setIsLoading: (loading: boolean) => void
  setIsBackupLoading: (loading: boolean) => void
  setCalendarDate: (date: string) => void
  nextMonth: () => void
  prevMonth: () => void
  exportBackup: () => Promise<{ success: boolean; path?: string; error?: string }>
  importBackup: () => Promise<{ success: boolean; error?: string }>
  loadAll: () => Promise<void>
  /** Load attachments for a task into the store */
  loadAttachments: (taskId: string) => Promise<void>
  /** Optimistically add an attachment and re-fetch */
  addAttachment: (taskId: string, sourcePath: string) => Promise<Attachment | null>
  /** Optimistically remove an attachment and re-fetch */
  removeAttachment: (taskId: string, attachmentId: string) => Promise<void>
}

export const useStore = create<AppState>((set, get) => ({
  tasks: [],
  archivedTasks: [],
  tags: [],
  categories: [],
  stats: { total: 0, completed: 0, pending: 0, overdue: 0, dueToday: 0, upcoming: 0, archived: 0 },
  filters: { sortBy: 'created' as SortBy, sortOrder: 'desc' as SortOrder },
  theme: 'light',
  currentView: 'today',
  selectedCategoryId: null,
  selectedTagId: null,
  isQuickAddOpen: false,
  quickAddDate: null,
  searchQuery: '',
  isLoading: true,
  isBackupLoading: false,
  calendarDate: getMonthStart(new Date()),
  taskAttachments: {},

  setTasks: (tasks) => set({ tasks }),
  setArchivedTasks: (archivedTasks) => set({ archivedTasks }),
  addTask: (task) => set((s) => ({ tasks: [task, ...s.tasks] })),
  updateTask: (id, updates) => set((s) => ({
    tasks: s.tasks.map((t) => t.id === id ? { ...t, ...updates } : t),
  })),
  removeTask: (id) => set((s) => ({
    tasks: s.tasks.filter((t) => t.id !== id),
  })),
  archiveTask: async (id) => {
    try {
      await window.api.tasks.archive(id)
      set((s) => {
        const task = s.tasks.find((t) => t.id === id)
        if (task) {
          return {
            tasks: s.tasks.filter((t) => t.id !== id),
            archivedTasks: [{ ...task, isArchived: true }, ...s.archivedTasks],
          }
        }
        return {}
      })
      await useStore.getState().loadAll()
    } catch {}
  },
  unarchiveTask: async (id) => {
    try {
      await window.api.tasks.unarchive(id)
      set((s) => {
        const task = s.archivedTasks.find((t) => t.id === id)
        if (task) {
          return {
            archivedTasks: s.archivedTasks.filter((t) => t.id !== id),
          }
        }
        return {}
      })
      await useStore.getState().loadAll()
    } catch {}
  },
  setTags: (tags) => set({ tags }),
  addTag: (tag) => set((s) => ({ tags: [...s.tags, tag] })),
  removeTag: (id) => set((s) => ({ tags: s.tags.filter((t) => t.id !== id) })),
  setCategories: (categories) => set({ categories }),
  addCategory: (category) => set((s) => ({ categories: [...s.categories, category] })),
  removeCategory: (id) => set((s) => ({
    categories: s.categories.filter((c) => c.id !== id),
    selectedCategoryId: s.selectedCategoryId === id ? null : s.selectedCategoryId,
  })),
  setStats: (stats) => set({ stats }),
  setFilters: (filters) => set((s) => ({ filters: { ...s.filters, ...filters } })),
  setTheme: (theme) => set({ theme }),
  setCurrentView: (currentView) => set({ currentView, selectedCategoryId: null, selectedTagId: null }),
  setSelectedCategoryId: (id) => set({ selectedCategoryId: id, currentView: 'category' }),
  setSelectedTagId: (id) => set({ selectedTagId: id, currentView: 'tag' }),
  setQuickAddOpen: (open) => set({ isQuickAddOpen: open }),
  setQuickAddDate: (date) => set({ quickAddDate: date }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setIsBackupLoading: (isBackupLoading) => set({ isBackupLoading }),
  setCalendarDate: (date) => set({ calendarDate: date }),
  nextMonth: () => {
    const cur = new Date(get().calendarDate)
    const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
    set({ calendarDate: getMonthStart(next) })
  },
  prevMonth: () => {
    const cur = new Date(get().calendarDate)
    const prev = new Date(cur.getFullYear(), cur.getMonth() - 1, 1)
    set({ calendarDate: getMonthStart(prev) })
  },

  exportBackup: async () => {
    set({ isBackupLoading: true })
    try {
      const result = await window.api.system.exportBackup()
      set({ isBackupLoading: false })
      return result
    } catch (err: any) {
      set({ isBackupLoading: false })
      return { success: false, error: err.message || 'Export failed' }
    }
  },

  importBackup: async () => {
    set({ isBackupLoading: true })
    try {
      const result = await window.api.system.importBackup()
      set({ isBackupLoading: false })
      if (result.success) {
        await useStore.getState().loadAll()
      }
      return result
    } catch (err: any) {
      set({ isBackupLoading: false })
      return { success: false, error: err.message || 'Import failed' }
    }
  },

  loadAll: async () => {
    set({ isLoading: true })
    try {
      const [tasks, archivedTasks, tags, categories, stats] = await Promise.all([
        window.api.tasks.getAll(),
        window.api.tasks.getAll({ archived: true }),
        window.api.tags.getAll(),
        window.api.categories.getAll(),
        window.api.stats.get(),
      ])
      set({ tasks, archivedTasks, tags, categories, stats, isLoading: false })
    } catch {
      set({ isLoading: false })
    }
  },

  loadAttachments: async (taskId: string) => {
    try {
      const attachments = await window.api.attachments.get(taskId)
      set((s) => ({ taskAttachments: { ...s.taskAttachments, [taskId]: attachments } }))
    } catch {}
  },

  addAttachment: async (taskId: string, sourcePath: string) => {
    try {
      const result = await window.api.attachments.add(taskId, sourcePath)
      if (result && !result.error) {
        const attachments = await window.api.attachments.get(taskId)
        set((s) => ({ taskAttachments: { ...s.taskAttachments, [taskId]: attachments } }))
        return result as Attachment
      }
    } catch {}
    return null
  },

  removeAttachment: async (taskId: string, attachmentId: string) => {
    try {
      await window.api.attachments.remove(attachmentId)
      const attachments = await window.api.attachments.get(taskId)
      set((s) => ({ taskAttachments: { ...s.taskAttachments, [taskId]: attachments } }))
    } catch {}
  },
}))
