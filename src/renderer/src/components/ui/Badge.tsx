import React from 'react'
import type { Priority } from '../../types'
import { useTranslation } from '../../i18n'
import { isOverdue } from '../../lib/dateEngine'

interface BadgeProps { children: React.ReactNode; color?: string; size?: 'sm' | 'md' }

export function Badge({ children, color = 'var(--color-accent)', size = 'sm' }: BadgeProps) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '3px',
      padding: size === 'sm' ? '1px 7px' : '2px 9px',
      borderRadius: 'var(--radius-full)',
      fontSize: size === 'sm' ? '10.5px' : '11.5px',
      fontWeight: 500, lineHeight: '16px',
      background: `${color}15`, color,
      whiteSpace: 'nowrap',
    }}>
      {children}
    </span>
  )
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const config: Record<number, { label: string; color: string }> = {
    0: { label: '—', color: 'var(--color-text-tertiary)' },
    1: { label: 'Low', color: 'var(--color-priority-low)' },
    2: { label: 'Medium', color: 'var(--color-priority-medium)' },
    3: { label: 'High', color: 'var(--color-priority-high)' },
    4: { label: 'Urgent', color: 'var(--color-priority-urgent)' },
  }
  const c = config[priority as number] || config[0]
  if (priority === 0) return null
  return <Badge color={c.color}>{c.label}</Badge>
}

export function DueBadge({ date, dueTime, completed }: { date: string | null; dueTime?: string | null; completed: boolean }) {
  const { t } = useTranslation()
  if (!date || completed) return null
  const dateStr = date.substring(0, 10)
  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const diff = Math.floor((new Date(dateStr).getTime() - new Date(todayStr).getTime()) / (1000 * 60 * 60 * 24))

  const overdue = isOverdue(date, dueTime || null, completed)
  let color = 'var(--color-info)'
  let label = ''
  if (overdue) { color = 'var(--color-danger)'; label = t('date.overdue') }
  else if (diff === 0) { color = 'var(--color-warning)'; label = t('date.dueToday') }
  else if (diff === 1) { label = t('date.dueTomorrow') }
  else { label = t('date.dueIn', { days: diff }) }

  const timeDisplay = dueTime ? ` ${t('date.atTime', { time: dueTime })}` : ''

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
      <Badge color={color}>{label}</Badge>
      {dueTime && (
        <Badge color={overdue ? 'var(--color-danger)' : 'var(--color-text-tertiary)'}>{dueTime}</Badge>
      )}
    </span>
  )
}
