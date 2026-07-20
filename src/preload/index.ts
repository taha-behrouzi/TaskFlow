import { contextBridge, ipcRenderer } from 'electron'

const api = {
  tasks: {
    getAll: (filters?: { categoryId?: string; tagId?: string; completed?: boolean; archived?: boolean }) =>
      ipcRenderer.invoke('db:getTasks', filters),
    create: (task: any) => ipcRenderer.invoke('db:createTask', task),
    update: (id: string, updates: any) => ipcRenderer.invoke('db:updateTask', id, updates),
    delete: (id: string) => ipcRenderer.invoke('db:deleteTask', id),
    search: (query: string) => ipcRenderer.invoke('db:searchTasks', query),
    archive: (id: string) => ipcRenderer.invoke('db:archiveTask', id),
    unarchive: (id: string) => ipcRenderer.invoke('db:unarchiveTask', id),
  },
  attachments: {
    add: (taskId: string, sourcePath: string) => ipcRenderer.invoke('attachments:add', taskId, sourcePath),
    get: (taskId: string) => ipcRenderer.invoke('attachments:get', taskId),
    remove: (attachmentId: string) => ipcRenderer.invoke('attachments:remove', attachmentId),
  },
  shell: {
    openPath: (filePath: string) => ipcRenderer.invoke('shell:openPath', filePath),
  },
  tags: {
    getAll: () => ipcRenderer.invoke('db:getTags'),
    create: (tag: { name: string; color: string }) => ipcRenderer.invoke('db:createTag', tag),
    delete: (id: string) => ipcRenderer.invoke('db:deleteTag', id),
  },
  categories: {
    getAll: () => ipcRenderer.invoke('db:getCategories'),
    create: (cat: { name: string; icon: string; color: string }) => ipcRenderer.invoke('db:createCategory', cat),
    delete: (id: string) => ipcRenderer.invoke('db:deleteCategory', id),
  },
  stats: {
    get: () => ipcRenderer.invoke('db:getStats'),
  },
  system: {
    exportBackup: () => ipcRenderer.invoke('system:exportBackup'),
    importBackup: () => ipcRenderer.invoke('system:importBackup'),
  },
  theme: {
    get: () => ipcRenderer.invoke('app:getTheme'),
    onChange: (callback: (theme: string) => void) => {
      ipcRenderer.on('theme:changed', (_event, theme) => callback(theme))
    },
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api
