import React, { useEffect, useState } from 'react'
import { useStore } from './stores/useStore'
import { useSettings } from './stores/useSettingsStore'
import { TitleBar } from './components/layout/TitleBar'
import { Sidebar } from './components/layout/Sidebar'
import { Header } from './components/layout/Header'
import { ListView } from './components/task/ListView'
import { CalendarView } from './components/task/CalendarView'
import { KanbanView } from './components/task/KanbanView'
import { QuickAdd } from './components/task/QuickAdd'
import { Settings } from './components/layout/Settings'
import { ThemeTransition } from './components/ui/ThemeTransition'

function CurrentView() {
  const { currentView } = useStore()

  const viewKey = currentView === 'calendar' ? 'calendar'
    : currentView === 'archived' ? 'archived'
    : currentView

  return (
    <div key={viewKey} className="view-container" style={{ flex: 1, overflow: 'auto' }}>
      {currentView === 'calendar' ? <CalendarView /> : <ListView />}
    </div>
  )
}

export default function App() {
  const { isLoading, loadAll } = useStore()
  const settings = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    settings.applySettings()
    loadAll()
    const handler = (newTheme: string) => {
      if (useSettings.getState().theme === 'system') {
        document.documentElement.setAttribute('data-theme', newTheme === 'dark' ? 'dark' : 'light')
      }
    }
    window.api.theme.onChange(handler)
  }, [])

  useEffect(() => { settings.applySettings() }, [settings.theme, settings.accentColor, settings.language, settings.transparency, settings.animations])

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); setSettingsOpen(true) } }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  if (isLoading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg-primary)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: 'var(--radius-xl)', background: 'var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'scaleIn 600ms ease both', boxShadow: '0 4px 16px rgba(79, 70, 229, 0.3)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          </div>
          <div style={{ fontSize: '13px', color: 'var(--color-text-tertiary)', fontWeight: 500 }}>Loading TaskFlow...</div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--color-bg-primary)' }}>
      <TitleBar />
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <Sidebar onSettingsClick={() => setSettingsOpen(true)} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Header />
          <CurrentView />
        </div>
      </div>
      <QuickAdd />
      <Settings isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ThemeTransition />
    </div>
  )
}
