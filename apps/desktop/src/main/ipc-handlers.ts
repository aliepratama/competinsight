import { ipcMain } from 'electron';
import { PrismaClient } from '@prisma/client';
import { getApiKey, regenerateApiKey } from './api-server';
import { sentimentManager } from './nlp/SentimentManager';

const prisma = new PrismaClient();

export function setupIpcHandlers() {
  // Project Handlers
  ipcMain.handle('project:create', async (_, { name, category }) => {
    return await prisma.project.create({
      data: { name, category },
    });
  });

  ipcMain.handle('project:list', async () => {
    return await prisma.project.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: {
          select: { products: true },
        },
        products: {
          take: 1,
          select: { imageUrl: true },
        },
      },
    });
  });

  ipcMain.handle('project:get', async (_, id) => {
    return await prisma.project.findUnique({
      where: { id },
      include: {
        products: {
          select: {
            id: true,
            name: true,
            price: true,
            soldCount: true,
            rating: true,
            reviewCount: true,
            sentiment: true,
            segmentation: true,
            imageUrl: true,
          },
        },
      },
    });
  });

  ipcMain.handle('project:delete', async (_, id) => {
    return await prisma.project.delete({
      where: { id },
    });
  });

  // Product Handlers
  ipcMain.handle('product:list', async (_, projectId) => {
    return await prisma.product.findMany({
      where: { projectId },
      orderBy: { scrapedAt: 'desc' },
    });
  });

  ipcMain.handle('product:get', async (_, id) => {
    return await prisma.product.findUnique({
      where: { id },
      include: {
        reviews: {
          take: 50, // Limit initial load
          orderBy: { date: 'desc' },
        },
      },
    });
  });

  // Review Handlers
  ipcMain.handle('review:list', async (_, productId) => {
    return await prisma.review.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
    });
  });

  ipcMain.handle('review:updateSentiment', async (_, { id, sentiment, isManual }) => {
    return await prisma.review.update({
      where: { id },
      data: { 
        sentiment,
        isManual: isManual ?? true,
      },
    });
  });

  ipcMain.handle('review:bulkAutoFill', async (_, productId) => {
    console.log(`[IPC] Triggering bulk auto-fill for product ${productId}`);
    
    // Get unlabelled reviews
    const reviews = await prisma.review.findMany({
      where: { 
        productId,
        sentiment: null 
      },
      take: 50 // Process in chunks to avoid blocking
    });

    console.log(`[NLP] Found ${reviews.length} unlabelled reviews`);
    
    let updatedCount = 0;
    
    // Train model if needed (lazy load)
    await sentimentManager.train();

    for (const review of reviews) {
      // Basic preprocessing
      const text = review.comment.toLowerCase().replace(/[^\w\s]/g, '');
      const result = await sentimentManager.process(text);
      
      await prisma.review.update({
        where: { id: review.id },
        data: {
          sentiment: result.sentiment,
          confidence: result.score,
          isManual: false
        }
      });
      updatedCount++;
    }

    return { processed: updatedCount };
  });

  // Settings Handlers
  ipcMain.handle('settings:get', async () => {
    return await prisma.setting.findFirst();
  });

  ipcMain.handle('settings:update', async (_, data) => {
    const settings = await prisma.setting.findFirst();
    if (settings) {
      return await prisma.setting.update({
        where: { id: settings.id },
        data,
      });
    } else {
      return await prisma.setting.create({
        data: {
          ...data,
          apiKey: getApiKey() || 'init-key',
        },
      });
    }
  });

  ipcMain.handle('api:getKey', async () => {
    return getApiKey();
  });

  ipcMain.handle('api:regenerateKey', async () => {
    return await regenerateApiKey();
  });

  // Export Handlers
  ipcMain.handle('export:excel', async (_, projectId) => {
    const { dialog } = require('electron');
    const { ExcelExporter } = require('./services/ExcelExporter');
    
    console.log(`[IPC] Exporting project ${projectId}`);

    const { filePath } = await dialog.showSaveDialog({
      title: 'Export Project Data',
      defaultPath: `competinsight-export-${new Date().getTime()}.xlsx`,
      filters: [{ name: 'Excel Files', extensions: ['xlsx'] }]
    });

    if (filePath) {
      await ExcelExporter.exportProject(projectId, filePath);
      return `Success: Saved to ${filePath}`;
    }
    return "Cancelled";
  });
}
