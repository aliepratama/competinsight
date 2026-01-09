import 'reflect-metadata';
import { container } from 'tsyringe';
import { setupContainer } from './container';
import { IMarketplaceScraper } from './interfaces/IMarketplaceScraper';

// Initialize DI
console.log('[CompetInsight] Content script starting...');
try {
  setupContainer();
  console.log('[CompetInsight] Container setup complete');
} catch (err) {
  console.error('[CompetInsight] Failed to setup container:', err);
}

// Utility to find scraper
function getScraperForUrl(url: string): IMarketplaceScraper | undefined {
  const scrapers = container.resolveAll<IMarketplaceScraper>('MarketplaceScraper');
  return scrapers.find(s => s.canHandle(url));
}

// Listen for messages from Popup
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'COLLECT_DATA') {
    handleCollectData(request.data).then(sendResponse);
    return true; // Keep channel open for async response
  }
});

async function handleCollectData(settings: { projectId: string; maxReviews: number }) {
  try {
    const url = window.location.href;
    const scraper = getScraperForUrl(url);

    if (!scraper) {
      return { success: false, error: 'Marketplace not supported' };
    }

    console.log(`[CompetInsight] Starting scrape for ${scraper.marketplaceName}`);
    
    // 1. Scrape Product Details
    const products = await scraper.scrapeProducts();
    if (products.length === 0) {
      return { success: false, error: 'No product found' };
    }

    const product = products[0]; // Focus on single product for PDP

    // 2. Scrape Reviews (if supported/requested)
    // We cast to access optional method or check existence
    if (scraper.scrapeReviews) {
       // Ideally we would update UI progress here using Long-lived connection
       console.log('[CompetInsight] Scraping reviews...');
       const reviews = await scraper.scrapeReviews(url, settings.maxReviews);
       // Map ReviewData to structure if needed context, but Scraper returns ReviewData[]
       // We attach it to product
       product.reviews = reviews;
       console.log(`[CompetInsight] Collected ${reviews.length} reviews.`);
    }

    // 3. Send to Background
    await chrome.runtime.sendMessage({
      action: 'SYNC_TO_API',
      payload: {
        projectId: settings.projectId,
        products: [product]
      }
    });

    return { success: true, count: 1, reviewCount: product.reviews?.length || 0 };

  } catch (error: any) {
    console.error('[CompetInsight] Error:', error);
    return { success: false, error: error.message };
  }
}

console.log('[CompetInsight] Content script loaded');
