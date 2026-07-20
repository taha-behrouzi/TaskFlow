import React, { useState, useEffect, useCallback } from 'react'

/**
 * ThemeTransition — Renders a circular clip-path reveal overlay
 * when the theme changes. Originates from the toggle button coordinates.
 *
 * Usage: Mount once in App. Call `triggerThemeTransition(x, y, newBgColor)`
 * from the theme toggle handler.
 */

let _trigger: ((x: number, y: number, bgColor: string) => void) | null = null

/** Call this from anywhere to trigger the theme transition wave. */
export function triggerThemeTransition(x: number, y: number, bgColor: string): void {
  _trigger?.(x, y, bgColor)
}

export function ThemeTransition() {
  const [overlay, setOverlay] = useState<{ x: number; y: number; bg: string } | null>(null)

  const trigger = useCallback((x: number, y: number, bg: string) => {
    setOverlay({ x, y, bg })
  }, [])

  useEffect(() => {
    _trigger = trigger
    return () => { _trigger = null }
  }, [trigger])

  useEffect(() => {
    if (!overlay) return
    const timer = setTimeout(() => setOverlay(null), 450)
    return () => clearTimeout(timer)
  }, [overlay])

  if (!overlay) return null

  return (
    <div
      className="theme-transition-overlay"
      style={{
        background: overlay.bg,
        '--theme-x': `${overlay.x}px`,
        '--theme-y': `${overlay.y}px`,
      } as React.CSSProperties}
    />
  )
}
