import React from 'react'

interface EmptyStateProps { icon: string; title: string; description: string; action?: React.ReactNode }

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-12) var(--space-6)', textAlign: 'center' }}>
      <div style={{ fontSize: '40px', marginBottom: 'var(--space-4)', opacity: 0.5, filter: 'grayscale(0.3)' }}>{icon}</div>
      <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 'var(--space-1)', letterSpacing: '-0.01em' }}>{title}</h3>
      <p style={{ fontSize: '13px', color: 'var(--color-text-tertiary)', maxWidth: '280px', lineHeight: 1.5, marginBottom: action ? 'var(--space-5)' : 0 }}>{description}</p>
      {action}
    </div>
  )
}
