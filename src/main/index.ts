import { app, BrowserWindow, ipcMain, nativeTheme, shell, dialog, Notification } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync, statSync } from 'fs'
import Database from 'better-sqlite3'
import { v4 as uuid } from 'uuid'
import { normalize, normalizeTime } from './dateEngine'
import {
  getOrCreateMasterKey,
  decryptDatabaseFile,
  encryptDatabaseFile,
  encryptAttachment,
  decryptAttachment,
} from './crypto'

let mainWindow: BrowserWindow | null = null
let db: Database.Database | null = null
let masterKey: string = ''
const notifiedTaskIds = new Set<string>()
let notificationInterval: ReturnType<typeof setInterval> | null = null

const isDev = !app.isPackaged

function getDbPath(): string {
  const userDataPath = app.getPath('userData')
  return join(userDataPath, 'taskflow.db')
}

function initDatabase(): Database.Database {
  const dbPath = getDbPath()

  // Decrypt database file before opening (at-rest encryption)
  // If decryption fails, remove corrupted file and start fresh
  try {
    decryptDatabaseFile(dbPath, masterKey)
  } catch (err) {
    console.error('DB decryption failed, resetting database:', err)
    try { unlinkSync(dbPath) } catch {}
  }

  // Also remove WAL/SHM temp files that may conflict after decrypt
  try { unlinkSync(dbPath + '-wal') } catch {}
  try { unlinkSync(dbPath + '-shm') } catch {}

  const database = new Database(dbPath)
  database.pragma('journal_mode = WAL')
  database.pragma('foreign_keys = ON')

  database.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      completed INTEGER DEFAULT 0,
      priority INTEGER DEFAULT 0,
      due_date TEXT,
      recurrence TEXT,
      category_id TEXT,
      parent_id TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#6366f1',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS task_tags (
      task_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      PRIMARY KEY (task_id, tag_id),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT DEFAULT 'folder',
      color TEXT NOT NULL DEFAULT '#6366f1',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed);
    CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_category ON tasks(category_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_id);
  `)

  // Migration: add is_archived column if not present
  const cols = database.prepare("PRAGMA table_info(tasks)").all() as any[]
  if (!cols.some((c: any) => c.name === 'is_archived')) {
    database.exec("ALTER TABLE tasks ADD COLUMN is_archived INTEGER DEFAULT 0")
  }

  // Migration: add due_time column if not present
  if (!cols.some((c: any) => c.name === 'due_time')) {
    database.exec("ALTER TABLE tasks ADD COLUMN due_time TEXT")
  }

  // Migration: add in_progress column if not present
  if (!cols.some((c: any) => c.name === 'in_progress')) {
    database.exec("ALTER TABLE tasks ADD COLUMN in_progress INTEGER DEFAULT 0")
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_tasks_is_archived ON tasks(is_archived);
    CREATE INDEX IF NOT EXISTS idx_tasks_active ON tasks(completed, is_archived);
  `)

  // Migration: attachments table
  database.exec(`
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER DEFAULT 0,
      file_iv TEXT DEFAULT '',
      file_tag TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_attachments_task ON attachments(task_id);
  `)

  // Migration: add file_iv column if not present
  if (!cols.some((c: any) => c.name === 'file_iv')) {
    database.exec("ALTER TABLE attachments ADD COLUMN file_iv TEXT DEFAULT ''")
  }

  // Migration: add file_tag column if not present
  if (!cols.some((c: any) => c.name === 'file_tag')) {
    database.exec("ALTER TABLE attachments ADD COLUMN file_tag TEXT DEFAULT ''")
  }

  // Note: we check attachment cols separately since 'cols' is from tasks table
  const attCols = database.prepare("PRAGMA table_info(attachments)").all() as any[]
  if (!attCols.some((c: any) => c.name === 'file_iv')) {
    database.exec("ALTER TABLE attachments ADD COLUMN file_iv TEXT DEFAULT ''")
  }
  if (!attCols.some((c: any) => c.name === 'file_tag')) {
    database.exec("ALTER TABLE attachments ADD COLUMN file_tag TEXT DEFAULT ''")
  }

  return database
}

