import React from 'react'

interface SkeletonProps {
  width?: string | number
  height?: string | number
  borderRadius?: string
  style?: React.CSSProperties
}

/** Single shimmer bar. GPU-accelerated: only background-position animates. */
export function Skeleton({ width = '100%', height = '14px', borderRadius = 'var(--radius-sm)', style }: SkeletonProps) {
  return (
    <div
      className="skeleton"
      style={{ width, height, borderRadius, ...style }}
    />
  )
}

/** Pre-built skeleton that mimics a task card row. */
export function TaskCardSkeleton() {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)' }}>
      <Skeleton width="18px" height="18px" borderRadius="var(--radius-full)" style={{ flexShrink: 0, marginTop: '1px' }} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Skeleton width="60%" height="14px" />
          <Skeleton width="32px" height="14px" borderRadius="var(--radius-full)" />
          <Skeleton width="48px" height="14px" borderRadius="var(--radius-full)" />
        </div>
        <Skeleton width="40%" height="11px" />
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Skeleton width="56px" height="11px" borderRadius="var(--radius-full)" />
          <Skeleton width="40px" height="11px" borderRadius="var(--radius-full)" />
        </div>
      </div>
    </div>
  )
}

/** Pre-built skeleton for a calendar grid cell. */
export function CalendarCellSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', padding: '4px 6px' }}>
      <Skeleton width="18px" height="12px" />
      <Skeleton width="100%" height="10px" />
      <Skeleton width="80%" height="10px" />
    </div>
  )
}

/** Pre-built skeleton for a Kanban column card. */
export function KanbanCardSkeleton() {
  return (
    <div style={{ padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <Skeleton width="80%" height="13px" />
      <Skeleton width="50%" height="11px" />
      <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
        <Skeleton width="24px" height="10px" borderRadius="var(--radius-full)" />
        <Skeleton width="48px" height="10px" borderRadius="var(--radius-full)" />
      </div>
    </div>
  )
}
