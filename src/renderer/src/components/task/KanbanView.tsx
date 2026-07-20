import React, { useState, useCallback } from 'react'
import { useTaskFilters } from '../../stores/useTaskFilters'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import { KanbanCardSkeleton } from '../ui/Skeleton'
import type { Task } from '../../types'

interface Column {
  id: string
  titleKey: string
  color: string
  filter: (task: Task) => boolean
}

const columns: Column[] = [
  {
    id: 'todo',
    titleKey: 'kanban.todo',
    color: 'var(--color-text-tertiary)',
    filter: (t) => !t.completed && !t.inProgress && !t.isArchived,
  },
  {
    id: 'in-progress',
    titleKey: 'kanban.inProgress',
    color: 'var(--color-accent)',
    filter: (t) => !t.completed && t.inProgress && !t.isArchived,
  },
  {
    id: 'done',
    titleKey: 'kanban.done',
    color: 'var(--color-success, #059669)',
    filter: (t) => t.completed && !t.isArchived,
  },
]

export function KanbanView() {
  const filteredTasks = useTaskFilters()
  const { updateTask, isLoading } = useStore()
  const { t } = useTranslation()
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null)
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null)

  const handleDragStart = useCallback((e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('taskId', taskId)
    e.dataTransfer.effectAllowed = 'move'
    // Set drag image offset for slight lift feel
    e.dataTransfer.setDragImage((e.target as HTMLElement).closest('.kanban-task-card') || e.target as HTMLElement, 0, 0)
    setDraggingTaskId(taskId)
  }, [])

  const handleDragEnd = useCallback(() => {
    setDraggingTaskId(null)
    setDragOverColumn(null)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, columnId: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverColumn(columnId)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    // Only clear if leaving the column entirely (not entering a child)
    const related = e.relatedTarget as HTMLElement | null
    if (related && e.currentTarget.contains(related)) return
    setDragOverColumn(null)
  }, [])

  const handleDrop = useCallback(async (e: React.DragEvent, columnId: string) => {
    e.preventDefault()
    setDragOverColumn(null)
    setDraggingTaskId(null)
    const taskId = e.dataTransfer.getData('taskId')
    if (!taskId) return

    const updates: Partial<Task> = {}
    if (columnId === 'done') {
      updates.completed = true
      updates.inProgress = false
    } else if (columnId === 'in-progress') {
      updates.completed = false
      updates.inProgress = true
    } else {
      updates.completed = false
      updates.inProgress = false
    }

    try {
      await window.api.tasks.update(taskId, updates)
      updateTask(taskId, updates)
      await useStore.getState().loadAll()
    } catch {
      await useStore.getState().loadAll()
    }
  }, [updateTask])

  return (
    <div style={{
      display: 'flex',
      gap: 'var(--space-4)',
      padding: 'var(--space-4) var(--space-6)',
      height: '100%',
      overflow: 'auto',
    }}>
      {columns.map((col) => {
        const colTasks = filteredTasks.filter(col.filter)
        const isOver = dragOverColumn === col.id
        return (
          <div
            key={col.id}
            className={`kanban-column ${isOver ? 'kanban-column--drop-active' : ''}`}
            onDragOver={(e) => handleDragOver(e, col.id)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, col.id)}
            style={{
              flex: 1,
              minWidth: '280px',
              maxWidth: '400px',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 'var(--radius-lg)',
              border: isOver ? '2px solid var(--color-accent)' : '2px solid transparent',
              transition: 'background 200ms ease, border-color 200ms ease, box-shadow 200ms ease',
              overflow: 'hidden',
            }}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 'var(--space-3) var(--space-4)',
              borderBottom: '1px solid var(--color-border)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: 'var(--radius-full)',
                  background: col.color,
                }} />
                <span style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                }}>
                  {t(col.titleKey)}
                </span>
              </div>
              <span style={{
                fontSize: '12px',
                padding: '0 8px',
                height: '20px',
                display: 'flex',
                alignItems: 'center',
                borderRadius: 'var(--radius-full)',
                background: isOver ? 'var(--color-accent)' : 'var(--color-bg-tertiary)',
                color: isOver ? '#fff' : 'var(--color-text-tertiary)',
                fontWeight: 500,
                transition: 'background 200ms ease, color 200ms ease',
              }}>
                {colTasks.length}
              </span>
            </div>

            <div style={{
              flex: 1,
              overflow: 'auto',
              padding: 'var(--space-2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-1)',
            }}>
              <div className="kanban-card-list">
                {isLoading && colTasks.length === 0 ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <KanbanCardSkeleton key={i} />
                  ))
                ) : colTasks.length === 0 && !isOver ? (
                  <div style={{
                    padding: 'var(--space-8) var(--space-4)',
                    textAlign: 'center',
                    fontSize: '12px',
                    color: 'var(--color-text-tertiary)',
                  }}>
                    {t('task.noTasks')}
                  </div>
                ) : (
                  <>
                    {colTasks.map((task) => (
                      <KanbanTaskCard
                        key={task.id}
                        task={task}
                        isDragging={draggingTaskId === task.id}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                      />
                    ))}
                    {/* Drop indicator when hovering over a non-empty or empty column */}
                    {isOver && (
                      <div className="drop-indicator" />
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function KanbanTaskCard({ task, isDragging, onDragStart, onDragEnd }: {
  task: Task
  isDragging: boolean
  onDragStart: (e: React.DragEvent, taskId: string) => void
  onDragEnd: () => void
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className={`kanban-task-card ${isDragging ? 'kanban-card--source' : ''}`}
      draggable
      onDragStart={(e) => onDragStart(e, task.id)}
      onDragEnd={onDragEnd}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: 'var(--space-3)',
        borderRadius: 'var(--radius-md)',
        background: hovered ? 'var(--color-bg-hover)' : 'var(--color-bg-elevated)',
        border: '1px solid var(--color-border-subtle)',
        cursor: isDragging ? 'grabbing' : 'grab',
        userSelect: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: task.description ? '4px' : 0 }}>
        <span className={`task-title ${task.completed ? 'is-completed' : 'is-not-completed'}`}
          style={{
            fontSize: '13px',
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            flex: 1,
          }}>
          {task.title}
        </span>
      </div>
      {task.description && (
        <p style={{
          fontSize: '11px',
          color: 'var(--color-text-tertiary)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          marginBottom: '4px',
        }}>
          {task.description}
        </p>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        {task.priority > 0 && (
          <span style={{
            fontSize: '10px',
            padding: '1px 6px',
            borderRadius: 'var(--radius-full)',
            background: task.priority >= 3 ? 'var(--color-accent-subtle)' : 'var(--color-bg-tertiary)',
            color: task.priority >= 3 ? 'var(--color-accent)' : 'var(--color-text-tertiary)',
            fontWeight: 500,
          }}>
            {task.priority >= 3 ? '🔴' : task.priority === 2 ? '🟡' : '🟢'}
          </span>
        )}
        {task.dueDate && (
          <span style={{
            fontSize: '10px',
            color: 'var(--color-text-tertiary)',
          }}>
            {task.dueDate}
          </span>
        )}
      </div>
    </div>
  )
}
