import { useStore } from './useStore'
import type { Task, Recurrence } from '../types'
import { addDays, addWeeks, addMonths, addYears } from 'date-fns'
import { today, isToday, isFuture, compare, classify, toDate, toYmd } from '../lib/dateEngine'

export { today as getTodayStr }

export function useTaskFilters() {
  const { tasks, archivedTasks, filters, currentView, selectedCategoryId, selectedTagId, searchQuery } = useStore()

  // For the archived view, use the archivedTasks list directly
  if (currentView === 'archived') {
    let filtered = [...archivedTasks]
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
      )
    }
    filtered.sort((a, b) => {
      const dir = filters.sortOrder === 'asc' ? 1 : -1
      switch (filters.sortBy) {
        case 'dueDate': {
          if (!a.dueDate && !b.dueDate) return 0
          if (!a.dueDate) return 1
          if (!b.dueDate) return -1
          const dateCmp = compare(a.dueDate, b.dueDate)
          if (dateCmp !== 0) return dir * dateCmp
          if (a.dueTime && b.dueTime) return dir * a.dueTime.localeCompare(b.dueTime)
          if (a.dueTime) return dir * -1
          if (b.dueTime) return dir * 1
          return 0
        }
        case 'priority':
          return dir * ((b.priority as number) - (a.priority as number))
        case 'title':
          return dir * a.title.localeCompare(b.title)
        case 'created':
        default:
          return dir * (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      }
    })
    return filtered
  }

  let filtered = [...tasks]

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase()
    filtered = filtered.filter(
      (t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    )
  }

  switch (currentView) {
    case 'today':
      filtered = filtered.filter((t) => {
        if (t.completed) return false
        const c = classify(t.dueDate)
        return c === 'today' || c === 'none' || c === 'past'
      })
      break
    case 'upcoming':
      filtered = filtered.filter((t) => {
        if (t.completed) return false
        return classify(t.dueDate) === 'upcoming'
      })
      break
    case 'completed':
      filtered = filtered.filter((t) => t.completed)
      break
    case 'category':
      if (selectedCategoryId) {
        filtered = filtered.filter((t) => t.categoryId === selectedCategoryId && !t.completed)
      } else {
        filtered = filtered.filter((t) => !t.completed)
      }
      break
    case 'tag':
      if (selectedTagId) {
        filtered = filtered.filter((t) => t.tagIds.includes(selectedTagId) && !t.completed)
      } else {
        filtered = filtered.filter((t) => !t.completed)
      }
      break
    case 'all':
    default:
      break
  }

  if (filters.completed === false) {
    filtered = filtered.filter((t) => !t.completed)
  } else if (filters.completed === true) {
    filtered = filtered.filter((t) => t.completed)
  }

  if (filters.categoryId && currentView !== 'category') {
    filtered = filtered.filter((t) => t.categoryId === filters.categoryId)
  }
  if (filters.tagId && currentView !== 'tag') {
    filtered = filtered.filter((t) => t.tagIds.includes(filters.tagId!))
  }

  const parentMap = new Map<string, Task>()
  for (const t of tasks) {
    if (t.parentId) parentMap.set(t.id, t)
  }

  filtered.sort((a, b) => {
    const parentA = parentMap.get(a.id)
    const parentB = parentMap.get(b.id)
    if (parentA && !parentB) return 1
    if (!parentA && parentB) return -1
    if (a.parentId === b.id) return 1
    if (b.parentId === a.id) return -1

    const dir = filters.sortOrder === 'asc' ? 1 : -1

    switch (filters.sortBy) {
      case 'dueDate': {
        if (!a.dueDate && !b.dueDate) return 0
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        const dateCmp = compare(a.dueDate, b.dueDate)
        if (dateCmp !== 0) return dir * dateCmp
        if (a.dueTime && b.dueTime) return dir * a.dueTime.localeCompare(b.dueTime)
        if (a.dueTime) return dir * -1
        if (b.dueTime) return dir * 1
        return 0
      }
      case 'priority':
        return dir * ((b.priority as number) - (a.priority as number))
      case 'title':
        return dir * a.title.localeCompare(b.title)
      case 'created':
      default:
        return dir * (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    }
  })

  return filtered
}

export function useSubtasks(parentId: string): Task[] {
  const { tasks } = useStore()
  return tasks.filter((t) => t.parentId === parentId)
}

export function getNextDueDate(recurrence: Recurrence | null, currentDueDate: string): string {
  const base = toDate(currentDueDate)
  if (!base) return currentDueDate
  let next: Date
  switch (recurrence) {
    case 'daily': next = addDays(base, 1); break
    case 'weekly': next = addWeeks(base, 1); break
    case 'biweekly': next = addWeeks(base, 2); break
    case 'monthly': next = addMonths(base, 1); break
    case 'yearly': next = addYears(base, 1); break
    default: next = addDays(base, 1); break
  }
  return toYmd(next)
}
