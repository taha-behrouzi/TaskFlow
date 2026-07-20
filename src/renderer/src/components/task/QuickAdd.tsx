import React, { useEffect, useState, useRef, useCallback } from 'react'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import type { Priority, Recurrence } from '../../types'
import { PriorityValues } from '../../types'
import { today, normalize } from '../../lib/dateEngine'
import { parseNlpInput } from '../../lib/nlpParser'

export function QuickAdd() {
  const { isQuickAddOpen, setQuickAddOpen, quickAddDate, setQuickAddDate, loadAll } = useStore()
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>(PriorityValues.None)
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [recurrence, setRecurrence] = useState<Recurrence | ''>('')
  const [categoryId, setCategoryId] = useState('')
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { tags, categories } = useStore()

  // NLP detection state — tracks which fields were auto-detected from text
  const [detected, setDetected] = useState({ priority: false, dueDate: false, dueTime: false })

  // ── NLP Live Parser ────────────────────────────────────────────────────────
  // Runs on every title change. Extracts metadata and strips keywords,
  // but only auto-fills fields the user hasn't manually set.
  const runNlp = useCallback((raw: string) => {
    const result = parseNlpInput(raw)

    setDetected(result.detected)

    // Auto-fill detected fields (only if user hasn't manually selected)
    if (result.detected.priority && priority === PriorityValues.None) {
      setPriority(result.priority)
    }
    if (result.detected.dueDate && !dueDate) {
      setDueDate(result.dueDate!)
    }
    if (result.detected.dueTime && !dueTime) {
      setDueTime(result.dueTime!)
    }
  }, [priority, dueDate, dueTime])

  // Debounce NLP parsing — fire 300ms after last keystroke
  const nlpTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setTitle(raw)
    if (nlpTimerRef.current) clearTimeout(nlpTimerRef.current)
    nlpTimerRef.current = setTimeout(() => runNlp(raw), 300)
  }, [runNlp])

  // ── Reset on open/close ────────────────────────────────────────────────────
  useEffect(() => {
    if (isQuickAddOpen) {
      if (quickAddDate) {
        setDueDate(quickAddDate)
      }
      setTimeout(() => inputRef.current?.focus(), 100)
    } else {
      setTitle(''); setDescription(''); setPriority(PriorityValues.None)
      setDueDate(''); setDueTime(''); setRecurrence(''); setCategoryId('')
      setSelectedTagIds([]); setSubmitting(false)
      setDetected({ priority: false, dueDate: false, dueTime: false })
      setQuickAddDate(null)
    }
  }, [isQuickAddOpen])

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); setQuickAddOpen(!isQuickAddOpen) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [isQuickAddOpen, setQuickAddOpen])

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!title.trim() || submitting) return
    setSubmitting(true)
    try {
      const result = parseNlpInput(title)
      await window.api.tasks.create({
        title: result.cleanTitle,
        description,
        priority: priority !== PriorityValues.None ? priority : result.priority,
        dueDate: normalize(dueDate || result.dueDate),
        dueTime: dueTime || result.dueTime || null,
        recurrence: recurrence || null,
        categoryId: categoryId || null,
        tagIds: selectedTagIds,
      })
      setQuickAddOpen(false)
      await loadAll()
    } catch { setSubmitting(false) }
  }

  if (!isQuickAddOpen) return null

  // ── Priority badge config ──────────────────────────────────────────────────
  const priorityOptions: { value: Priority; label: string; emoji: string; color: string }[] = [
    { value: PriorityValues.None, label: t('priority.none'), emoji: '⚪', color: 'var(--color-text-tertiary)' },
    { value: PriorityValues.Low, label: t('priority.low'), emoji: '🟢', color: 'var(--color-priority-low)' },
    { value: PriorityValues.Medium, label: t('priority.medium'), emoji: '🟡', color: 'var(--color-priority-medium)' },
    { value: PriorityValues.High, label: t('priority.high'), emoji: '🟠', color: 'var(--color-priority-high)' },
    { value: PriorityValues.Urgent, label: t('priority.urgent'), emoji: '🔴', color: 'var(--color-priority-urgent)' },
  ]
  const lbl: React.CSSProperties = { display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--color-text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '6px' }

  /** Glow ring style for auto-detected fields */
  const detectedRing: React.CSSProperties = {
    boxShadow: '0 0 0 2px var(--color-accent-subtle), 0 0 8px var(--color-accent)',
  }

  return (
    <div className="glass-strong" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'var(--color-bg-overlay)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '10vh', animation: 'fadeIn 120ms ease both' }} onClick={() => setQuickAddOpen(false)}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '540px', maxWidth: '92vw', maxHeight: '75vh', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-2xl)', overflow: 'hidden', animation: 'modalFadeIn 250ms cubic-bezier(0.4, 0, 0.2, 1) both', display: 'flex', flexDirection: 'column', border: '1px solid rgba(var(--glass-border-rgb), 0.1)' }}>

        {/* ── Title Input ────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--color-border-subtle)', flexShrink: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <input ref={inputRef} value={title} onChange={handleTitleChange}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit() } if (e.key === 'Escape') setQuickAddOpen(false) }}
            placeholder={t('task.titlePlaceholder')}
            style={{ flex: 1, border: 'none', background: 'none', outline: 'none', fontSize: '15px', color: 'var(--color-text-primary)', fontWeight: 500 }} />
        </div>

        {/* ── Detection Badges ─────────────────────────────────────────────── */}
        {(detected.priority || detected.dueDate || detected.dueTime) && (
          <div style={{ display: 'flex', gap: '6px', padding: '8px var(--space-5)', flexWrap: 'wrap', flexShrink: 0 }}>
            {detected.priority && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontSize: '11px', fontWeight: 600, background: 'var(--color-accent-subtle)', color: 'var(--color-accent)', border: '1px solid var(--color-accent)', transition: 'all var(--transition-fast)' }}>
                <span>🏷</span>
                <span>{t('task.priority')}: {priorityOptions.find(p => p.value === priority)?.label}</span>
              </span>
            )}
            {detected.dueDate && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontSize: '11px', fontWeight: 600, background: 'var(--color-accent-subtle)', color: 'var(--color-accent)', border: '1px solid var(--color-accent)', transition: 'all var(--transition-fast)' }}>
                <span>📅</span>
                <span>{t('task.dueDate')}: {dueDate}</span>
              </span>
            )}
            {detected.dueTime && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontSize: '11px', fontWeight: 600, background: 'var(--color-accent-subtle)', color: 'var(--color-accent)', border: '1px solid var(--color-accent)', transition: 'all var(--transition-fast)' }}>
                <span>⏰</span>
                <span>{t('task.dueTime')}: {dueTime}</span>
              </span>
            )}
          </div>
        )}

        {/* ── Form Fields ────────────────────────────────────────────────────── */}
        <div style={{ flex: 1, overflow: 'auto', padding: 'var(--space-4) var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <label style={lbl}>{t('task.description')}</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('task.descriptionPlaceholder')}
              style={{ width: '100%', minHeight: '56px', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', background: 'var(--color-bg-primary)', fontSize: '13px', color: 'var(--color-text-primary)', outline: 'none', resize: 'vertical', fontFamily: 'var(--font-sans)', lineHeight: '1.5' }} />
          </div>

          {/* ── Priority Row ────────────────────────────────────────────────── */}
          <div>
            <label style={lbl}>{t('task.priority')}</label>
            <div style={{ display: 'flex', gap: 'var(--space-1_5)' }}>
              {priorityOptions.map((p) => (
                <button key={p.value} onClick={() => { setPriority(p.value); setDetected(d => ({ ...d, priority: false })) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '5px', padding: '5px 10px',
                    borderRadius: 'var(--radius-md)',
                    border: priority === p.value ? `1.5px solid ${p.color}` : '1.5px solid var(--color-border)',
                    background: priority === p.value ? `${p.color}12` : 'transparent',
                    color: priority === p.value ? p.color : 'var(--color-text-secondary)',
                    fontSize: '12px', fontWeight: priority === p.value ? 600 : 400,
                    cursor: 'pointer', transition: 'all var(--transition-fast)', whiteSpace: 'nowrap',
                    ...(detected.priority && priority === p.value ? detectedRing : {}),
                  }}>
                  <span>{p.emoji}</span><span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Date / Time / Recurrence Row ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 'var(--space-3)', alignItems: 'end' }}>
            <div>
              <label style={lbl}>{t('task.dueDate')}</label>
              <input type="date" value={dueDate} min={today()} onChange={(e) => { setDueDate(e.target.value); setDetected(d => ({ ...d, dueDate: false })) }}
                style={{
                  width: '100%', height: '32px', padding: '0 var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  border: detected.dueDate ? '1.5px solid var(--color-accent)' : '1px solid var(--color-border)',
                  background: 'var(--color-bg-primary)', fontSize: '13px',
                  color: 'var(--color-text-primary)', outline: 'none', cursor: 'pointer',
                  transition: 'border-color var(--transition-fast)',
                  ...(detected.dueDate ? detectedRing : {}),
                }} />
            </div>
            <div>
              <label style={lbl}>{t('task.dueTime')}</label>
              <input type="time" value={dueTime} onChange={(e) => { setDueTime(e.target.value); setDetected(d => ({ ...d, dueTime: false })) }}
                style={{
                  width: '110px', height: '32px', padding: '0 var(--space-2)',
                  borderRadius: 'var(--radius-md)',
                  border: detected.dueTime ? '1.5px solid var(--color-accent)' : '1px solid var(--color-border)',
                  background: 'var(--color-bg-primary)', fontSize: '13px',
                  color: dueTime ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
                  outline: 'none', cursor: 'pointer',
                  transition: 'border-color var(--transition-fast)',
                  ...(detected.dueTime ? detectedRing : {}),
                }} />
            </div>
            <div>
              <label style={lbl}>{t('task.recurrence')}</label>
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence | '')}
                style={{ width: '100%', height: '32px', padding: '0 var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', background: 'var(--color-bg-primary)', fontSize: '13px', color: recurrence ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)', outline: 'none', cursor: 'pointer' }}>
                <option value="">{t('task.noRecurrence')}</option>
                <option value="daily">{t('recurrence.daily')}</option>
                <option value="weekly">{t('recurrence.weekly')}</option>
                <option value="biweekly">{t('recurrence.biweekly')}</option>
                <option value="monthly">{t('recurrence.monthly')}</option>
                <option value="yearly">{t('recurrence.yearly')}</option>
              </select>
            </div>
          </div>

          {/* ── Category ─────────────────────────────────────────────────────── */}
          <div>
            <label style={lbl}>{t('task.category')}</label>
            <div style={{ display: 'flex', gap: 'var(--space-1_5)', flexWrap: 'wrap' }}>
              <button onClick={() => setCategoryId('')} style={{ padding: '3px 10px', borderRadius: 'var(--radius-full)', fontSize: '12px', fontWeight: 500, background: !categoryId ? 'var(--color-accent-subtle)' : 'var(--color-bg-tertiary)', color: !categoryId ? 'var(--color-accent)' : 'var(--color-text-secondary)', border: 'none', cursor: 'pointer', transition: 'all var(--transition-fast)' }}>{t('task.noCategory')}</button>
              {categories.map((cat) => (
                <button key={cat.id} onClick={() => setCategoryId(cat.id)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 10px', borderRadius: 'var(--radius-full)', fontSize: '12px', fontWeight: 500, background: categoryId === cat.id ? `${cat.color}18` : 'var(--color-bg-tertiary)', color: categoryId === cat.id ? cat.color : 'var(--color-text-secondary)', border: 'none', cursor: 'pointer', transition: 'all var(--transition-fast)' }}>
                  <span style={{ width: '5px', height: '5px', borderRadius: 'var(--radius-full)', background: cat.color }} />{cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* ── Tags ─────────────────────────────────────────────────────────── */}
          <div>
            <label style={lbl}>{t('task.tags')}</label>
            <div style={{ display: 'flex', gap: 'var(--space-1_5)', flexWrap: 'wrap' }}>
              {tags.map((tag) => {
                const sel = selectedTagIds.includes(tag.id)
                return (
                  <button key={tag.id} onClick={() => setSelectedTagIds(sel ? selectedTagIds.filter((id) => id !== tag.id) : [...selectedTagIds, tag.id])}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 10px', borderRadius: 'var(--radius-full)', fontSize: '12px', fontWeight: 500, background: sel ? `${tag.color}18` : 'var(--color-bg-tertiary)', color: sel ? tag.color : 'var(--color-text-secondary)', border: 'none', cursor: 'pointer', transition: 'all var(--transition-fast)' }}>
                    <span style={{ width: '5px', height: '5px', borderRadius: 'var(--radius-full)', background: tag.color }} />{tag.name}
                  </button>
                )
              })}
              {tags.length === 0 && <span style={{ fontSize: '12px', color: 'var(--color-text-tertiary)' }}>{t('tag.noTags')}</span>}
            </div>
          </div>
        </div>

        {/* ── Footer ──────────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3) var(--space-5)', borderTop: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-secondary)', flexShrink: 0 }}>
          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
            <kbd style={{ fontSize: '10px', padding: '1px 5px', borderRadius: 'var(--radius-xs)', background: 'var(--color-bg-tertiary)', border: '1px solid var(--color-border)', color: 'var(--color-text-tertiary)', fontFamily: 'var(--font-sans)' }}>Enter</kbd>
            <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>{t('task.save')}</span>
            <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', margin: '0 var(--space-1)' }}>·</span>
            <kbd style={{ fontSize: '10px', padding: '1px 5px', borderRadius: 'var(--radius-xs)', background: 'var(--color-bg-tertiary)', border: '1px solid var(--color-border)', color: 'var(--color-text-tertiary)', fontFamily: 'var(--font-sans)' }}>Esc</kbd>
            <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>{t('task.cancel')}</span>
          </div>
          <button onClick={handleSubmit} disabled={!title.trim() || submitting}
            style={{ padding: '6px 16px', borderRadius: 'var(--radius-md)', background: title.trim() && !submitting ? 'var(--color-accent)' : 'var(--color-bg-tertiary)', color: title.trim() && !submitting ? '#fff' : 'var(--color-text-tertiary)', fontSize: '13px', fontWeight: 500, border: 'none', cursor: title.trim() && !submitting ? 'pointer' : 'not-allowed', transition: 'all var(--transition-fast)' }}>
            {t('task.save')}
          </button>
        </div>
      </div>
    </div>
  )
}
