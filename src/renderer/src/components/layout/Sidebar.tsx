import React, { useState } from 'react'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import type { AppView } from '../../types'

interface SidebarProps {
  onSettingsClick: () => void
}

export function Sidebar({ onSettingsClick }: SidebarProps) {
  const { currentView, setCurrentView, selectedCategoryId, setSelectedCategoryId, categories, stats, setQuickAddOpen } = useStore()
  const { t } = useTranslation()
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)

  const navItems: { id: AppView; icon: React.ReactNode; label: string; badge?: number }[] = [
    { id: 'today', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>, label: t('nav.today'), badge: stats.dueToday },
    { id: 'upcoming', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>, label: t('nav.upcoming'), badge: stats.upcoming },
    { id: 'all', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>, label: t('nav.all'), badge: stats.pending },
    { id: 'completed', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>, label: t('nav.completed'), badge: stats.completed },
    { id: 'archived', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg>, label: t('nav.archived'), badge: stats.archived },
  ]

  const navStyle = (id: string): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
    width: '100%',
    padding: '0 var(--space-3)',
    height: '32px',
    borderRadius: 'var(--radius-md)',
    fontSize: '13px',
    fontWeight: currentView === id ? 500 : 400,
    color: currentView === id ? 'var(--color-sidebar-text-active)' : 'var(--color-sidebar-text)',
    background: currentView === id ? 'var(--color-sidebar-active)' : hoveredItem === id ? 'var(--color-sidebar-hover)' : 'transparent',
    transition: 'background 150ms ease, color 150ms ease, transform 120ms ease, box-shadow 150ms ease',
    cursor: 'pointer',
    textAlign: 'left',
    border: 'none',
    outline: 'none',
    transform: hoveredItem === id && currentView !== id ? 'translateX(2px)' : 'translateX(0)',
  })

  return (
    <div
      className="sidebar glass"
      style={{
        width: 'var(--sidebar-width)',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--color-sidebar-bg)',
        borderRight: '1px solid var(--color-sidebar-border)',
        overflow: 'hidden',
        flexShrink: 0,
        transition: 'background var(--transition-base)',
      }}
    >
      <div style={{ flex: 1, overflow: 'auto', padding: 'var(--space-3)', paddingBottom: 'var(--space-2)' }}>
        <button
          onClick={() => setQuickAddOpen(true)}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-accent-hover)'; e.currentTarget.style.transform = 'translateY(-1px)' }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--color-accent)'; e.currentTarget.style.transform = 'translateY(0)' }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'var(--space-2)',
            width: '100%',
            height: '34px',
            marginBottom: 'var(--space-5)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-accent)',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 500,
            border: 'none',
            cursor: 'pointer',
            transition: 'all var(--transition-fast)',
            boxShadow: '0 1px 3px rgba(79, 70, 229, 0.3)',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t('task.new')}
        </button>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              onMouseEnter={() => setHoveredItem(item.id)}
              onMouseLeave={() => setHoveredItem(null)}
              style={navStyle(item.id)}
            >
              <span style={{ width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: currentView === item.id ? 1 : 0.6 }}>{item.icon}</span>
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span style={{
                  fontSize: '11px',
                  minWidth: '18px',
                  height: '18px',
                  padding: '0 5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 'var(--radius-full)',
                  background: currentView === item.id ? 'var(--color-accent)' : 'var(--color-bg-active)',
                  color: currentView === item.id ? '#fff' : 'var(--color-text-secondary)',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                }}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {categories.length > 0 && (
          <div style={{ marginTop: 'var(--space-6)' }}>
            <div style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--color-text-tertiary)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              padding: '0 var(--space-3)',
              marginBottom: 'var(--space-2)',
            }}>
              {t('nav.categories')}
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
              {categories.map((cat) => {
                const isActive = currentView === 'category' && selectedCategoryId === cat.id
                const catKey = `cat-${cat.id}`
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategoryId(cat.id)}
                    onMouseEnter={() => setHoveredItem(catKey)}
                    onMouseLeave={() => setHoveredItem(null)}
                    style={{
                      ...navStyle(catKey),
                      fontWeight: isActive ? 500 : 400,
                      color: isActive ? 'var(--color-sidebar-text-active)' : 'var(--color-sidebar-text)',
                      background: isActive ? 'var(--color-sidebar-active)' : hoveredItem === catKey ? 'var(--color-sidebar-hover)' : 'transparent',
                    } as React.CSSProperties}
                  >
                    <span style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: 'var(--radius-full)',
                      background: cat.color,
                      flexShrink: 0,
                    }} />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {cat.name}
                    </span>
                  </button>
                )
              })}
            </nav>
          </div>
        )}
      </div>

      <div style={{ padding: 'var(--space-3)', borderTop: '1px solid var(--color-sidebar-border)' }}>
        <div style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', background: 'var(--color-bg-scrim)', marginBottom: 'var(--space-2)' }}>
          <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', marginBottom: 'var(--space-2)', fontWeight: 500 }}>{t('stats.progress')}</div>
          <div style={{ height: '3px', borderRadius: 'var(--radius-full)', background: 'var(--color-border)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${stats.total > 0 ? (stats.completed / stats.total) * 100 : 0}%`, borderRadius: 'var(--radius-full)', background: 'var(--color-accent)', transition: 'width var(--transition-slow)' }} />
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', marginTop: 'var(--space-1_5)', fontVariantNumeric: 'tabular-nums' }}>
            {stats.completed}/{stats.total}
          </div>
        </div>

        <button
          onClick={onSettingsClick}
          onMouseEnter={() => setHoveredItem('settings')}
          onMouseLeave={() => setHoveredItem(null)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            width: '100%',
            padding: '0 var(--space-3)',
            height: '32px',
            borderRadius: 'var(--radius-md)',
            fontSize: '13px',
            color: hoveredItem === 'settings' ? 'var(--color-sidebar-text-active)' : 'var(--color-sidebar-text)',
            background: hoveredItem === 'settings' ? 'var(--color-sidebar-hover)' : 'transparent',
            transition: 'all var(--transition-fast)',
            cursor: 'pointer',
            border: 'none',
            outline: 'none',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
            <circle cx="12" cy="12" r="3"/><path d="M12 1v2"/><path d="M12 21v2"/><path d="M4.22 4.22l1.42 1.42"/><path d="M18.36 18.36l1.42 1.42"/><path d="M1 12h2"/><path d="M21 12h2"/><path d="M4.22 19.78l1.42-1.42"/><path d="M18.36 5.64l1.42-1.42"/>
          </svg>
          <span style={{ flex: 1, textAlign: 'left' }}>{t('settings.title')}</span>
          <kbd style={{ fontSize: '10px', padding: '1px 5px', borderRadius: 'var(--radius-xs)', background: 'var(--color-bg-tertiary)', border: '1px solid var(--color-border)', color: 'var(--color-text-tertiary)', fontFamily: 'var(--font-sans)' }}>Ctrl+,</kbd>
        </button>
      </div>
    </div>
  )
}
