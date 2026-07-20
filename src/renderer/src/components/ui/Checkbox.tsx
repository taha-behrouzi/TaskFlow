import React from 'react'

interface CheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  onClick?: (e: React.MouseEvent) => void
  size?: number
  color?: string
}

export function Checkbox({ checked, onChange, onClick, size = 18, color = 'var(--color-accent)' }: CheckboxProps) {
  return (
    <button role="checkbox" aria-checked={checked}
      onClick={(e) => { if (onClick) onClick(e); onChange(!checked) }}
      style={{
        width: size, height: size, minWidth: size, minHeight: size,
        borderRadius: checked ? 'var(--radius-xs)' : 'var(--radius-full)',
        border: checked ? 'none' : '1.5px solid var(--color-border-strong)',
        background: checked ? color : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', transition: 'all var(--transition-fast)', padding: 0,
      }}
      onMouseEnter={(e) => { if (!checked) e.currentTarget.style.borderColor = 'var(--color-text-tertiary)' }}
      onMouseLeave={(e) => { if (!checked) e.currentTarget.style.borderColor = 'var(--color-border-strong)' }}
    >
      {checked && (
        <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 12 12" fill="none">
          <path d="M2.5 6l2.5 2.5 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}
