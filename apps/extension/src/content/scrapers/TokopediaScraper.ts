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

    // Scroll to review section
    const reviewSection = document.querySelector('article');
    if (reviewSection) reviewSection.scrollIntoView({ behavior: 'smooth' });
    await this.delay(2000);

    while (reviews.length < maxReviews) {
      console.log(`[TokopediaScraper] Scraping page ${currentPage}, gathered ${reviews.length} reviews so far.`);

      // Use generic 'article' selector as container
      const reviewElements = document.querySelectorAll('article');
      
      if (reviewElements.length === 0) {
        console.warn(`[TokopediaScraper] No reviews found on page ${currentPage}`);
        consecutiveFailures++;
        if (consecutiveFailures > 2) break;
      } else {
        consecutiveFailures = 0;
      }

      for (const article of Array.from(reviewElements)) {
        if (reviews.length >= maxReviews) break;

        // 1. Reviewer Name (try .name class or fallback)
        let reviewer = article.querySelector('.name')?.textContent?.trim();
        if (!reviewer) {
             // Fallback: look for bold span usually indicating name
             const boldSpan = article.querySelector('span[style*="font-weight: 700"], span[class*="fn"]');
             reviewer = boldSpan?.textContent?.trim() || 'Anonymous';
        }

        // 2. Rating (Stable data-testid)
        const ratingEl = article.querySelector('[data-testid="icnStarRating"]');
        const ratingLabel = ratingEl?.getAttribute('aria-label') || ''; // "bintang 5"
        const rating = parseInt(ratingLabel.replace(/\D/g, '')) || 5;

        // 3. Comment (Stable data-testid)
        const rawComment = article.querySelector('[data-testid="lblItemUlasan"]')?.textContent || '';
        const comment = this.cleanComment(rawComment);

        // 4. Date (Regex match from container text if needed, or specific element)
        // Strategy: Get text of specific date element if found, or search in all text nodes
        let rawDate = '';
        const allTextElements = Array.from(article.querySelectorAll('p, span'));
        // Find the element that likely contains the date pattern
        const dateEl = allTextElements.find(el => 
            el.textContent && /(\d+\s+(menit|jam|hari|minggu|bulan|tahun)\s+lalu)/i.test(el.textContent)
        );
        if (dateEl) rawDate = dateEl.textContent || '';
        
        const date = this.cleanDate(rawDate);

        // 5. Helpful count

        // 5. Helpful count
        const helpfulEl = allTextElements.find(s => s.textContent?.includes('terbantu'));
        const helpful = helpfulEl ? helpfulEl.textContent?.trim() : '0';

        // Filter duplicates or empty
        if (reviewer && (comment || rating)) {
            // Check if already added (simple check based on comment+reviewer to avoid infinite loop dupes)
            const exists = reviews.some(r => r.reviewer === reviewer && r.comment === comment);
            if (!exists) {
                reviews.push({
                  reviewer,
                  rating,
                  date,
                  comment,
                  helpful
                });
            }
        }
      }

      if (reviews.length >= maxReviews) break;

      // Pagination
      const nextButton = document.querySelector<HTMLButtonElement>('button[aria-label="Laman berikutnya"]');
      if (!nextButton || nextButton.disabled) {
        console.log('[TokopediaScraper] No next page or disabled. Stopping.');
        break;
      }

      nextButton.click();
      await this.delay(2000 + Math.random() * 1000); 
      currentPage++;
    }

    return reviews;
  }

  // --- Cleaning Pipeline ---

  private cleanDate(rawInfo: string): string {
    // Extracts "2 minggu lalu" and converts to YYYY-MM-DD
    const datePattern = /(\d+)\s+(menit|jam|hari|minggu|bulan|tahun)\s+lalu/i;
    const match = rawInfo.match(datePattern);
    
    if (match) {
        const amount = parseInt(match[1]);
        const unit = match[2].toLowerCase();
        const date = new Date(); // Start with "scraped time"

        if (unit.includes('menit') || unit.includes('jam') || unit.includes('detik')) {
            // Assume today
        } else if (unit.includes('hari')) {
            date.setDate(date.getDate() - amount);
        } else if (unit.includes('minggu')) {
            date.setDate(date.getDate() - (amount * 7));
        } else if (unit.includes('bulan')) {
            date.setMonth(date.getMonth() - amount);
        } else if (unit.includes('tahun')) {
            date.setFullYear(date.getFullYear() - amount);
        }
        
        return date.toISOString().split('T')[0];
    }
    
    // Fallback: return Today's date YYYY-MM-DD if pattern not found but we need a date
    return new Date().toISOString().split('T')[0];
  }

  private cleanComment(raw: string): string {
    // Remove potential noise if container text is grabbed
    // For now just trim, but can expand to remove "Varian: ..." if detected at start/end
    return raw.trim();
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
