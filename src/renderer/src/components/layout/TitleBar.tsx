import React, { useState } from 'react'

export function TitleBar() {
  const [hovered, setHovered] = useState<string | null>(null)

  return (
    <div
      className="titlebar"
      style={{
        height: 'var(--titlebar-height)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--color-bg-secondary)',
        borderBottom: '1px solid var(--color-border-subtle)',
        WebkitAppRegion: 'drag',
        userSelect: 'none',
        flexShrink: 0,
        transition: 'background var(--transition-base)',
      } as React.CSSProperties}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        paddingLeft: 'var(--space-4)',
        fontSize: '12px',
        fontWeight: 600,
        color: 'var(--color-text-secondary)',
        letterSpacing: '0.01em',
      }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
        TaskFlow
      </div>
      <div style={{ display: 'flex', alignItems: 'center', WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        {[
          { id: 'min', icon: <svg width="10" height="1" viewBox="0 0 10 1"><rect width="10" height="1" fill="currentColor" /></svg>, action: () => window.api.window.minimize() },
          { id: 'max', icon: <svg width="10" height="10" viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" rx="1" stroke="currentColor" fill="none" strokeWidth="1" /></svg>, action: () => window.api.window.maximize() },
          { id: 'close', icon: <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>, action: () => window.api.window.close() },
        ].map((btn) => (
          <button
            key={btn.id}
            onClick={btn.action}
            onMouseEnter={() => setHovered(btn.id)}
            onMouseLeave={() => setHovered(null)}
            aria-label={btn.id === 'close' ? 'Close' : btn.id === 'max' ? 'Maximize' : 'Minimize'}
            style={{
              width: '36px',
              height: 'var(--titlebar-height)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: btn.id === 'close' && hovered === 'close' ? '#e81123' : hovered === btn.id ? 'var(--color-bg-hover)' : 'transparent',
              color: btn.id === 'close' && hovered === 'close' ? '#fff' : 'var(--color-text-secondary)',
              transition: 'all var(--transition-fast)',
            }}
          >
            {btn.icon}
          </button>
        ))}
      </div>
    </div>
  )
}
