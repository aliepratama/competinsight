import { IMarketplaceScraper } from '../interfaces/IMarketplaceScraper';
import { ProductData } from '@competinsight/shared';

export abstract class BaseScraper implements IMarketplaceScraper {
  abstract readonly marketplaceName: string;

  abstract canHandle(url: string): boolean;
  abstract scrapeProducts(): Promise<ProductData[]>;
  abstract getProductCount(): number;

  protected async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  protected getElementByXpath(path: string): HTMLElement | null {
    return document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue as HTMLElement;
  }
}
