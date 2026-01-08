export interface ProductData {
  name: string;
  price: number;
  soldCount: number;
  rating: number;
  reviewCount: number;
  sourceUrl: string;
  imageUrl?: string;
  brandName?: string;
  category?: string;
  reviews?: ReviewData[];
  description?: string;
  storeName?: string;
  storeLocation?: string;
}

export interface ReviewData {
  reviewer: string;
  rating: number;
  date: string;
  comment: string;
  helpful?: string;
  sentiment?: string; // Optional, might be pre-analyzed or null
}

export interface SyncPayload {
  projectId: string;
  products: ProductData[];
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  count?: number;
}
export * from './constants';
