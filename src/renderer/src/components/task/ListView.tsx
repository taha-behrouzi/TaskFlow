import React from 'react'
import { useTaskFilters } from '../../stores/useTaskFilters'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import { TaskCard } from './TaskCard'
import { EmptyState } from '../ui/EmptyState'
import { TaskCardSkeleton } from '../ui/Skeleton'

export function ListView() {
  const filteredTasks = useTaskFilters()
  const { currentView, isLoading } = useStore()
  const { t } = useTranslation()

  if (isLoading && filteredTasks.length === 0) {
    return (
      <div style={{ padding: 'var(--space-2) var(--space-4)' }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <TaskCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (filteredTasks.length === 0) {
    return (
      <EmptyState
        icon={currentView === 'completed' ? '✓' : currentView === 'archived' ? '📦' : '📝'}
        title={t('task.noTasks')}
        description={currentView === 'completed' ? t('task.noCompleted') : currentView === 'archived' ? t('task.noArchived') : t('task.noTasksDesc')}
      />
    )
  }

  return (
    <div style={{ padding: 'var(--space-2) var(--space-4)' }}>
      {filteredTasks.map((task) => (
        <TaskCard key={task.id} task={task} isArchivedView={currentView === 'archived'} />
      ))}
    </div>
  )
}
