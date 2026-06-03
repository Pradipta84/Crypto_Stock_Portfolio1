/**
 * store/useMarketStore.ts — Zustand market store with micro-batching + candles.
 */

import { create } from "zustand";
import type {
  PriceUpdate, AssetRecord, UserPortfolio,
  LiveTrade, AlertItem, NewsItem, Candle,
} from "@/types/market";

// ---------------------------------------------------------------------------
// Initial candle generator (60 × 1-min candles)
// ---------------------------------------------------------------------------
function generateCandles(basePrice: number, count: number): Candle[] {
  const candles: Candle[] = [];
  let price = basePrice;
  const now = Date.now();

  for (let i = count - 1; i >= 0; i--) {
    const time = now - i * 60_000;
    const open = price;
    const delta = price * 0.003 * (Math.random() * 2 - 1);
    const close = parseFloat((open + delta).toFixed(2));
    const high = parseFloat((Math.max(open, close) * (1 + Math.random() * 0.0015)).toFixed(2));
    const low  = parseFloat((Math.min(open, close) * (1 - Math.random() * 0.0015)).toFixed(2));
    const volume = Math.round(Math.random() * 900_000 + 100_000);
    candles.push({ time, open, high, low, close, volume });
    price = close;
  }
  return candles;
}

// ---------------------------------------------------------------------------
// Static seed data
// ---------------------------------------------------------------------------
const DEFAULT_PORTFOLIO: UserPortfolio = {
  BTC:  { symbol: "BTC",  quantity: 5.10,  avgBuyPrice: 60_000 },
  ETH:  { symbol: "ETH",  quantity: 28.45, avgBuyPrice: 3_100  },
  NVDA: { symbol: "NVDA", quantity: 115.5, avgBuyPrice: 800    },
  TSLA: { symbol: "TSLA", quantity: 75.2,  avgBuyPrice: 200    },
  SOL:  { symbol: "SOL",  quantity: 110,   avgBuyPrice: 140    },
};

const INITIAL_ALERTS: AlertItem[] = [
  { id: "a1", symbol: "BTC",  label: "BTC > $68,500",       status: "active",    triggeredAt: "10:30:12", color: "yellow" },
  { id: "a2", symbol: "NVDA", label: "NVDA > $1,200",       status: "triggered", triggeredAt: "10:35:55", pnl: 1185, color: "red" },
  { id: "a3", symbol: "ETH",  label: "ETH Volatility Spike",status: "active",    triggeredAt: "10:34:30", color: "blue" },
  { id: "a4", symbol: "SOL",  label: "SOL < $160",          status: "active",    triggeredAt: "10:33:01", color: "purple" },
];

const STATIC_NEWS: NewsItem[] = [
  { id: "n1", headline: "FED Chair Signals Rate Hold",   source: "Reuters",       ago: "1m ago" },
  { id: "n2", headline: "Bitcoin ETF Inflows Surge",     source: "CoinDesk",      ago: "2m ago" },
  { id: "n3", headline: "Coinbase Q2 Results Beat Est.", source: "Bloomberg",     ago: "4m ago" },
  { id: "n4", headline: "Bitcoin ETF Inflows Surge",     source: "Yahoo Finance", ago: "8m ago" },
];

// ---------------------------------------------------------------------------
// Store shape
// ---------------------------------------------------------------------------
interface MarketStore {
  assets:       Record<string, AssetRecord>;
  portfolio:    UserPortfolio;
  isConnected:  boolean;
  candles:      Candle[];
  trades:       LiveTrade[];
  alerts:       AlertItem[];
  news:         NewsItem[];
  cashBalance:  number;

  _pendingQueue:    PriceUpdate[];
  _flushIntervalId: ReturnType<typeof setInterval> | null;
  _candleTickId:    ReturnType<typeof setInterval> | null;
  _eventSource:     EventSource | null;

  connect:      () => void;
  disconnect:   () => void;
  setPortfolio: (p: UserPortfolio) => void;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------
export const useMarketStore = create<MarketStore>((set, get) => ({
  assets:      {},
  portfolio:   DEFAULT_PORTFOLIO,
  isConnected: false,
  candles:     generateCandles(67_500, 60),
  trades:      [],
  alerts:      INITIAL_ALERTS,
  news:        STATIC_NEWS,
  cashBalance: 14_350.75,

  _pendingQueue:    [],
  _flushIntervalId: null,
  _candleTickId:    null,
  _eventSource:     null,

  // ── connect ──────────────────────────────────────────────────────────────
  connect() {
    if (get()._eventSource) return;

    const es = new EventSource("/api/prices");

    es.onopen = () => set({ isConnected: true });

    // Default event = price update
    es.onmessage = (ev: MessageEvent<string>) => {
      try {
        const update = JSON.parse(ev.data) as PriceUpdate;
        get()._pendingQueue.push(update);
      } catch { /* ignore */ }
    };

    // Named "trade" event
    es.addEventListener("trade", (ev: MessageEvent<string>) => {
      try {
        const trade = JSON.parse(ev.data) as LiveTrade;
        set((s) => ({ trades: [trade, ...s.trades].slice(0, 20) }));
      } catch { /* ignore */ }
    });

    es.onerror = () => set({ isConnected: false });

    // ── 250 ms flush loop ─────────────────────────────────────────────────
    const flushIntervalId = setInterval(() => {
      const items = get()._pendingQueue.splice(0);
      if (items.length === 0) return;

      set((state) => {
        const next = { ...state.assets };
        let btcPrice: number | null = null;

        for (const upd of items) {
          const prev = next[upd.symbol];
          const previousPrice = prev?.price ?? upd.price;
          const trend: AssetRecord["trend"] =
            upd.price > previousPrice ? "up" :
            upd.price < previousPrice ? "down" : "neutral";

          next[upd.symbol] = { ...upd, previousPrice, trend };
          if (upd.symbol === "BTC") btcPrice = upd.price;
        }

        // Update current (latest) BTC candle
        if (btcPrice !== null && state.candles.length > 0) {
          const candles = [...state.candles];
          const last = { ...candles[candles.length - 1] };
          last.close  = btcPrice;
          last.high   = Math.max(last.high, btcPrice);
          last.low    = Math.min(last.low, btcPrice);
          last.volume += Math.round(Math.random() * 8_000);
          candles[candles.length - 1] = last;
          return { assets: next, candles };
        }

        return { assets: next };
      });
    }, 250);

    // ── New candle every 60 s ─────────────────────────────────────────────
    const candleTickId = setInterval(() => {
      set((s) => {
        if (s.candles.length === 0) return {};
        const lastClose = s.candles[s.candles.length - 1].close;
        const newCandle: Candle = {
          time: Date.now(), open: lastClose,
          high: lastClose,  low: lastClose,
          close: lastClose, volume: 0,
        };
        return { candles: [...s.candles.slice(-99), newCandle] };
      });
    }, 60_000);

    set({ _eventSource: es, _flushIntervalId: flushIntervalId, _candleTickId: candleTickId });
  },

  // ── disconnect ───────────────────────────────────────────────────────────
  disconnect() {
    const { _eventSource, _flushIntervalId, _candleTickId } = get();
    if (_flushIntervalId) clearInterval(_flushIntervalId);
    if (_candleTickId)    clearInterval(_candleTickId);
    if (_eventSource)     _eventSource.close();
    set({
      _eventSource: null, _flushIntervalId: null,
      _candleTickId: null, isConnected: false, _pendingQueue: [],
    });
  },

  setPortfolio(p) { set({ portfolio: p }); },
}));
