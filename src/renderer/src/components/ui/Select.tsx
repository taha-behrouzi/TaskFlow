import React, { useState, useRef, useEffect } from 'react'

interface SelectOption {
  value: string
  label: string
  icon?: React.ReactNode
}

interface SelectProps {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  style?: React.CSSProperties
}

export function Select({ value, options, onChange, placeholder, style }: SelectProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div ref={ref} style={{ position: 'relative', ...style } as React.CSSProperties}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-2)',
          width: '100%',
          height: '34px',
          padding: '0 var(--space-3)',
          background: 'var(--color-bg-primary)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          fontSize: '13px',
          color: selected ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', overflow: 'hidden' }}>
          {selected?.icon}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {selected?.label || placeholder || 'Select...'}
          </span>
        </span>
        <span style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform var(--transition-fast)' }}>▾</span>
      </button>
      {open && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          marginTop: 'var(--space-1)',
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-lg)',
          zIndex: 50,
          overflow: 'hidden',
          animation: 'dropdownSlideIn 150ms ease both',
          maxHeight: '200px',
          overflowY: 'auto',
        }}>
          {options.map((opt) => (
            <button
              key={opt.value}
              onClick={() => { onChange(opt.value); setOpen(false) }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                width: '100%',
                padding: 'var(--space-2) var(--space-3)',
                fontSize: '13px',
                color: opt.value === value ? 'var(--color-accent)' : 'var(--color-text-primary)',
                background: opt.value === value ? 'var(--color-accent-subtle)' : 'transparent',
                textAlign: 'left',
                transition: 'background 120ms ease, color 120ms ease',
              }}
              onMouseEnter={(e) => {
                if (opt.value !== value) e.currentTarget.style.background = 'var(--color-bg-hover)'
              }}
              onMouseLeave={(e) => {
                if (opt.value !== value) e.currentTarget.style.background = 'transparent'
              }}
            >
              {opt.icon}
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface ColorPickerProps {
  value: string
  onChange: (color: string) => void
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#ef4444',
  '#f97316', '#f59e0b', '#22c55e', '#14b8a6', '#06b6d4',
  '#3b82f6', '#64748b',
]

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
      {COLORS.map((color) => (
        <button
          key={color}
          onClick={() => onChange(color)}
          style={{
            width: '24px',
            height: '24px',
            borderRadius: 'var(--radius-full)',
            background: color,
            border: value === color ? '2px solid var(--color-text-primary)' : '2px solid transparent',
            outline: value === color ? `2px solid ${color}` : 'none',
            outlineOffset: '2px',
            transition: 'all var(--transition-fast)',
            cursor: 'pointer',
          }}
        />
      ))}
    </div>
  )
}
