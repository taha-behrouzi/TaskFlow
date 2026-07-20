import { create } from 'zustand'
import type { AppSettings, Theme, AccentColor, Language } from '../types'

const STORAGE_KEY = 'taskflow-settings'

const defaults: AppSettings = {
  theme: 'light',
  accentColor: 'indigo',
  language: 'en',
  transparency: true,
  animations: true,
  showCompletedInAll: true,
  dateFormat: 'relative',
}

function loadSettings(): AppSettings {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      delete parsed.fontSize
      delete parsed.density
      return { ...defaults, ...parsed }
    }
  } catch {}
  return defaults
}

function saveSettings(s: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
}

interface SettingsState extends AppSettings {
  setTheme: (theme: Theme) => void
  setAccentColor: (c: AccentColor) => void
  setLanguage: (l: Language) => void
  setTransparency: (t: boolean) => void
  setAnimations: (a: boolean) => void
  setShowCompletedInAll: (v: boolean) => void
  setDateFormat: (f: 'relative' | 'absolute') => void
  applySettings: () => void
}

export const useSettings = create<SettingsState>((set, get) => ({
  ...loadSettings(),

  setTheme: (theme) => { set({ theme }); saveSettings({ ...get(), theme }) },
  setAccentColor: (accentColor) => { set({ accentColor }); saveSettings({ ...get(), accentColor }) },
  setLanguage: (language) => { set({ language }); saveSettings({ ...get(), language }) },
  setTransparency: (transparency) => { set({ transparency }); saveSettings({ ...get(), transparency }) },
  setAnimations: (animations) => { set({ animations }); saveSettings({ ...get(), animations }) },
  setShowCompletedInAll: (showCompletedInAll) => { set({ showCompletedInAll }); saveSettings({ ...get(), showCompletedInAll }) },
  setDateFormat: (dateFormat) => { set({ dateFormat }); saveSettings({ ...get(), dateFormat }) },

  applySettings: () => {
    const s = get()
    const isRTL = s.language === 'fa' || s.language === 'ar' || s.language === 'he'
    const isDark = s.theme === 'dark' || (s.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.setAttribute('lang', s.language)
    document.documentElement.setAttribute('dir', isRTL ? 'rtl' : 'ltr')
    document.documentElement.setAttribute('data-dir', isRTL ? 'rtl' : 'ltr')
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
    document.documentElement.setAttribute('data-accent', s.accentColor)
    document.documentElement.setAttribute('data-transparency', String(s.transparency))
    document.documentElement.setAttribute('data-animations', String(s.animations))
  },
}))