function registerIpcHandlers(): void {
  if (!db) return

  ipcMain.handle('db:getTasks', (_event, filters?: { categoryId?: string; tagId?: string; completed?: boolean; archived?: boolean }) => {
    let query = 'SELECT t.*, GROUP_CONCAT(ta.tag_id) as tag_ids FROM tasks t LEFT JOIN task_tags ta ON t.id = ta.task_id'
    const conditions: string[] = []
    const params: any[] = []

    // Exclude archived by default unless explicitly requesting archived
    if (filters?.archived === true) {
      conditions.push('t.is_archived = 1')
    } else {
      conditions.push('t.is_archived = 0')
    }

    if (filters?.categoryId) {
      conditions.push('t.category_id = ?')
      params.push(filters.categoryId)
    }
    if (filters?.tagId) {
      conditions.push('ta.tag_id = ?')
      params.push(filters.tagId)
    }
    if (filters?.completed !== undefined) {
      conditions.push('t.completed = ?')
      params.push(filters.completed ? 1 : 0)
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ')
    }
    query += ' GROUP BY t.id ORDER BY t.sort_order ASC, t.created_at DESC'

    const tasks = db!.prepare(query).all(...params)
    return tasks.map((t: any) => {
      const normDue = normalize(t.due_date)
      return {
        id: t.id,
        title: t.title,
        description: t.description,
        completed: !!t.completed,
        inProgress: !!t.in_progress,
        isArchived: !!t.is_archived,
        priority: t.priority,
        dueDate: normDue,
        dueTime: t.due_time || null,
        recurrence: t.recurrence,
        categoryId: t.category_id,
        parentId: t.parent_id,
        sortOrder: t.sort_order,
        tagIds: t.tag_ids ? t.tag_ids.split(',') : [],
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      }
    })
  })

  ipcMain.handle('db:createTask', (_event, task: any) => {
    const id = uuid()
    const now = new Date().toISOString()
    const dueDate = normalize(task.dueDate)
    const dueTime = normalizeTime(task.dueTime)
    db!.prepare(
      'INSERT INTO tasks (id, title, description, priority, due_date, due_time, recurrence, category_id, parent_id, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, task.title, task.description || '', task.priority || 0, dueDate, dueTime, task.recurrence || null, task.categoryId || null, task.parentId || null, task.sortOrder || 0, now, now)

    if (task.tagIds && task.tagIds.length > 0) {
      const insertTag = db!.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)')
      for (const tagId of task.tagIds) {
        insertTag.run(id, tagId)
      }
    }

    return { id, title: task.title, description: task.description || '', priority: task.priority || 0, dueDate, dueTime, recurrence: task.recurrence || null, categoryId: task.categoryId || null, parentId: task.parentId || null, sortOrder: task.sortOrder || 0, tagIds: task.tagIds || [], completed: false, inProgress: false, isArchived: false, createdAt: now, updatedAt: now }
  })

  ipcMain.handle('db:updateTask', (_event, id: string, updates: any) => {
    const now = new Date().toISOString()
    const setClauses: string[] = ['updated_at = ?']
    const params: any[] = [now]

    if (updates.title !== undefined) { setClauses.push('title = ?'); params.push(updates.title) }
    if (updates.description !== undefined) { setClauses.push('description = ?'); params.push(updates.description) }
    if (updates.completed !== undefined) { setClauses.push('completed = ?'); params.push(updates.completed ? 1 : 0) }
    if (updates.priority !== undefined) { setClauses.push('priority = ?'); params.push(updates.priority) }
    if (updates.dueDate !== undefined) { setClauses.push('due_date = ?'); params.push(normalize(updates.dueDate)) }
    if (updates.dueTime !== undefined) { setClauses.push('due_time = ?'); params.push(normalizeTime(updates.dueTime)) }
    if (updates.recurrence !== undefined) { setClauses.push('recurrence = ?'); params.push(updates.recurrence) }
    if (updates.categoryId !== undefined) { setClauses.push('category_id = ?'); params.push(updates.categoryId) }
    if (updates.parentId !== undefined) { setClauses.push('parent_id = ?'); params.push(updates.parentId) }
    if (updates.sortOrder !== undefined) { setClauses.push('sort_order = ?'); params.push(updates.sortOrder) }
    if (updates.isArchived !== undefined) { setClauses.push('is_archived = ?'); params.push(updates.isArchived ? 1 : 0) }
    if (updates.inProgress !== undefined) { setClauses.push('in_progress = ?'); params.push(updates.inProgress ? 1 : 0) }

    params.push(id)
    db!.prepare(`UPDATE tasks SET ${setClauses.join(', ')} WHERE id = ?`).run(...params)

    if (updates.tagIds !== undefined) {
      db!.prepare('DELETE FROM task_tags WHERE task_id = ?').run(id)
      const insertTag = db!.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)')
      for (const tagId of updates.tagIds) {
        insertTag.run(id, tagId)
      }
    }

    return { success: true }
  })

  ipcMain.handle('db:deleteTask', (_event, id: string) => {
    db!.prepare('DELETE FROM tasks WHERE id = ?').run(id)
    return { success: true }
  })

  ipcMain.handle('db:searchTasks', (_event, query: string) => {
    const searchQuery = `%${query}%`
    const tasks = db!.prepare(
      `SELECT t.*, GROUP_CONCAT(ta.tag_id) as tag_ids FROM tasks t
       LEFT JOIN task_tags ta ON t.id = ta.task_id
       WHERE (t.title LIKE ? OR t.description LIKE ?) AND t.is_archived = 0
       GROUP BY t.id ORDER BY t.sort_order ASC, t.created_at DESC`
    ).all(searchQuery, searchQuery) as any[]
    return tasks.map((t) => ({
      ...t,
      completed: !!t.completed,
      inProgress: !!t.in_progress,
      isArchived: !!t.is_archived,
      dueTime: t.due_time || null,
      tagIds: t.tag_ids ? t.tag_ids.split(',') : [],
    }))
  })

  ipcMain.handle('db:getTags', () => {
    return db!.prepare('SELECT * FROM tags ORDER BY name ASC').all()
  })

  ipcMain.handle('db:createTag', (_event, tag: { name: string; color: string }) => {
    const id = uuid()
    const now = new Date().toISOString()
    db!.prepare('INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)').run(id, tag.name, tag.color, now)
    return { id, name: tag.name, color: tag.color, createdAt: now }
  })

  ipcMain.handle('db:deleteTag', (_event, id: string) => {
    db!.prepare('DELETE FROM tags WHERE id = ?').run(id)
    return { success: true }
  })

  ipcMain.handle('db:getCategories', () => {
    return db!.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all()
  })

  ipcMain.handle('db:createCategory', (_event, cat: { name: string; icon: string; color: string }) => {
    const id = uuid()
    const now = new Date().toISOString()
    db!.prepare('INSERT INTO categories (id, name, icon, color, sort_order, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(id, cat.name, cat.icon, cat.color, now)
    return { id, name: cat.name, icon: cat.icon, color: cat.color, sortOrder: 0, createdAt: now }
  })

  ipcMain.handle('db:deleteCategory', (_event, id: string) => {
    db!.prepare('DELETE FROM categories WHERE id = ?').run(id)
    return { success: true }
  })

  ipcMain.handle('db:getStats', () => {
    const total = (db!.prepare('SELECT COUNT(*) as count FROM tasks WHERE is_archived = 0').get() as any).count
    const completed = (db!.prepare('SELECT COUNT(*) as count FROM tasks WHERE completed = 1 AND is_archived = 0').get() as any).count
    // Time-aware overdue: past date, OR today with due_time <= current time, OR today with no due_time
    const overdue = (db!.prepare(
      `SELECT COUNT(*) as count FROM tasks WHERE completed = 0 AND is_archived = 0 AND (
        due_date < date('now', 'localtime')
        OR (due_date = date('now', 'localtime') AND due_time IS NOT NULL AND due_time <= time('now', 'localtime'))
      )`
    ).get() as any).count
    const dueToday = (db!.prepare("SELECT COUNT(*) as count FROM tasks WHERE completed = 0 AND is_archived = 0 AND (due_date = date('now', 'localtime') OR due_date IS NULL)").get() as any).count
    const upcoming = (db!.prepare("SELECT COUNT(*) as count FROM tasks WHERE completed = 0 AND is_archived = 0 AND due_date > date('now', 'localtime')").get() as any).count
    const archived = (db!.prepare('SELECT COUNT(*) as count FROM tasks WHERE is_archived = 1').get() as any).count
    return { total, completed, overdue, dueToday, upcoming, pending: total - completed, archived }
  })

  ipcMain.handle('db:archiveTask', (_event, id: string) => {
    const now = new Date().toISOString()
    db!.prepare('UPDATE tasks SET is_archived = 1, updated_at = ? WHERE id = ?').run(now, id)
    return { success: true }
  })

  ipcMain.handle('db:unarchiveTask', (_event, id: string) => {
    const now = new Date().toISOString()
    db!.prepare('UPDATE tasks SET is_archived = 0, updated_at = ? WHERE id = ?').run(now, id)
    return { success: true }
  })

  ipcMain.handle('system:exportBackup', async () => {
    if (!mainWindow) return { success: false, error: 'No window' }
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export TaskFlow Backup',
      defaultPath: `taskflow-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    })
    if (canceled || !filePath) return { success: false, error: 'Cancelled' }

    const tasks = db!.prepare('SELECT * FROM tasks').all()
    const tags = db!.prepare('SELECT * FROM tags').all()
    const taskTags = db!.prepare('SELECT * FROM task_tags').all()
    const categories = db!.prepare('SELECT * FROM categories').all()
    const attachments = db!.prepare('SELECT * FROM attachments').all()

    const backup = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      data: { tasks, tags, task_tags: taskTags, categories, attachments },
    }

    writeFileSync(filePath, JSON.stringify(backup, null, 2), 'utf-8')
    return { success: true, path: filePath }
  })

  ipcMain.handle('system:importBackup', async () => {
    if (!mainWindow) return { success: false, error: 'No window' }
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import TaskFlow Backup',
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      properties: ['openFile'],
    })
    if (canceled || !filePaths[0]) return { success: false, error: 'Cancelled' }

    try {
      const raw = readFileSync(filePaths[0], 'utf-8')
      const backup = JSON.parse(raw)

      if (!backup.version || !backup.data || !backup.data.tasks) {
        return { success: false, error: 'Invalid backup file format' }
      }

      const restoreAll = db!.transaction(() => {
        db!.exec('DELETE FROM task_tags')
        db!.exec('DELETE FROM tasks')
        db!.exec('DELETE FROM tags')
        db!.exec('DELETE FROM categories')
        db!.exec('DELETE FROM attachments')

        const insertTask = db!.prepare(
          'INSERT INTO tasks (id, title, description, completed, priority, due_date, due_time, recurrence, category_id, parent_id, sort_order, is_archived, in_progress, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        for (const t of backup.data.tasks) {
          insertTask.run(t.id, t.title, t.description || '', t.completed ? 1 : 0, t.priority || 0, t.due_date || null, t.due_time || null, t.recurrence || null, t.category_id || null, t.parent_id || null, t.sort_order || 0, t.is_archived || 0, t.in_progress || 0, t.created_at, t.updated_at)
        }

        const insertTag = db!.prepare('INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)')
        for (const tag of backup.data.tags) {
          insertTag.run(tag.id, tag.name, tag.color, tag.created_at)
        }

        if (backup.data.task_tags) {
          const insertTaskTag = db!.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (?, ?)')
          for (const tt of backup.data.task_tags) {
            insertTaskTag.run(tt.task_id, tt.tag_id)
          }
        }

        const insertCat = db!.prepare('INSERT INTO categories (id, name, icon, color, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        for (const cat of backup.data.categories) {
          insertCat.run(cat.id, cat.name, cat.icon || 'folder', cat.color, cat.sort_order || 0, cat.created_at)
        }

        if (backup.data.attachments) {
          const insertAtt = db!.prepare('INSERT INTO attachments (id, task_id, file_name, file_path, file_size, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          for (const att of backup.data.attachments) {
            insertAtt.run(att.id, att.task_id, att.file_name, att.file_path, att.file_size || 0, att.created_at)
          }
        }
      })

      restoreAll()
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message || 'Import failed' }
    }
  })

  ipcMain.handle('app:getTheme', () => {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  })

  ipcMain.handle('app:openExternal', (_event, url: string) => {
    shell.openExternal(url)
  })

  // ── Attachments ────────────────────────────────────────────────────────────

  function getAttachmentsDir(): string {
    const dir = join(app.getPath('userData'), 'attachments')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    return dir
  }

  ipcMain.handle('attachments:add', async (_event, taskId: string, sourcePath: string) => {
    try {
      const fileName = sourcePath.split(/[\\/]/).pop() || 'file'
      const ext = fileName.includes('.') ? fileName.substring(fileName.lastIndexOf('.')) : ''
      const uniqueName = `${uuid()}${ext}`
      const destDir = getAttachmentsDir()
      const destPath = join(destDir, uniqueName)

      // Read source file and encrypt before writing
      const sourceBuffer = readFileSync(sourcePath)
      const { encryptedData, iv, authTag } = encryptAttachment(sourceBuffer, masterKey)
      writeFileSync(destPath, encryptedData)

      const id = uuid()
      const now = new Date().toISOString()
      const fileSize = sourceBuffer.length // store original size, not encrypted size

      db!.prepare(
        'INSERT INTO attachments (id, task_id, file_name, file_path, file_size, file_iv, file_tag, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(id, taskId, fileName, uniqueName, fileSize, iv, authTag, now)

      return { id, taskId, fileName, filePath: uniqueName, fileSize, createdAt: now }
    } catch (err: any) {
      return { error: err.message || 'Failed to attach file' }
    }
  })

  ipcMain.handle('attachments:get', (_event, taskId: string) => {
    const rows = db!.prepare('SELECT * FROM attachments WHERE task_id = ? ORDER BY created_at DESC').all(taskId) as any[]
    return rows.map((r) => ({
      id: r.id,
      taskId: r.task_id,
      fileName: r.file_name,
      filePath: r.file_path,
      fileSize: r.file_size,
      fileIv: r.file_iv || '',
      fileTag: r.file_tag || '',
      createdAt: r.created_at,
    }))
  })

  ipcMain.handle('attachments:remove', (_event, attachmentId: string) => {
    const row = db!.prepare('SELECT file_path FROM attachments WHERE id = ?').get(attachmentId) as any
    if (row) {
      const fullPath = join(getAttachmentsDir(), row.file_path)
      if (existsSync(fullPath)) {
        try { unlinkSync(fullPath) } catch {}
      }
    }
    db!.prepare('DELETE FROM attachments WHERE id = ?').run(attachmentId)
    return { success: true }
  })

  ipcMain.handle('shell:openPath', (_event, relativePath: string) => {
    const attachmentsDir = getAttachmentsDir()
    // Resolve the absolute path and verify it stays within the attachments directory
    const fullPath = join(attachmentsDir, relativePath)
    const resolvedDir = join(attachmentsDir, '')
    if (!fullPath.startsWith(resolvedDir)) {
      return { success: false, error: 'Path traversal denied' }
    }
    if (existsSync(fullPath)) {
      try {
        // Read the encrypted file from disk
        const encryptedBuffer = readFileSync(fullPath)

        // Look up the IV and auth tag from the database
        const row = db!.prepare('SELECT file_iv, file_tag FROM attachments WHERE file_path = ?').get(relativePath) as any
        if (row && row.file_iv && row.file_tag) {
          // Decrypt the attachment
          const decryptedBuffer = decryptAttachment(encryptedBuffer, row.file_iv, row.file_tag, masterKey)

          // Write to a temporary file for the system to open
          const tempPath = join(attachmentsDir, `_tmp_${Date.now()}_${relativePath}`)
          writeFileSync(tempPath, decryptedBuffer)

          shell.openPath(tempPath)

          // Clean up temp file after a short delay (give the OS time to open it)
          setTimeout(() => {
            try { unlinkSync(tempPath) } catch {}
          }, 30000)

          return { success: true }
        }

        // Fallback: file might not be encrypted (legacy or non-attachment file)
        shell.openPath(fullPath)
        return { success: true }
      } catch (err: any) {
        return { success: false, error: err.message || 'Decryption failed' }
      }
    }
    return { success: false, error: 'File not found' }
  })
}

function startNotificationEngine(): void {
  if (!Notification.isSupported()) return

  const checkForDueTasks = () => {
    if (!db || !mainWindow) return

    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

    const dueTasks = db.prepare(`
      SELECT id, title, due_date, due_time FROM tasks
      WHERE completed = 0 AND is_archived = 0
        AND due_date IS NOT NULL
        AND (
          due_date < ?
          OR (due_date = ? AND due_time IS NOT NULL AND due_time <= ?)
        )
    `).all(todayStr, todayStr, currentTime) as any[]

    for (const task of dueTasks) {
      if (notifiedTaskIds.has(task.id)) continue

      const isPast = task.due_date < todayStr
      const timeStr = task.due_time ? ` at ${task.due_time}` : ''

      const notification = new Notification({
        title: isPast ? 'Overdue Task' : 'Task Due Now',
        body: `${task.title}${timeStr}`,
        silent: false,
      })

      notification.on('click', () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.focus()
        }
      })

      notification.show()
      notifiedTaskIds.add(task.id)
    }

    // Reset notified IDs at midnight so tasks can re-notify the next day
    if (now.getHours() === 0 && now.getMinutes() === 0) {
      notifiedTaskIds.clear()
    }
  }

  // Run immediately on start, then every 60 seconds
  setTimeout(checkForDueTasks, 5000)
  notificationInterval = setInterval(checkForDueTasks, 60_000)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1a1a2e' : '#ffffff',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
    show: false,
    icon: join(__dirname, '../build/icon.ico'),
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    if (notificationInterval) {
      clearInterval(notificationInterval)
      notificationInterval = null
    }
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  try {
    // Initialize master encryption key
    masterKey = getOrCreateMasterKey(app.getPath('userData'))
  } catch (err) {
    console.error('Failed to load encryption key:', err)
    masterKey = ''
  }

  try {
    db = initDatabase()
  } catch (err) {
    console.error('Failed to initialize database:', err)
    db = null
  }

  registerIpcHandlers()
  createWindow()
  startNotificationEngine()

  nativeTheme.on('updated', () => {
    mainWindow?.webContents.send('theme:changed', nativeTheme.shouldUseDarkColors ? 'dark' : 'light')
  })
})

app.on('window-all-closed', () => {
  if (db) {
    try { db.close() } catch {}
    db = null
  }

  // Encrypt database file at rest before quitting
  if (masterKey) {
    try {
      encryptDatabaseFile(getDbPath(), masterKey)
    } catch (err) {
      console.error('DB encryption on shutdown failed:', err)
    }
  }

  if (notificationInterval) {
    clearInterval(notificationInterval)
    notificationInterval = null
  }

  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

ipcMain.on('window:minimize', () => mainWindow?.minimize())
ipcMain.on('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize()
  } else {
    mainWindow?.maximize()
  }
})
ipcMain.on('window:close', () => mainWindow?.close())
