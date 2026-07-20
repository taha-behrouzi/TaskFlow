import React, { useMemo } from 'react'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import { toYmd } from '../../lib/dateEngine'
import type { Task } from '../../types'
import { CalendarCellSkeleton } from '../ui/Skeleton'

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
const MONTH_KEYS = [
  'calendar.january', 'calendar.february', 'calendar.march', 'calendar.april',
  'calendar.may', 'calendar.june', 'calendar.july', 'calendar.august',
  'calendar.september', 'calendar.october', 'calendar.november', 'calendar.december',
]

function getGridDays(calendarDate: string): { date: string; isCurrentMonth: boolean; isToday: boolean }[] {
  const [y, m] = calendarDate.split('-').map(Number)
  const firstDay = new Date(y, m - 1, 1)
  const startOffset = firstDay.getDay()
  const daysInMonth = new Date(y, m, 0).getDate()
  const todayStr = toYmd(new Date())

  const cells: { date: string; isCurrentMonth: boolean; isToday: boolean }[] = []

  // Previous month padding
  const prevMonthDays = new Date(y, m - 1, 0).getDate()
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevMonthDays - i
    const dateStr = toYmd(new Date(y, m - 2, d))
    cells.push({ date: dateStr, isCurrentMonth: false, isToday: dateStr === todayStr })
  }

  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = toYmd(new Date(y, m - 1, d))
    cells.push({ date: dateStr, isCurrentMonth: true, isToday: dateStr === todayStr })
  }

  // Next month padding (fill to 42 cells = 6 rows)
  const remaining = 42 - cells.length
  for (let d = 1; d <= remaining; d++) {
    const dateStr = toYmd(new Date(y, m, d))
    cells.push({ date: dateStr, isCurrentMonth: false, isToday: dateStr === todayStr })
  }

  return cells
}

function getTasksForDay(tasks: Task[], dateStr: string): Task[] {
  return tasks.filter((t) => t.dueDate === dateStr && !t.completed && !t.isArchived)
}

function PriorityDot({ priority }: { priority: number }) {
  const colorMap: Record<number, string> = {
    0: 'var(--color-text-tertiary)',
    1: 'var(--color-priority-low)',
    2: 'var(--color-priority-medium)',
    3: 'var(--color-priority-high)',
    4: 'var(--color-priority-urgent)',
  }
  return (
    <span style={{
      display: 'inline-block',
      width: '5px',
      height: '5px',
      borderRadius: 'var(--radius-full)',
      background: colorMap[priority] || colorMap[0],
      flexShrink: 0,
    }} />
  )
}

export function CalendarView() {
  const { tasks, calendarDate, nextMonth, prevMonth, setQuickAddDate, setQuickAddOpen, setCurrentView, isLoading } = useStore()
  const { t } = useTranslation()

  const grid = useMemo(() => getGridDays(calendarDate), [calendarDate])

  const taskMap = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const cell of grid) {
      const dayTasks = getTasksForDay(tasks, cell.date)
      if (dayTasks.length > 0) map.set(cell.date, dayTasks)
    }
    return map
  }, [grid, tasks])

  const [y, m] = calendarDate.split('-').map(Number)
  const monthName = t(MONTH_KEYS[m - 1])

  const handleDayClick = (dateStr: string) => {
    setQuickAddDate(dateStr)
    setQuickAddOpen(true)
  }

  const handleTodayClick = () => {
    setCurrentView('today')
  }

  return (
    <div style={{ padding: 'var(--space-4) var(--space-5)', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Month Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <button
            onClick={prevMonth}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.color = 'var(--color-text-primary)' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)' }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '28px', height: '28px', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)', background: 'transparent',
              color: 'var(--color-text-secondary)', cursor: 'pointer', transition: 'all var(--transition-fast)', fontSize: '14px',
            }}
          >
            ‹
          </button>
          <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text-primary)', minWidth: '140px', textAlign: 'center' }}>
            {monthName} {y}
          </span>
          <button
            onClick={nextMonth}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.color = 'var(--color-text-primary)' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)' }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '28px', height: '28px', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)', background: 'transparent',
              color: 'var(--color-text-secondary)', cursor: 'pointer', transition: 'all var(--transition-fast)', fontSize: '14px',
            }}
          >
            ›
          </button>
        </div>
        <button
          onClick={handleTodayClick}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)' }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
          style={{
            padding: '4px 12px', borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)', background: 'transparent',
            color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 500,
            cursor: 'pointer', transition: 'all var(--transition-fast)',
          }}
        >
          {t('calendar.today')}
        </button>
      </div>

      {/* Weekday Headers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1px', marginBottom: '2px', flexShrink: 0 }}>
        {WEEKDAYS.map((day) => (
          <div key={day} style={{
            textAlign: 'center', fontSize: '11px', fontWeight: 600,
            color: 'var(--color-text-tertiary)', textTransform: 'uppercase',
            letterSpacing: '0.04em', padding: '6px 0',
          }}>
            {t(`calendar.${day}`)}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridTemplateRows: 'repeat(6, 1fr)', gap: '1px', flex: 1, minHeight: 0 }}>
        {(isLoading && tasks.length === 0)
          ? Array.from({ length: 42 }).map((_, i) => (
              <div key={`skel-${i}`} style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                <CalendarCellSkeleton />
              </div>
            ))
          : grid.map((cell) => {
          const dayTasks = taskMap.get(cell.date) || []
          const maxVisible = 3
          const visible = dayTasks.slice(0, maxVisible)
          const overflow = dayTasks.length - maxVisible
          const dayNum = parseInt(cell.date.split('-')[2], 10)

          return (
            <div
              key={cell.date}
              onClick={() => handleDayClick(cell.date)}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '4px 6px',
                borderRadius: 'var(--radius-md)',
                background: 'transparent',
                cursor: 'pointer',
                transition: 'background var(--transition-fast)',
                overflow: 'hidden',
                minHeight: 0,
                border: cell.isToday ? '1.5px solid var(--color-accent)' : '1.5px solid transparent',
              }}
            >
              <span style={{
                fontSize: '12px',
                fontWeight: cell.isToday ? 600 : 400,
                color: cell.isToday ? 'var(--color-accent)' : cell.isCurrentMonth ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
                opacity: cell.isCurrentMonth ? 1 : 0.5,
                marginBottom: '2px',
                lineHeight: '18px',
                flexShrink: 0,
              }}>
                {dayNum}
              </span>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', overflow: 'hidden', flex: 1, minHeight: 0 }}>
                {visible.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      fontSize: '10px',
                      fontWeight: 500,
                      lineHeight: '15px',
                      padding: '0 4px',
                      borderRadius: 'var(--radius-xs)',
                      background: `${task.priority >= 3 ? 'var(--color-accent-subtle)' : 'var(--color-bg-tertiary)'}`,
                      color: task.priority >= 3 ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {task.title}
                  </div>
                ))}
                {overflow > 0 && (
                  <span style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', paddingLeft: '4px', flexShrink: 0 }}>
                    +{overflow} {t('calendar.more')}
                  </span>
                )}
                {dayTasks.length > 0 && dayTasks.length <= maxVisible && (
                  <div style={{ display: 'flex', gap: '2px', flexWrap: 'wrap', paddingTop: '1px' }}>
                    {dayTasks.map((task) => (
                      <PriorityDot key={task.id} priority={task.priority} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
