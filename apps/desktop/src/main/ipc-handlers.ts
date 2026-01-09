import { ipcMain } from 'electron';
import { PrismaClient } from '@prisma/client';
import { getApiKey, regenerateApiKey } from './api-server';
import { sentimentManager } from './nlp/SentimentManager';

const prisma = new PrismaClient();

import { AnalysisService } from './services/AnalysisService';
import { ExcelExporter } from './services/ExcelExporter';

export function setupIpcHandlers(ipcMain: Electron.IpcMain) {
  ipcMain.handle('analyze:preprocess', async (_, text, config) => {
    return await AnalysisService.preprocess(text, config);
  });

  ipcMain.handle('analyze:autoClean', async (_, reviewIds) => {
    return await AnalysisService.autoCleanReviews(reviewIds);
  });



  ipcMain.handle('analyze:history', async () => {
    return await AnalysisService.getHistory();
  });

  // Config Handlers
  ipcMain.handle('config:getSentiment', async () => {
     return AnalysisService.getCustomConfig();
  });

  ipcMain.handle('config:saveSentiment', async (_, config) => {
     AnalysisService.setCustomConfig(config.stopwords, config.slang, config.preprocessing);
     return { success: true };
  });

  ipcMain.handle('analyze:terms', async (_, reviews) => {
    return await AnalysisService.getTopTerms(reviews);
  });

  ipcMain.handle('analyze:log', async (_, logData) => {
    return await AnalysisService.saveTrainingLog(logData);
  });

  ipcMain.handle('analyze:deleteLog', async (_, id) => {
    return await AnalysisService.deleteTrainingLog(id);
  });

  ipcMain.handle('analyze:prepare', async (_, reviews, config) => {
    const safeConfig = config || (await AnalysisService.getCustomConfig()).preprocessing;
    return await AnalysisService.prepareData(reviews, safeConfig);
  });

  ipcMain.handle('analyze:prepareUnlabelled', async (_, reviews, config) => {
    const safeConfig = config || (await AnalysisService.getCustomConfig()).preprocessing;
    return await AnalysisService.prepareUnlabelledData(reviews, safeConfig);
  });

  ipcMain.handle('analyze:vectorize', async (_, reviews, vocab, config) => {
     // Preprocess
     const safeConfig = config || (await AnalysisService.getCustomConfig()).preprocessing;
     const docs = await Promise.all(reviews.map(async (r: any) => 
        await AnalysisService.preprocess(r.comment, safeConfig)
     ));
     return await AnalysisService.vectorizeWithVocab(docs, vocab);
  });

  ipcMain.handle('analyze:wordcloud', async (_, reviews) => {
    return await AnalysisService.getWordCloudData(reviews);
  });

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

  ipcMain.handle('review:bulkUpdate', async (_, { ids, sentiment }) => {
      return await prisma.review.updateMany({
          where: { id: { in: ids } },
          data: { sentiment, isManual: true }
      });
  });

  ipcMain.handle('review:bulkDelete', async (_, ids) => {
      return await prisma.review.deleteMany({
          where: { id: { in: ids } }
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
    // ExcelExporter is now imported statically at top
    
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

  ipcMain.handle('export:csv', async (_, projectId) => {
    const { dialog } = require('electron');
    const { CsvExporter } = require('./services/CsvExporter'); 
    
    console.log(`[IPC] Exporting CSV for project ${projectId}`);

    const { filePath } = await dialog.showSaveDialog({
      title: 'Export Project Data (CSV)',
      defaultPath: `competinsight-export-${new Date().getTime()}.csv`,
      filters: [{ name: 'CSV Files', extensions: ['csv'] }]
    });

    if (filePath) {
      await CsvExporter.exportProject(projectId, filePath);
      return `Success: Saved to ${filePath}`;
    }
    return "Cancelled";
  });

  // Debug / Maintenance Handlers
  // debug:fixDates removed as schema now enforces DateTime
}
