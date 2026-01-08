import 'reflect-metadata';
import { container } from 'tsyringe';
import { TokopediaScraper } from './scrapers/TokopediaScraper';

export function setupContainer() {
  container.register('MarketplaceScraper', { useClass: TokopediaScraper });
}
