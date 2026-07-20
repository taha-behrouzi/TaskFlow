import React, { useState, useRef, useEffect } from 'react'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import type { SortBy, AppView } from '../../types'

export function Header() {
  const { currentView, selectedCategoryId, selectedTagId, categories, tags, searchQuery, setSearchQuery, filters, setFilters, setCurrentView } = useStore()
  const { t } = useTranslation()
  const [searchFocused, setSearchFocused] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
      if (e.key === 'Escape') {
        setSearchQuery('')
        searchRef.current?.blur()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setSearchQuery])

  const viewTitle = (): string => {
    switch (currentView) {
      case 'today': return t('nav.today')
      case 'upcoming': return t('nav.upcoming')
      case 'all': return t('nav.all')
      case 'completed': return t('nav.completed')
      case 'archived': return t('nav.archived')
      case 'calendar': return t('nav.calendar')
      case 'category': return categories.find((c) => c.id === selectedCategoryId)?.name || t('nav.categories')
      case 'tag': return tags.find((tg) => tg.id === selectedTagId)?.name || t('nav.tags')
      default: return t('nav.all')
    }
  }

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 var(--space-6)',
      height: 'var(--header-height)',
      borderBottom: '1px solid var(--color-border-subtle)',
      background: 'var(--color-bg-primary)',
      flexShrink: 0,
    }}>
      <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-text-primary)', letterSpacing: '-0.02em' }}>
        {viewTitle()}
      </h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        {/* View Toggle */}
        <div style={{ display: 'flex', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
          {([
            { view: 'today' as AppView, icon: '☰', tip: t('view.list') },
            { view: 'calendar' as AppView, icon: '📅', tip: t('view.calendar') },
          ]).map((v) => (
            <button
              key={v.view}
              onClick={() => setCurrentView(v.view)}
              title={v.tip}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: '30px', height: '28px', fontSize: '13px',
                border: 'none', cursor: 'pointer',
                transition: 'background 150ms ease, color 150ms ease, transform 120ms ease',
                background: currentView === v.view ? 'var(--color-accent-subtle)' : 'transparent',
                color: currentView === v.view ? 'var(--color-accent)' : 'var(--color-text-tertiary)',
                transform: currentView === v.view ? 'scale(1.05)' : 'scale(1)',
              }}
            >
              {v.icon}
            </button>
          ))}
        </div>

        <select
          value={filters.sortBy}
          onChange={(e) => setFilters({ sortBy: e.target.value as SortBy })}
          style={{
            height: '30px',
            padding: '0 var(--space-2)',
            paddingRight: 'var(--space-6)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-elevated)',
            fontSize: '12px',
            color: 'var(--color-text-secondary)',
            cursor: 'pointer',
            outline: 'none',
            appearance: 'none',
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%239ca3af' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 8px center',
          }}
        >
          <option value="created">{t('sort.created')}</option>
          <option value="dueDate">{t('sort.dueDate')}</option>
          <option value="priority">{t('sort.priority')}</option>
          <option value="title">{t('sort.title')}</option>
        </select>

        <button
          onClick={() => setFilters({ sortOrder: filters.sortOrder === 'asc' ? 'desc' : 'asc' })}
          title={filters.sortOrder === 'asc' ? t('sort.ascending') : t('sort.descending')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '30px',
            height: '30px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-elevated)',
            color: 'var(--color-text-secondary)',
            cursor: 'pointer',
            transition: 'all var(--transition-fast)',
            fontSize: '12px',
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-bg-hover)'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'var(--color-bg-elevated)'}
        >
          {filters.sortOrder === 'asc' ? '↑' : '↓'}
        </button>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: '0 var(--space-3)',
          height: '30px',
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${searchFocused ? 'var(--color-accent)' : 'var(--color-border)'}`,
          background: 'var(--color-bg-elevated)',
          transition: 'all var(--transition-base)',
          width: searchFocused ? '220px' : '160px',
        } as React.CSSProperties}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            ref={searchRef}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder={t('task.searchPlaceholder')}
            style={{
              flex: 1,
              border: 'none',
              background: 'none',
              outline: 'none',
              fontSize: '12px',
              color: 'var(--color-text-primary)',
              minWidth: 0,
            }}
          />
          {!searchFocused && !searchQuery && (
            <kbd style={{ fontSize: '10px', padding: '1px 4px', borderRadius: 'var(--radius-xs)', background: 'var(--color-bg-tertiary)', border: '1px solid var(--color-border)', color: 'var(--color-text-tertiary)', fontFamily: 'var(--font-sans)' }}>Ctrl+K</kbd>
          )}
        </div>
      </div>
    </div>
  )
}
