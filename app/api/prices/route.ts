/**
 * app/api/prices/route.ts — Server-Sent Events (SSE) price + trade stream.
 *
 * Emits two event types:
 *   • (default message)  price update  — every 500 ms for all 9 symbols
 *   • event: trade       live trade    — random trade every 1.5-3 s
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextRequest } from "next/server";
import type { PriceUpdate, LiveTrade } from "@/types/market";

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------
const SEED_PRICES: Record<string, number> = {
  BTC:  67_500,
  ETH:   3_600,
  NVDA:  1_185,
  TSLA:    246.3,
  SOL:     165.0,
  AAPL:    213.5,
  AMD:     160.8,
  DOGE:      0.1651,
  GOOGL:   175.4,
};

const change24h: Record<string, number> = {
  BTC:  1.1,  ETH:  0.95, NVDA:  2.1,
  TSLA: -0.6, SOL:  2.2,  AAPL:  0.8,
  AMD:  1.2,  DOGE: 5.5,  GOOGL: -0.4,
};

const BASE_VOLUME: Record<string, number> = {
  BTC:  28_000_000_000, ETH:  12_000_000_000,
  NVDA:  8_000_000_000, TSLA:  5_000_000_000,
  SOL:   3_500_000_000, AAPL:  5_000_000_000,
  AMD:   3_000_000_000, DOGE:  2_000_000_000,
  GOOGL: 4_000_000_000,
};

const VOLATILITY: Record<string, number> = {
  BTC:  0.003, ETH:  0.004, NVDA: 0.005,
  TSLA: 0.006, SOL:  0.005, AAPL: 0.002,
  AMD:  0.004, DOGE: 0.008, GOOGL: 0.002,
};

const TRADE_PAIRS = ["BTC/USD", "ETH/USD", "NVDA/USD", "SOL/USD", "TSLA/USD", "AMD/USD"];

function nextPrice(symbol: string, current: number): number {
  const v = VOLATILITY[symbol] ?? 0.003;
  const delta = current * v * (Math.random() * 2 - 1);
  const decimals = current < 1 ? 4 : current < 100 ? 2 : 2;
  return parseFloat((current + delta).toFixed(decimals));
}

let tradeCounter = 0;

// ---------------------------------------------------------------------------
// GET — SSE stream
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest): Promise<Response> {
  const symbols = Object.keys(SEED_PRICES);
  const prices: Record<string, number> = { ...SEED_PRICES };

  const stream = new ReadableStream({
    start(controller) {
      const enqueue = (data: string): void => {
        try { controller.enqueue(new TextEncoder().encode(data)); } catch { /* closed */ }
      };

      enqueue(": connected\n\n");

      // ── Price tick every 500 ms ──────────────────────────────────
      const priceInterval = setInterval(() => {
        for (const symbol of symbols) {
          prices[symbol] = nextPrice(symbol, prices[symbol]);
          change24h[symbol] = parseFloat(
            (change24h[symbol] + (Math.random() * 0.04 - 0.02)).toFixed(2)
          );

          const update: PriceUpdate = {
            symbol,
            price: prices[symbol],
            change24h: change24h[symbol],
            volume: Math.round(BASE_VOLUME[symbol] * (1 + (Math.random() * 0.04 - 0.02))),
            timestamp: Date.now(),
          };

          enqueue(`data: ${JSON.stringify(update)}\n\n`);
        }
      }, 500);

      // ── Trade event every 1.5–3 s ────────────────────────────────
      const scheduleNextTrade = () => {
        const delay = 1500 + Math.random() * 1500;
        const timer = setTimeout(() => {
          const pair = TRADE_PAIRS[Math.floor(Math.random() * TRADE_PAIRS.length)];
          const sym = pair.split("/")[0];
          const price = prices[sym] ?? 1;
          const side: LiveTrade["side"] = Math.random() > 0.5 ? "buy" : "sell";
          const qty = parseFloat((Math.random() * 3 + 0.01).toFixed(4));
          const value = parseFloat((price * qty).toFixed(2));
          const change = parseFloat((change24h[sym] ?? 0).toFixed(2));

          const trade: LiveTrade = {
            id: `t${++tradeCounter}`,
            pair,
            side,
            price,
            value,
            change,
          };

          enqueue(`event: trade\ndata: ${JSON.stringify(trade)}\n\n`);
          scheduleNextTrade(); // schedule next
        }, delay);

        req.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
      };

      scheduleNextTrade();

      // ── Clean up on disconnect ───────────────────────────────────
      req.signal.addEventListener("abort", () => {
        clearInterval(priceInterval);
        try { controller.close(); } catch { /* ok */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type":     "text/event-stream",
      "Cache-Control":    "no-cache, no-transform",
      "Connection":       "keep-alive",
      "X-Accel-Buffering":"no",
    },
  });
}
