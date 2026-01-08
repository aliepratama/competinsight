import { ProductData, ReviewData } from '@competinsight/shared';

export interface IMarketplaceScraper {
  readonly marketplaceName: string;
  canHandle(url: string): boolean;
  scrapeProducts(): Promise<ProductData[]>;
  scrapeReviews?(productUrl: string, maxReviews: number): Promise<ReviewData[]>; 
  getProductCount(): number;
}
