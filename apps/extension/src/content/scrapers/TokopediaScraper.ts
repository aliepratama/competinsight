import { BaseScraper } from './BaseScraper';
import { ProductData, ReviewData } from '@competinsight/shared';

export class TokopediaScraper extends BaseScraper {
  readonly marketplaceName = 'Tokopedia';

  canHandle(url: string): boolean {
    return url.includes('tokopedia.com') && !url.includes('tokopedia.com/search');
  }

  async scrapeProducts(): Promise<ProductData[]> {
    // Tokopedia PDP usually shows only 1 main product, but might have variants.
    // We scrape the current view as 1 product.

    const name = this.getElementByXpath("//h1[@data-testid='lblPDPDetailProductName']")?.textContent?.trim() || '';
    const priceText = this.getElementByXpath("//div[@data-testid='lblPDPDetailProductPrice']")?.textContent?.trim() || '0';
    const soldText = this.getElementByXpath("//p[@data-testid='lblPDPDetailProductSoldCounter']")?.textContent?.trim() || '0';
    const ratingText = this.getElementByXpath("//span[@data-testid='lblPDPDetailProductRatingNumber']")?.textContent?.trim() || '0';
    const reviewCountText = this.getElementByXpath("//span[@data-testid='lblPDPDetailProductRatingCounter']")?.textContent?.trim() || '0';
    const description = this.getElementByXpath("//div[@data-testid='lblPDPDescriptionProduk']")?.textContent?.trim() || '';
    const storeName = this.getElementByXpath("//div[@data-testid='llbPDPFooterShopName']")?.textContent?.trim() || '';
    const category = this.getElementByXpath("//ol[@data-testid='lnkPDPDetailBreadcrumb']")?.innerText || ''; // Example: Home \n Komputer...
    
    // Image: take first non-placeholder
    const imgEl = this.getElementByXpath("//div[@data-testid='listPDPSlider']//img[not(contains(@src, 'data:'))]") as HTMLImageElement;
    const imageUrl = imgEl?.src || '';

    // Normalize Data
    const price = this.parsePrice(priceText);
    const soldCount = this.parseSoldCount(soldText);
    const rating = parseFloat(ratingText) || 0;
    const reviewCount = this.parseReviewCount(reviewCountText);

    // Initial product data without reviews
    const product: ProductData = {
      name,
      price,
      soldCount,
      rating,
      reviewCount,
      sourceUrl: window.location.href,
      imageUrl,
      storeName,
      description,
      category: category.replace(/\n/g, ' > '), // Normalize formatting
      reviews: []
    };

    return [product];
  }
  
  getProductCount(): number {
    // For PDP scraper, it's always 1
    return 1;
  }

  async scrapeReviews(_productUrl: string, maxReviews: number = 100): Promise<ReviewData[]> {
    const reviews: ReviewData[] = [];
    let currentPage = 1;
    let consecutiveFailures = 0;

    // Scroll to review section to ensure elements handle lazy load if any
    const reviewSection = document.querySelector('article');
    if (reviewSection) reviewSection.scrollIntoView({ behavior: 'smooth' });
    await this.delay(2000);

    while (reviews.length < maxReviews) {
      console.log(`[TokopediaScraper] Scraping page ${currentPage}, gathered ${reviews.length} reviews so far.`);

      const reviewElements = document.querySelectorAll('article.css-15m2bcr'); // Class from research
      
      if (reviewElements.length === 0) {
        // Retry logic or check if selectors changed
        console.warn(`[TokopediaScraper] No reviews found on page ${currentPage} with selector 'article.css-15m2bcr'`);
        // Try fallback selector? or just generic 'article' inside review container?
        // sticking to plan for now.
        consecutiveFailures++;
        if (consecutiveFailures > 2) break;
      } else {
        consecutiveFailures = 0;
      }

      for (const article of Array.from(reviewElements)) {
        if (reviews.length >= maxReviews) break;

        const reviewer = article.querySelector('span.css-1wnvjz2, div.css-k4rf3m')?.textContent?.trim() || 'Anonymous';
        const ratingEl = article.querySelector('[data-testid="icnStarRating"]');
        const ratingLabel = ratingEl?.getAttribute('aria-label') || ''; // "bintang 5"
        const rating = parseInt(ratingLabel.replace(/\D/g, '')) || 5; // Default to 5 if parse fail

        const date = article.querySelector('span.css-1698zjt')?.textContent?.trim() || '';
        const comment = article.querySelector('span.css-16asv0v')?.textContent?.trim() || '';
        
        // Helpful count
        const helpfulEl = Array.from(article.querySelectorAll('span')).find(s => s.textContent?.includes('terbantu'));
        const helpful = helpfulEl ? helpfulEl.textContent?.trim() : '0';

        // Avoid adding if empty comment (optional, but keep for now)
        reviews.push({
          reviewer,
          rating,
          date,
          comment,
          helpful
        });
      }

      if (reviews.length >= maxReviews) break;

      // Pagination
      const nextButton = document.querySelector<HTMLButtonElement>('button[aria-label="Laman berikutnya"]');
      if (!nextButton || nextButton.disabled) {
        console.log('[TokopediaScraper] No next page or disabled. Stopping.');
        break;
      }

      nextButton.click();
      await this.delay(2000 + Math.random() * 1000); // Random delay 2-3s
      currentPage++;
    }

    return reviews;
  }

  // --- Helpers ---

  private parsePrice(text: string): number {
    return parseInt(text.replace(/\D/g, '')) || 0;
  }

  private parseSoldCount(text: string): number {
    // "Terjual 750+" -> 750
    // "Terjual 1rb+" -> 1000 (Handle 'rb' logic if needed, usually simple regex works for direct numbers)
    // Tokopedia often uses "750+" or "10 rb+".
    let clean = text.toLowerCase().replace('terjual', '').trim();
    if (clean.includes('rb')) {
       clean = clean.replace('rb', '').replace('+', '').trim().replace(',', '.');
       return parseFloat(clean) * 1000;
    }
    return parseInt(clean.replace(/\D/g, '')) || 0;
  }

  private parseReviewCount(text: string): number {
    // "(273 rating)" -> 273
    // "273 Ulasan" -> 273
    let clean = text.toLowerCase().replace('rating', '').replace('ulasan', '').replace(/[()]/g, '').trim();
    if (clean.includes('rb')) {
       clean = clean.replace('rb', '').replace('.', '').trim(); // 1.2 rb -> 1200? Check locale.
       // Usually "1,2 rb". 
       // Simplest: just remove non-digits
    }
    return parseInt(clean.replace(/\D/g, '')) || 0;
  }
}
