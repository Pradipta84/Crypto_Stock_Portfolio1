/**
 * market.ts — Shared TypeScript types for the real-time data pipeline.
 */

// ---------------------------------------------------------------------------
// SSE price event (server → client, default message)
// ---------------------------------------------------------------------------
export interface PriceUpdate {
  symbol: string;
  price: number;
  change24h: number;
  volume: number;
  timestamp: number;
}

// Enriched record stored in Zustand (adds trend derived on flush)
export interface AssetRecord extends PriceUpdate {
  previousPrice: number;
  trend: "up" | "down" | "neutral";
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------
export interface PortfolioHolding {
  symbol: string;
  quantity: number;
  avgBuyPrice: number;
}

export type UserPortfolio = Record<string, PortfolioHolding>;

// ---------------------------------------------------------------------------
// Live trade event (server → client, named SSE event "trade")
// ---------------------------------------------------------------------------
export interface LiveTrade {
  id: string;
  pair: string;
  side: "buy" | "sell";
  price: number;
  value: number;
  change: number;
}

// ---------------------------------------------------------------------------
// Alert
// ---------------------------------------------------------------------------
export type AlertColor = "yellow" | "red" | "blue" | "purple";

export interface AlertItem {
  id: string;
  symbol: string;
  label: string;
  status: "active" | "triggered";
  triggeredAt?: string;
  pnl?: number;
  color: AlertColor;
}

// ---------------------------------------------------------------------------
// Market news
// ---------------------------------------------------------------------------
export interface NewsItem {
  id: string;
  headline: string;
  source: string;
  ago: string;
}

// ---------------------------------------------------------------------------
// Candlestick (1-minute BTC candle)
// ---------------------------------------------------------------------------
export interface Candle {
  time: number;   // Unix ms of candle open
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
