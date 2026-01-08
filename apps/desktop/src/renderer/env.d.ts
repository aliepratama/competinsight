/// <reference types="vite/client" />

export interface ElectronAPI {
  createProject: (name: string, category?: string) => Promise<any>;
  listProjects: () => Promise<any[]>;
  getProject: (id: string) => Promise<any>;
  deleteProject: (id: string) => Promise<void>;
  listProducts: (projectId: string) => Promise<any[]>;
  getProduct: (id: string) => Promise<any>;
  listReviews: (productId: string) => Promise<any[]>;
  updateReviewSentiment: (id: string, sentiment: string, isManual: boolean) => Promise<void>;
  bulkAutoFillSentiment: (productId: string) => Promise<void>;
  getSettings: () => Promise<any>;
  updateSettings: (settings: any) => Promise<void>;
  getApiKey: () => Promise<string>;
  regenerateApiKey: () => Promise<string>;
  exportProject: (projectId: string) => Promise<string>;
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  close: () => Promise<void>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
