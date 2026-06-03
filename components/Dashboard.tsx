"use client";

import { useEffect, useMemo } from "react";
import { useMarketStore } from "@/store/useMarketStore";
import CandlestickChart from "./CandlestickChart";
import type { AlertColor, AlertItem, LiveTrade, NewsItem } from "@/types/market";

// ---------------------------------------------------------------------------
// Formatters
// ---------------------------------------------------------------------------
function usd(n: number, d = 2) {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD",
    minimumFractionDigits: d, maximumFractionDigits: d,
  }).format(n);
}
function pct(n: number) { return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`; }
function shortUSD(n: number) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return usd(n);
}

// ---------------------------------------------------------------------------
// Sub-component: Donut allocation chart (SVG)
// ---------------------------------------------------------------------------
const WATCHLIST_ALLOC = [
  { symbol: "AAPL",  pct: 48.5, color: "#3b82f6" },
  { symbol: "AMD",   pct: 20.0, color: "#8b5cf6" },
  { symbol: "DOGE",  pct: 19.4, color: "#f97316" },
  { symbol: "GOOGL", pct: 12.1, color: "#14b8a6" },
];

function DonutChart() {
  const r = 42;
  const cx = 55, cy = 55;
  const stroke = 14;
  const circ = 2 * Math.PI * r;
  let cumulative = 0;

  return (
    <svg width={110} height={110} viewBox="0 0 110 110" className="donut-svg">
      <circle cx={cx} cy={cy} r={r} fill="none"
        stroke="#111e34" strokeWidth={stroke} />
      {WATCHLIST_ALLOC.map((item) => {
        const fraction = item.pct / 100;
        const dashArr  = `${fraction * circ} ${circ}`;
        const rotate   = -90 + cumulative * 360;
        cumulative += fraction;
        return (
          <circle key={item.symbol} cx={cx} cy={cy} r={r} fill="none"
            stroke={item.color} strokeWidth={stroke}
            strokeDasharray={dashArr} strokeDashoffset="0"
            style={{ transform: `rotate(${rotate}deg)`, transformOrigin: `${cx}px ${cy}px` }}
          />
        );
      })}
      <text x={cx} y={cy - 4}  textAnchor="middle" fill="#c8d4e8" fontSize={9} fontWeight="600">Portfolio</text>
      <text x={cx} y={cy + 8}  textAnchor="middle" fill="#4a637d" fontSize={8}>Allocation</text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Alert color helpers
// ---------------------------------------------------------------------------
const alertColorMap: Record<AlertColor, { dot: string; bg: string; border: string }> = {
  yellow: { dot: "#fbbf24", bg: "rgba(251,191,36,0.08)",  border: "rgba(251,191,36,0.25)" },
  red:    { dot: "#ff3d57", bg: "rgba(255,61,87,0.1)",    border: "rgba(255,61,87,0.25)"  },
  blue:   { dot: "#60a5fa", bg: "rgba(96,165,250,0.08)",  border: "rgba(96,165,250,0.25)" },
  purple: { dot: "#a78bfa", bg: "rgba(167,139,250,0.08)", border: "rgba(167,139,250,0.2)" },
};

function AlertCard({ alert }: { alert: AlertItem }) {
  const c = alertColorMap[alert.color];
  const isTriggered = alert.status === "triggered";
  return (
    <div className="alert-card" style={{ background: c.bg, borderColor: c.border }}>
      <div className="alert-left">
        <span className="alert-dot" style={{ background: c.dot,
          boxShadow: isTriggered ? "none" : `0 0 6px ${c.dot}` }} />
        <div>
          <div className="alert-label">{alert.label}</div>
          {isTriggered ? (
            <div className="alert-meta">
              <span className="alert-triggered-badge">TRIGGERED</span>
              <span className="alert-time">{alert.triggeredAt}</span>
            </div>
          ) : (
            <div className="alert-meta">
              <span className="alert-active-text">Active</span>
              <span className="alert-time">{alert.triggeredAt}</span>
            </div>
          )}
        </div>
      </div>
      {alert.pnl && (
        <span className="alert-pnl">${alert.pnl.toLocaleString()}</span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Live trade row
// ---------------------------------------------------------------------------
function TradeRow({ trade }: { trade: LiveTrade }) {
  const isBuy = trade.side === "buy";
  return (
    <div className="trade-row">
      <span className="trade-pair">{trade.pair}</span>
      <span className={`trade-change ${isBuy ? "up" : "down"}`}>
        {isBuy ? "+" : "−"}${trade.price >= 100
          ? trade.price.toFixed(0)
          : trade.price.toFixed(3)}
      </span>
      <span className="trade-value">{usd(trade.value)}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: News row
// ---------------------------------------------------------------------------
function NewsRow({ item }: { item: NewsItem }) {
  return (
    <div className="news-row">
      <span className="news-dot" />
      <div className="news-content">
        <div className="news-headline">{item.headline}</div>
        <div className="news-meta">{item.source} · {item.ago}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Dashboard
// ---------------------------------------------------------------------------
const PORTFOLIO_SYMBOLS = ["BTC", "ETH", "NVDA", "TSLA", "SOL"];
const WATCHLIST_SYMBOLS = ["AAPL", "AMD", "DOGE", "GOOGL"];

const SYMBOL_ICONS: Record<string, string> = {
  BTC: "₿", ETH: "Ξ", NVDA: "N", TSLA: "T", SOL: "◎",
  AAPL: "🍎", AMD: "⚡", DOGE: "Ð", GOOGL: "G",
};
const SYMBOL_COLORS: Record<string, string> = {
  BTC: "#f7931a", ETH: "#627eea", NVDA: "#76b900",
  TSLA: "#e82127", SOL: "#9945ff",
  AAPL: "#555", AMD: "#ed1c24", DOGE: "#c2a633", GOOGL: "#4285f4",
};

export default function Dashboard() {
  const connect      = useMarketStore((s) => s.connect);
  const disconnect   = useMarketStore((s) => s.disconnect);
  const assets       = useMarketStore((s) => s.assets);
  const portfolio    = useMarketStore((s) => s.portfolio);
  const isConnected  = useMarketStore((s) => s.isConnected);
  const candles      = useMarketStore((s) => s.candles);
  const trades       = useMarketStore((s) => s.trades);
  const alerts       = useMarketStore((s) => s.alerts);
  const news         = useMarketStore((s) => s.news);
  const cashBalance  = useMarketStore((s) => s.cashBalance);

  useEffect(() => { connect(); return () => disconnect(); }, []);

  // Portfolio totals
  const { totalValue, totalCost, totalGain, gainPct } = useMemo(() => {
    let tv = 0, tc = 0;
    for (const [sym, holding] of Object.entries(portfolio)) {
      const price = assets[sym]?.price ?? holding.avgBuyPrice;
      tv += holding.quantity * price;
      tc += holding.quantity * holding.avgBuyPrice;
    }
    const gain    = tv - tc;
    const gainPct = tc > 0 ? (gain / tc) * 100 : 0;
    return { totalValue: tv, totalCost: tc, totalGain: gain, gainPct };
  }, [assets, portfolio]);

  const btcPrice = assets["BTC"]?.price ?? 67_500;
  const activeAlertsCount = alerts.filter((a) => a.status === "active").length;

  return (
    <div className="db-root">
      {/* ══ TOP BAR ══════════════════════════════════════════════════════════ */}
      <header className="db-topbar">
        <div className="db-logo">
          <span className="db-logo-icon">⚡</span>
          <span className="db-logo-text">Portfolio<span>Tracker</span></span>
        </div>

        <div className="db-topbar-center">
          <div className="db-search">
            <span className="search-icon">🔍</span>
            <input placeholder="Search asset, symbol…" className="search-input" />
          </div>
          <nav className="db-nav">
            <button className="db-nav-btn active">📊 Dashboard</button>
            <button className="db-nav-btn">⚙ Activating</button>
          </nav>
        </div>

        <div className="db-topbar-right">
          <button className="icon-btn">🔔<span className="notif-badge">3</span></button>
          <div className="avatar">P</div>
        </div>
      </header>

      {/* ══ MAIN GRID ════════════════════════════════════════════════════════ */}
      <div className="db-grid">

        {/* ── LEFT PANEL ─────────────────────────────────────────────────── */}
        <aside className="db-left">

          {/* MY PORTFOLIO */}
          <div className="panel portfolio-panel">
            <div className="panel-hdr">
              <span className="panel-title">MY PORTFOLIO</span>
              <div className="hdr-actions">
                <div className="portfolio-tabs">
                  {["All","Market","Month","Bonus"].map((t, i) => (
                    <button key={t} className={`ptab${i === 0 ? " active" : ""}`}>{t}</button>
                  ))}
                </div>
                <button className="more-btn">···</button>
              </div>
            </div>

            <div className="portfolio-col-hdr">
              <span>Asset</span><span>Qty</span>
              <span>Current Value</span><span>24h</span>
            </div>

            <div className="portfolio-rows">
              {PORTFOLIO_SYMBOLS.map((sym) => {
                const holding = portfolio[sym];
                const asset   = assets[sym];
                if (!holding) return null;
                const price      = asset?.price ?? holding.avgBuyPrice;
                const value      = holding.quantity * price;
                const ch         = asset?.change24h ?? 0;
                const trend      = asset?.trend ?? "neutral";
                return (
                  <div key={sym} className={`portfolio-row flash-${trend}`}>
                    <div className="asset-id">
                      <div className="asset-icon" style={{ background: SYMBOL_COLORS[sym] + "22", color: SYMBOL_COLORS[sym] }}>
                        {SYMBOL_ICONS[sym]}
                      </div>
                      <span className="asset-sym">{sym}</span>
                    </div>
                    <span className="asset-qty">{holding.quantity.toLocaleString()}</span>
                    <span className="asset-val">{usd(value)}</span>
                    <span className={`asset-ch ${ch >= 0 ? "up" : "down"}`}>{pct(ch)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* WATCHLIST */}
          <div className="panel watchlist-panel">
            <div className="panel-hdr">
              <span className="panel-title">WATCHLIST</span>
              <button className="more-btn">···</button>
            </div>
            <div className="watchlist-inner">
              <div className="watchlist-rows">
                <div className="wl-col-hdr">
                  <span>Ticker</span><span>Live</span>
                </div>
                {WATCHLIST_SYMBOLS.map((sym, i) => {
                  const asset = assets[sym];
                  const price = asset?.price;
                  const ch    = asset?.change24h ?? 0;
                  const alloc = WATCHLIST_ALLOC[i];
                  return (
                    <div key={sym} className="wl-row">
                      <div className="wl-left">
                        <span className="wl-dot" style={{ background: alloc.color }} />
                        <div className="asset-icon sm" style={{ background: SYMBOL_COLORS[sym] + "22", color: SYMBOL_COLORS[sym] }}>
                          {SYMBOL_ICONS[sym]}
                        </div>
                        <span className="wl-sym">{sym}</span>
                      </div>
                      <span className={`wl-price ${ch >= 0 ? "up" : "down"}`}>
                        {price
                          ? price < 1
                            ? `$${price.toFixed(4)}`
                            : usd(price)
                          : "—"}
                      </span>
                    </div>
                  );
                })}
                <div className="wl-alloc-legend">
                  {WATCHLIST_ALLOC.map((a) => (
                    <span key={a.symbol} className="legend-item">
                      <span className="legend-dot" style={{ background: a.color }} />
                      {a.pct}%
                    </span>
                  ))}
                </div>
              </div>
              <DonutChart />
            </div>
          </div>
        </aside>

        {/* ── CENTER PANEL ───────────────────────────────────────────────── */}
        <main className="db-center">

          {/* STATS BAR */}
          <div className="stats-bar">
            <div className="stat-card main">
              <div className="stat-label">TOTAL PORTFOLIO VALUE</div>
              <div className="stat-value main-value">
                {usd(totalValue)}
              </div>
              <div className="stat-sub">
                <span className={totalGain >= 0 ? "up" : "down"}>{pct(gainPct)}</span>
                <span className="stat-sep">·</span>
                <span className={totalGain >= 0 ? "up" : "down"}>{usd(Math.abs(totalGain))} Gain</span>
                <span className="stat-label-tiny">Day</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">CASH BALANCE</div>
              <div className="stat-value">{usd(cashBalance)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">ACTIVE ALERTS</div>
              <div className="stat-value alerts-val">
                {activeAlertsCount} <span>Active</span>
              </div>
            </div>
            <div className={`conn-pill ${isConnected ? "live" : "connecting"}`}>
              <span className={`conn-dot ${isConnected ? "live" : "connecting"}`} />
              {isConnected ? "LIVE" : "CONNECTING…"}
            </div>
          </div>

          {/* CHART */}
          <div className="panel chart-panel">
            <CandlestickChart
              candles={candles}
              currentPrice={btcPrice}
              symbol="BTC/USD"
            />
          </div>
        </main>

        {/* ── RIGHT PANEL ────────────────────────────────────────────────── */}
        <aside className="db-right">

          {/* ALERTS */}
          <div className="panel alerts-panel">
            <div className="panel-hdr">
              <span className="panel-title">ALERTS PANEL</span>
              <button className="more-btn">···</button>
            </div>
            <div className="alerts-list">
              {alerts.map((a) => <AlertCard key={a.id} alert={a} />)}
            </div>
          </div>

          {/* LIVE TRADES */}
          <div className="panel trades-panel">
            <div className="panel-hdr">
              <span className="panel-title">LIVE TRADES</span>
              <span className="trades-count">+{trades.length}</span>
            </div>
            {trades.length === 0 ? (
              <div className="panel-empty">Awaiting trades…</div>
            ) : (
              <div className="trades-list">
                {trades.slice(0, 10).map((t) => <TradeRow key={t.id} trade={t} />)}
              </div>
            )}
          </div>

          {/* MARKET NEWS */}
          <div className="panel news-panel">
            <div className="panel-hdr">
              <span className="panel-title">MARKET NEWS</span>
              <button className="more-btn">···</button>
            </div>
            <div className="news-list">
              {news.map((n) => <NewsRow key={n.id} item={n} />)}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
