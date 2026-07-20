import React, { useState } from 'react'
import { useStore } from '../../stores/useStore'
import { useSettings } from '../../stores/useSettingsStore'
import { useTranslation, languages } from '../../i18n'
import { Modal } from '../ui/Modal'
import { ColorPicker } from '../ui/Select'
import { triggerThemeTransition } from '../ui/ThemeTransition'
import type { Theme, AccentColor } from '../../types'

interface SettingsProps { isOpen: boolean; onClose: () => void }

export function Settings({ isOpen, onClose }: SettingsProps) {
  const settings = useSettings()
  const { t } = useTranslation()
  const [tagModalOpen, setTagModalOpen] = useState(false)
  const [catModalOpen, setCatModalOpen] = useState(false)
  const [tagName, setTagName] = useState('')
  const [tagColor, setTagColor] = useState('#4f46e5')
  const [catName, setCatName] = useState('')
  const [catColor, setCatColor] = useState('#4f46e5')
  const [catIcon, setCatIcon] = useState('📁')
  const { tags, categories, addTag, addCategory, removeTag, removeCategory } = useStore()
  const { exportBackup, importBackup, isBackupLoading } = useStore()
  const [backupStatus, setBackupStatus] = useState<string | null>(null)

  const handleCreateTag = async () => { if (!tagName.trim()) return; try { const r = await window.api.tags.create({ name: tagName, color: tagColor }); addTag(r); setTagName(''); setTagColor('#4f46e5'); setTagModalOpen(false) } catch {} }
  const handleDeleteTag = async (id: string) => { try { await window.api.tags.delete(id); removeTag(id) } catch {} }
  const handleCreateCategory = async () => { if (!catName.trim()) return; try { const r = await window.api.categories.create({ name: catName, icon: catIcon, color: catColor }); addCategory(r); setCatName(''); setCatColor('#4f46e5'); setCatIcon('📁'); setCatModalOpen(false) } catch {} }
  const handleDeleteCategory = async (id: string) => { try { await window.api.categories.delete(id); removeCategory(id) } catch {} }

  const accentColors: { id: AccentColor; color: string; label: string }[] = [
    { id: 'indigo', color: '#4f46e5', label: 'Indigo' },
    { id: 'violet', color: '#7c3aed', label: 'Violet' },
    { id: 'rose', color: '#e11d48', label: 'Rose' },
    { id: 'teal', color: '#0d9488', label: 'Teal' },
    { id: 'emerald', color: '#059669', label: 'Emerald' },
    { id: 'orange', color: '#ea580c', label: 'Orange' },
    { id: 'sky', color: '#0284c7', label: 'Sky' },
    { id: 'amber', color: '#d97706', label: 'Amber' },
  ]

  const sec: React.CSSProperties = { marginBottom: 'var(--space-5)' }
  const lbl: React.CSSProperties = { display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 'var(--space-2)' }
  const optGrid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }
  const optBtn = (a: boolean): React.CSSProperties => ({
    padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)',
    border: a ? '1.5px solid var(--color-accent)' : '1.5px solid var(--color-border)',
    background: a ? 'var(--color-accent-subtle)' : 'var(--color-bg-elevated)',
    color: a ? 'var(--color-accent)' : 'var(--color-text-secondary)',
    fontSize: '12px', fontWeight: 500, cursor: 'pointer', transition: 'all var(--transition-fast)', textAlign: 'center' as const,
  })

  const Toggle = ({ value, onChange, label }: { value: boolean; onChange: () => void; label: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
      <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</span>
      <button onClick={onChange} style={{ width: '36px', height: '20px', borderRadius: 'var(--radius-full)', background: value ? 'var(--color-accent)' : 'var(--color-border)', position: 'relative', transition: 'background var(--transition-fast)', cursor: 'pointer', border: 'none' }}>
        <span style={{ position: 'absolute', top: '2px', left: value ? '18px' : '2px', width: '16px', height: '16px', borderRadius: 'var(--radius-full)', background: '#fff', transition: 'left var(--transition-fast)', boxShadow: 'var(--shadow-xs)' }} />
      </button>
    </div>
  )

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('settings.title')} width={540}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
        <div style={sec}>
          <label style={lbl}>{t('settings.theme')}</label>
          <div style={optGrid}>
            {(['light', 'dark', 'system'] as Theme[]).map((th) => (
              <button key={th} onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const cx = rect.left + rect.width / 2
                const cy = rect.top + rect.height / 2
                const isDark = th === 'dark' || (th === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
                triggerThemeTransition(cx, cy, isDark ? '#0f0f14' : '#fafbfc')
                settings.setTheme(th)
              }} style={optBtn(settings.theme === th)}>
                {th === 'light' ? '☀️' : th === 'dark' ? '🌙' : '💻'} {t(`theme.${th}`)}
              </button>
            ))}
          </div>
        </div>

        <div style={sec}>
          <label style={lbl}>{t('settings.accentColor')}</label>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            {accentColors.map((c) => (
              <button key={c.id} onClick={() => settings.setAccentColor(c.id)} title={c.label}
                style={{ width: '28px', height: '28px', borderRadius: 'var(--radius-full)', background: c.color, border: settings.accentColor === c.id ? '2.5px solid var(--color-text-primary)' : '2.5px solid transparent', outline: settings.accentColor === c.id ? `2px solid ${c.color}` : 'none', outlineOffset: '2px', cursor: 'pointer', transition: 'all var(--transition-fast)', transform: settings.accentColor === c.id ? 'scale(1.15)' : 'scale(1)' }} />
            ))}
          </div>
        </div>

        <div style={sec}>
          <label style={lbl}>{t('settings.language')}</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 'var(--space-2)' }}>
            {languages.map((lang) => (
              <button key={lang.code} onClick={() => settings.setLanguage(lang.code)}
                style={{ ...optBtn(settings.language === lang.code), fontSize: '11px', padding: '6px 4px', lineHeight: 1.3 }}>
                <div style={{ fontSize: '13px', marginBottom: '1px' }}>{lang.dir === 'rtl' ? '🌐' : '🗣️'}</div>
                <div>{lang.nativeName}</div>
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', ...sec }}>
          <Toggle value={settings.transparency} onChange={() => settings.setTransparency(!settings.transparency)} label={t('settings.transparency')} />
          <Toggle value={settings.animations} onChange={() => settings.setAnimations(!settings.animations)} label={t('settings.animations')} />
        </div>

        <div style={sec}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
            <label style={{ ...lbl, marginBottom: 0 }}>{t('nav.tags')}</label>
            <button onClick={() => setTagModalOpen(true)} style={{ fontSize: '12px', color: 'var(--color-accent)', fontWeight: 500, cursor: 'pointer', background: 'none', border: 'none' }}>+ {t('tag.new')}</button>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            {tags.map((tag) => (
              <div key={tag.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', padding: '3px 10px', borderRadius: 'var(--radius-full)', background: `${tag.color}15`, color: tag.color, fontSize: '12px', fontWeight: 500 }}>
                {tag.name}
                <button onClick={() => handleDeleteTag(tag.id)} style={{ color: tag.color, fontSize: '10px', opacity: 0.6, cursor: 'pointer', background: 'none', border: 'none' }}>✕</button>
              </div>
            ))}
            {tags.length === 0 && <span style={{ fontSize: '12px', color: 'var(--color-text-tertiary)' }}>{t('tag.noTags')}</span>}
          </div>
        </div>

        <div style={sec}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
            <label style={{ ...lbl, marginBottom: 0 }}>{t('nav.categories')}</label>
            <button onClick={() => setCatModalOpen(true)} style={{ fontSize: '12px', color: 'var(--color-accent)', fontWeight: 500, cursor: 'pointer', background: 'none', border: 'none' }}>+ {t('category.new')}</button>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <div key={cat.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', padding: '3px 10px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 500 }}>
                <span style={{ width: '6px', height: '6px', borderRadius: 'var(--radius-full)', background: cat.color }} />
                {cat.name}
                <button onClick={() => handleDeleteCategory(cat.id)} style={{ color: 'var(--color-text-tertiary)', fontSize: '10px', cursor: 'pointer', background: 'none', border: 'none' }}>✕</button>
              </div>
            ))}
            {categories.length === 0 && <span style={{ fontSize: '12px', color: 'var(--color-text-tertiary)' }}>{t('category.noCategories')}</span>}
          </div>
        </div>

        <div style={sec}>
          <label style={lbl}>{t('settings.dataManagement')}</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <button
                onClick={async () => {
                  setBackupStatus(null)
                  const result = await exportBackup()
                  setBackupStatus(result.success ? t('settings.exportSuccess') : t('settings.exportError'))
                  setTimeout(() => setBackupStatus(null), 3000)
                }}
                disabled={isBackupLoading}
                style={{
                  flex: 1, height: '36px', borderRadius: 'var(--radius-md)', fontSize: '13px', fontWeight: 500,
                  border: '1.5px solid var(--color-accent)', background: 'var(--color-accent-subtle)',
                  color: 'var(--color-accent)', cursor: isBackupLoading ? 'not-allowed' : 'pointer',
                  opacity: isBackupLoading ? 0.6 : 1, transition: 'all var(--transition-fast)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                {t('settings.exportBackup')}
              </button>
              <button
                onClick={async () => {
                  if (!confirm(t('settings.importConfirm'))) return
                  setBackupStatus(null)
                  const result = await importBackup()
                  setBackupStatus(result.success ? t('settings.importSuccess') : (result.error || t('settings.importError')))
                  setTimeout(() => setBackupStatus(null), 3000)
                }}
                disabled={isBackupLoading}
                style={{
                  flex: 1, height: '36px', borderRadius: 'var(--radius-md)', fontSize: '13px', fontWeight: 500,
                  border: '1.5px solid var(--color-border)', background: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-secondary)', cursor: isBackupLoading ? 'not-allowed' : 'pointer',
                  opacity: isBackupLoading ? 0.6 : 1, transition: 'all var(--transition-fast)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                {t('settings.importBackup')}
              </button>
            </div>
            {backupStatus && (
              <div style={{ fontSize: '12px', color: backupStatus.includes('Error') || backupStatus.includes('error') || backupStatus.includes('خطا') || backupStatus.includes('failed') || backupStatus.includes('נכשל') || backupStatus.includes('فشل') ? 'var(--color-danger)' : 'var(--color-success, #059669)', textAlign: 'center', padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', background: 'var(--color-bg-scrim)' }}>
                {backupStatus}
              </div>
            )}
          </div>
        </div>

        <div style={{ ...sec, padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--color-bg-scrim)', textAlign: 'center' }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '2px' }}>TaskFlow</div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', marginBottom: 'var(--space-2)' }}>{t('settings.version', { version: '2.5.0' })}</div>
          <div style={{ fontSize: '12px', color: 'var(--color-accent)', fontWeight: 500, marginBottom: 'var(--space-1)' }}>{t('settings.creator')}</div>
          <a href="mailto:taha.behrouzi.dev@gmail.com" style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', textDecoration: 'underline', cursor: 'pointer' }}>taha.behrouzi.dev@gmail.com</a>
        </div>
      </div>

      <Modal isOpen={tagModalOpen} onClose={() => setTagModalOpen(false)} title={t('tag.new')} width={360} zIndex={1001}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <label style={lbl}>{t('tag.name')}</label>
            <input value={tagName} onChange={(e) => setTagName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleCreateTag()} autoFocus
              style={{ width: '100%', height: '36px', padding: '0 var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', background: 'var(--color-bg-primary)', fontSize: '13px', color: 'var(--color-text-primary)', outline: 'none' }} />
          </div>
          <div><label style={lbl}>{t('tag.color')}</label><ColorPicker value={tagColor} onChange={setTagColor} /></div>
          <button onClick={handleCreateTag} style={{ width: '100%', height: '36px', borderRadius: 'var(--radius-md)', background: 'var(--color-accent)', color: '#fff', fontSize: '13px', fontWeight: 500, border: 'none', cursor: 'pointer' }}>{t('tag.create')}</button>
        </div>
      </Modal>

      <Modal isOpen={catModalOpen} onClose={() => setCatModalOpen(false)} title={t('category.new')} width={360} zIndex={1001}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <label style={lbl}>{t('category.name')}</label>
            <input value={catName} onChange={(e) => setCatName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleCreateCategory()} autoFocus
              style={{ width: '100%', height: '36px', padding: '0 var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', background: 'var(--color-bg-primary)', fontSize: '13px', color: 'var(--color-text-primary)', outline: 'none' }} />
          </div>
          <div>
            <label style={lbl}>{t('category.icon')}</label>
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              {['📁', '💼', '🏠', '🎯', '💡', '📚', '🎮', '🏃', '💰', '❤️', '🔧', '🎨'].map((icon) => (
                <button key={icon} onClick={() => setCatIcon(icon)}
                  style={{ width: '30px', height: '30px', borderRadius: 'var(--radius-sm)', border: catIcon === icon ? '1.5px solid var(--color-accent)' : '1.5px solid var(--color-border)', background: catIcon === icon ? 'var(--color-accent-subtle)' : 'transparent', fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all var(--transition-fast)' }}>{icon}</button>
              ))}
            </div>
          </div>
          <div><label style={lbl}>{t('category.color')}</label><ColorPicker value={catColor} onChange={setCatColor} /></div>
          <button onClick={handleCreateCategory} style={{ width: '100%', height: '36px', borderRadius: 'var(--radius-md)', background: 'var(--color-accent)', color: '#fff', fontSize: '13px', fontWeight: 500, border: 'none', cursor: 'pointer' }}>{t('category.create')}</button>
        </div>
      </Modal>
    </Modal>
  )
}
