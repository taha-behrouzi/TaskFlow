import React, { useState, useRef, useCallback, useEffect } from 'react'
import type { Task } from '../../types'
import { useStore } from '../../stores/useStore'
import { useTranslation } from '../../i18n'
import { useSubtasks, getNextDueDate } from '../../stores/useTaskFilters'
import { Checkbox } from '../ui/Checkbox'
import { PriorityBadge, DueBadge, Badge } from '../ui/Badge'
import { spawnConfetti } from '../../lib/confetti'

interface TaskCardProps { task: Task; isArchivedView?: boolean; showSubtasks?: boolean }

/** Return an emoji icon hint based on file extension */
function getFileIcon(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || ''
  if (['pdf'].includes(ext)) return '📄'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return '🖼'
  if (['mp4', 'avi', 'mov', 'mkv', 'webm'].includes(ext)) return '🎬'
  if (['mp3', 'wav', 'ogg', 'flac', 'aac'].includes(ext)) return '🎵'
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '📦'
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return '📝'
  if (['xls', 'xlsx', 'ods', 'csv'].includes(ext)) return '📊'
  if (['ppt', 'pptx', 'odp'].includes(ext)) return '📽'
  if (['js', 'ts', 'tsx', 'jsx', 'py', 'java', 'cpp', 'h', 'css', 'html', 'json'].includes(ext)) return '💻'
  if (['txt', 'md', 'log'].includes(ext)) return '📃'
  return '📎'
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`
}

export function TaskCard({ task, isArchivedView, showSubtasks = true }: TaskCardProps) {
  const { updateTask, tags, categories, removeTask, archiveTask, unarchiveTask,
    taskAttachments, loadAttachments, addAttachment, removeAttachment } = useStore()
  const { t } = useTranslation()
  const [hovered, setHovered] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const subtasks = useSubtasks(task.id)
  const completedSubtasks = subtasks.filter((s) => s.completed).length
  const category = categories.find((c) => c.id === task.categoryId)
  const taskTags = tags.filter((tg) => task.tagIds.includes(tg.id))
  const attachments = taskAttachments[task.id] || []

  // Load attachments when expanded
  useEffect(() => {
    if (isExpanded) {
      loadAttachments(task.id)
    }
  }, [isExpanded, task.id, loadAttachments])

  const handleComplete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const newCompleted = !task.completed
    try {
      updateTask(task.id, { completed: newCompleted })

      // Trigger confetti on completion (not un-completion)
      if (newCompleted) {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
        spawnConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2)
      }

      await window.api.tasks.update(task.id, { completed: newCompleted })
      if (task.recurrence && newCompleted && task.dueDate) {
        const nextDate = getNextDueDate(task.recurrence, task.dueDate)
        await window.api.tasks.create({ title: task.title, description: task.description, priority: task.priority, dueDate: nextDate, recurrence: task.recurrence, categoryId: task.categoryId, tagIds: task.tagIds })
      }
      await useStore.getState().loadAll()
    } catch { await useStore.getState().loadAll() }
  }

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try { await window.api.tasks.delete(task.id); removeTask(task.id) }
    catch { await useStore.getState().loadAll() }
  }

  const handleArchive = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isArchivedView) {
      await unarchiveTask(task.id)
    } else {
      await archiveTask(task.id)
    }
  }

  const toggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsExpanded(!isExpanded)
  }

  // ── Attachment handlers ──────────────────────────────────────────────────

  const uploadFile = useCallback(async (sourcePath: string) => {
    setUploading(true)
    try {
      await addAttachment(task.id, sourcePath)
    } catch {}
    setUploading(false)
  }, [task.id, addAttachment])

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    for (const file of Array.from(files)) {
      // electron gives us the path via webkitRelativePath or the file object
      const anyFile = file as any
      const filePath = anyFile.path || anyFile.webkitRelativePath || file.name
      if (filePath) uploadFile(filePath)
    }
    e.target.value = ''
  }, [uploadFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    const files = e.dataTransfer.files
    for (const file of Array.from(files)) {
      const anyFile = file as any
      const filePath = anyFile.path || anyFile.webkitRelativePath || file.name
      if (filePath) uploadFile(filePath)
    }
  }, [uploadFile])

  const handleRemoveAttachment = useCallback(async (attachmentId: string) => {
    await removeAttachment(task.id, attachmentId)
  }, [task.id, removeAttachment])

  const handleOpenAttachment = useCallback((filePath: string) => {
    window.api.shell.openPath(filePath)
  }, [])

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        borderRadius: 'var(--radius-lg)',
        background: hovered ? 'var(--color-bg-hover)' : 'transparent',
        border: '1px solid transparent',
        transition: 'background var(--transition-fast), border-color var(--transition-fast)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)' }}>
        <div style={{ paddingTop: '1px' }}>
          <Checkbox checked={task.completed} onChange={() => {}} onClick={handleComplete} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: subtasks.length > 0 || taskTags.length > 0 || task.description ? '3px' : 0 }}>
            <span className={`task-title ${task.completed ? 'is-completed' : 'is-not-completed'}`}
              style={{ fontSize: '13px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {task.title}
            </span>
            <PriorityBadge priority={task.priority} />
            <DueBadge date={task.dueDate} dueTime={task.dueTime} completed={task.completed} />
          </div>

          {task.description && (
            <p className={`task-title ${task.completed ? 'is-completed' : 'is-not-completed'}`}
              style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: taskTags.length > 0 ? '3px' : 0 }}>
              {task.description}
            </p>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            {category && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', color: 'var(--color-text-tertiary)' }}>
                <span style={{ width: '5px', height: '5px', borderRadius: 'var(--radius-full)', background: category.color }} />
                {category.name}
              </span>
            )}
            {taskTags.map((tag) => (
              <Badge key={tag.id} color={tag.color} size="sm">{tag.name}</Badge>
            ))}
            {showSubtasks && subtasks.length > 0 && (
              <button
                onClick={toggleExpand}
                aria-label={isExpanded ? t('task.collapseSubtasks') : t('task.expandSubtasks')}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-tertiary)' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '11px',
                  color: 'var(--color-text-tertiary)',
                  fontVariantNumeric: 'tabular-nums',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '1px 4px',
                  borderRadius: 'var(--radius-sm)',
                  transition: 'background var(--transition-fast)',
                }}
              >
                <svg
                  className={`chevron-icon ${isExpanded ? 'is-expanded' : ''}`}
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ flexShrink: 0 }}
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
                {completedSubtasks}/{subtasks.length}
              </button>
            )}
            {task.recurrence && <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>🔄</span>}
          </div>
        </div>

        {hovered && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginTop: '1px', flexShrink: 0 }}>
            <button onClick={handleArchive} aria-label={isArchivedView ? t('task.unarchive') : t('task.archive')}
              title={isArchivedView ? t('task.unarchive') : t('task.archive')}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-tertiary)'; e.currentTarget.style.color = 'var(--color-text-primary)' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-tertiary)' }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', borderRadius: 'var(--radius-sm)', color: 'var(--color-text-tertiary)', transition: 'background var(--transition-fast), color var(--transition-fast)' }}>
              {isArchivedView ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 3 21 3 21 9"/><path d="M21 3v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m9 14 3-3 3 3"/><line x1="12" y1="11" x2="12" y2="17"/></svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg>
              )}
            </button>
            <button onClick={handleDelete} aria-label={t('task.delete')}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-danger-subtle)'; e.currentTarget.style.color = 'var(--color-danger)' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-tertiary)' }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', borderRadius: 'var(--radius-sm)', color: 'var(--color-text-tertiary)', transition: 'background var(--transition-fast), color var(--transition-fast)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </button>
          </div>
        )}
      </div>

      {/* ── Collapsible Subtasks & Attachments ──────────────────────────────── */}
      {showSubtasks && (subtasks.length > 0 || isExpanded) && (
        <div className={`subtask-container ${isExpanded ? 'is-expanded' : ''}`}
          style={{ padding: isExpanded ? '0 var(--space-4) var(--space-3) calc(var(--space-4) + 22px)' : '0' }}>
          <div style={{
            borderLeft: '2px solid var(--color-border)',
            paddingLeft: 'var(--space-3)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1px',
          }}>
            {subtasks.map((sub) => (
              <SubtaskRow key={sub.id} subtask={sub} />
            ))}
          </div>

          {/* ── Attachments Section ───────────────────────────────────────────── */}
          {isExpanded && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '6px' }}>
                {t('attachment.title')}
              </div>

              {/* Drop Zone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  border: `1.5px dashed ${isDragOver ? 'var(--color-accent)' : 'var(--color-border)'}`,
                  background: isDragOver ? 'var(--color-accent-subtle)' : 'var(--color-bg-primary)',
                  cursor: 'pointer',
                  transition: 'border-color var(--transition-fast), background var(--transition-fast)',
                  marginBottom: attachments.length > 0 ? '8px' : 0,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isDragOver ? 'var(--color-accent)' : 'var(--color-text-tertiary)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <span style={{ fontSize: '11px', color: isDragOver ? 'var(--color-accent)' : 'var(--color-text-tertiary)', fontWeight: 500 }}>
                  {t('attachment.dropzone')}
                </span>
                <span style={{ fontSize: '10px', color: 'var(--color-text-placeholder)' }}>
                  {t('attachment.dropzoneHint')}
                </span>
              </div>

              <input ref={fileInputRef} type="file" multiple onChange={handleFileInput}
                style={{ display: 'none' }} />

              {/* Attachment List */}
              {attachments.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '6px' }}>
                  {attachments.map((att) => (
                    <div key={att.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--space-2)',
                        padding: '4px 6px',
                        borderRadius: 'var(--radius-sm)',
                        transition: 'background var(--transition-fast)',
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-hover)' }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                    >
                      <span style={{ fontSize: '14px', flexShrink: 0 }}>{getFileIcon(att.fileName)}</span>
                      <span style={{ fontSize: '12px', color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, fontWeight: 500 }}>
                        {att.fileName}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                        {formatFileSize(att.fileSize)}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleOpenAttachment(att.filePath) }}
                        title={t('attachment.open')}
                        onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-accent)' }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-tertiary)' }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: 'var(--radius-xs)', color: 'var(--color-text-tertiary)', transition: 'color var(--transition-fast)', flexShrink: 0 }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleRemoveAttachment(att.id) }}
                        title={t('attachment.remove')}
                        onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-danger)' }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-tertiary)' }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: 'var(--radius-xs)', color: 'var(--color-text-tertiary)', transition: 'color var(--transition-fast)', flexShrink: 0 }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {uploading && (
                <div style={{ fontSize: '11px', color: 'var(--color-accent)', marginTop: '4px', fontWeight: 500 }}>
                  Uploading...
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SubtaskRow({ subtask }: { subtask: Task }) {
  const { updateTask } = useStore()

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const newCompleted = !subtask.completed
    updateTask(subtask.id, { completed: newCompleted })
    await window.api.tasks.update(subtask.id, { completed: newCompleted })
    await useStore.getState().loadAll()
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        padding: '4px 0',
        borderRadius: 'var(--radius-sm)',
        transition: 'background var(--transition-fast)',
      }}
    >
      <div style={{ width: '16px', display: 'flex', justifyContent: 'center' }}>
        <Checkbox checked={subtask.completed} onChange={() => {}} onClick={handleToggle} />
      </div>
      <span className={`task-title ${subtask.completed ? 'is-completed' : 'is-not-completed'}`}
        style={{
          fontSize: '12px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          flex: 1,
        }}>
        {subtask.title}
      </span>
    </div>
  )
}
