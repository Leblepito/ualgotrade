export type MarketplaceCategory = "bot" | "strategy" | "indicator" | "education";
export type RiskLevel = "low" | "medium" | "high";

export interface MarketplaceItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: MarketplaceCategory;
  provider: string;
  priceUsd: number;
  isFree: boolean;
  isSubscription: boolean;
  minPlan: string;
  iconEmoji: string;
  previewImage: string | null;
  features: string[];
  ratingAvg: number;
  ratingCount: number;
  downloadCount: number;
  winRate: number | null;
  riskScore: number | null;
  isOwned: boolean;
}

export interface MarketplaceReview {
  rating: number;
  reviewText: string | null;
  createdAt: string;
}

export interface MarketplaceItemDetail extends MarketplaceItem {
  reviews: MarketplaceReview[];
}

export interface PurchaseRecord {
  slug: string;
  name: string;
  iconEmoji: string;
  category: MarketplaceCategory;
  purchaseType: string;
  purchasedAt: string;
  expiresAt: string | null;
}
