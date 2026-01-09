import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use ipcRenderer
contextBridge.exposeInMainWorld('electronAPI', {
  // Project commands
  createProject: (name: string, category?: string) => 
    ipcRenderer.invoke('project:create', { name, category }),
  listProjects: () => 
    ipcRenderer.invoke('project:list'),
  getProject: (id: string) => 
    ipcRenderer.invoke('project:get', id),
  deleteProject: (id: string) => 
    ipcRenderer.invoke('project:delete', id),

  // Product commands
  listProducts: (projectId: string) => 
    ipcRenderer.invoke('product:list', projectId),
  getProduct: (id: string) => 
    ipcRenderer.invoke('product:get', id),

  // Review commands
  listReviews: (productId: string) => 
    ipcRenderer.invoke('review:list', productId),
  updateReviewSentiment: (id: string, sentiment: string, isManual: boolean) => 
    ipcRenderer.invoke('review:updateSentiment', { id, sentiment, isManual }),
  bulkUpdateSentiment: (ids: string[], sentiment: string) => 
    ipcRenderer.invoke('review:bulkUpdate', { ids, sentiment }),
  bulkDeleteReviews: (ids: string[]) => 
    ipcRenderer.invoke('review:bulkDelete', ids),
  bulkAutoFillSentiment: (productId: string) => 
    ipcRenderer.invoke('review:bulkAutoFill', productId),

  // Settings commands
  getSettings: () => 
    ipcRenderer.invoke('settings:get'),
  updateSettings: (settings: any) => 
    ipcRenderer.invoke('settings:update', settings),
  getApiKey: () => 
    ipcRenderer.invoke('api:getKey'),
  regenerateApiKey: () => 
    ipcRenderer.invoke('api:regenerateKey'),

  // Export commands
  exportProject: (projectId: string) => 
    ipcRenderer.invoke('export:excel', projectId),
  exportProjectCsv: (projectId: string) => 
    ipcRenderer.invoke('export:csv', projectId),
  
  // Debug
  debugFixDates: (projectId: string) => 
    ipcRenderer.invoke('debug:fixDates', projectId),

  // Generic invoke for dynamic calls
  invoke: (channel: string, ...args: any[]) => ipcRenderer.invoke(channel, ...args),

  // Window Controls
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
});

// TypeScript type definitions for the exposed API
export interface ElectronAPI {
  createProject: (name: string, category?: string) => Promise<any>;
  listProjects: () => Promise<any[]>;
  getProject: (id: string) => Promise<any>;
  deleteProject: (id: string) => Promise<void>;
  listProducts: (projectId: string) => Promise<any[]>;
  getProduct: (id: string) => Promise<any>;
  listReviews: (productId: string) => Promise<any[]>;
  updateReviewSentiment: (id: string, sentiment: string, isManual: boolean) => Promise<void>;
  bulkUpdateSentiment: (ids: string[], sentiment: string) => Promise<void>;
  bulkDeleteReviews: (ids: string[]) => Promise<void>;
  bulkAutoFillSentiment: (productId: string) => Promise<void>;
  getSettings: () => Promise<any>;
  updateSettings: (settings: any) => Promise<void>;
  getApiKey: () => Promise<string>;
  regenerateApiKey: () => Promise<string>;
  exportProject: (projectId: string) => Promise<string>;
  exportProjectCsv: (projectId: string) => Promise<string>;
  debugFixDates: (projectId: string) => Promise<{ fixed: number }>;
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  close: () => Promise<void>;
  invoke: (channel: string, ...args: any[]) => Promise<any>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
