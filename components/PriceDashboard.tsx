/**
 * components/PriceDashboard.tsx — Real-time price table (Client Component).
 *
 * Responsibilities:
 *  • Calls store.connect() once on mount and store.disconnect() on unmount.
 *  • Reads `assets` from Zustand — only re-renders when the 250ms flush
 *    loop updates store state (not on every raw SSE event).
 *  • Renders a semantic <table> with trend indicators and portfolio P&L.
 *  • Uses CSS classes for green/red flash animation (no JS animation libraries).
 */

"use client";

import { useEffect, useMemo } from "react";
import { useMarketStore } from "@/store/useMarketStore";
import type { AssetRecord } from "@/types/market";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatUSD(value: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatVolume(value: number): string {
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  return `$${value.toLocaleString()}`;
}

function formatChange(pct: number): string {
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TrendBadge({ trend }: { trend: AssetRecord["trend"] }) {
  if (trend === "up")
    return (
      <span className="trend-badge trend-up">
        ▲ UP
      </span>
    );
  if (trend === "down")
    return (
      <span className="trend-badge trend-down">
        ▼ DOWN
      </span>
    );
  return <span className="trend-badge trend-neutral">— —</span>;
}

function PnLCell({
  asset,
  portfolio,
}: {
  asset: AssetRecord;
  portfolio: { quantity: number; avgBuyPrice: number } | undefined;
}) {
  if (!portfolio) return <td className="td-cell text-slate-500">—</td>;

  const cost = portfolio.quantity * portfolio.avgBuyPrice;
  const current = portfolio.quantity * asset.price;
  const pnl = current - cost;
  const pnlPct = (pnl / cost) * 100;

  return (
    <td className={`td-cell font-semibold ${pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
      {formatUSD(pnl)}
      <span className="block text-xs font-normal opacity-75">
        {formatChange(pnlPct)}
      </span>
    </td>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function PriceDashboard() {
  const connect = useMarketStore((s) => s.connect);
  const disconnect = useMarketStore((s) => s.disconnect);
  const assets = useMarketStore((s) => s.assets);
  const portfolio = useMarketStore((s) => s.portfolio);
  const isConnected = useMarketStore((s) => s.isConnected);

  // Connect on mount, disconnect on unmount — handles React Strict Mode
  // double-mount because connect() guards against duplicate EventSources.
  useEffect(() => {
    connect();
    return () => disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Derive a stable sorted array for rendering — memoised so object identity
  // is only recalculated when `assets` reference changes (post-flush).
  const rows = useMemo(
    () => Object.values(assets).sort((a, b) => a.symbol.localeCompare(b.symbol)),
    [assets]
  );

  return (
    <section className="dashboard-section">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">
            ⚡ Portfolio Tracker
          </h1>
          <p className="dashboard-subtitle">
            High-frequency real-time prices · batched at 250ms
          </p>
        </div>

        {/* Connection status pill */}
        <div className={`status-pill ${isConnected ? "status-connected" : "status-disconnected"}`}>
          <span className={`status-dot ${isConnected ? "status-dot-connected" : "status-dot-disconnected"}`} />
          {isConnected ? "LIVE" : "Connecting…"}
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────────────────────── */}
      {rows.length === 0 ? (
        <div className="empty-state">
          <div className="spinner" />
          <p>Awaiting first price update…</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="price-table">
            <thead>
              <tr>
                {["Symbol", "Price (USD)", "24h Change", "Volume (24h)", "Trend", "Holdings", "P & L"].map(
                  (col) => (
                    <th key={col} className="th-cell">
                      {col}
                    </th>
                  )
                )}
              </tr>
            </thead>

            <tbody>
              {rows.map((asset) => {
                const holding = portfolio[asset.symbol];

                return (
                  <tr
                    key={asset.symbol}
                    className={`table-row ${
                      asset.trend === "up"
                        ? "row-flash-up"
                        : asset.trend === "down"
                        ? "row-flash-down"
                        : ""
                    }`}
                  >
                    {/* Symbol */}
                    <td className="td-cell">
                      <div className="symbol-cell">
                        <span className="symbol-badge">{asset.symbol}</span>
                      </div>
                    </td>

                    {/* Price */}
                    <td className={`td-cell price-cell font-mono font-bold ${
                      asset.trend === "up" ? "text-emerald-400" : asset.trend === "down" ? "text-rose-400" : "text-slate-100"
                    }`}>
                      {formatUSD(asset.price, asset.price > 100 ? 2 : 4)}
                    </td>

                    {/* 24h Change */}
                    <td className={`td-cell font-mono ${asset.change24h >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {formatChange(asset.change24h)}
                    </td>

                    {/* Volume */}
                    <td className="td-cell text-slate-300 font-mono">
                      {formatVolume(asset.volume)}
                    </td>

                    {/* Trend badge */}
                    <td className="td-cell">
                      <TrendBadge trend={asset.trend} />
                    </td>

                    {/* Holdings qty */}
                    <td className="td-cell text-slate-300">
                      {holding ? (
                        <>
                          <span className="font-semibold">{holding.quantity}</span>
                          <span className="block text-xs text-slate-500">
                            avg {formatUSD(holding.avgBuyPrice)}
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>

                    {/* P&L */}
                    <PnLCell asset={asset} portfolio={holding} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Footer meta ────────────────────────────────────────────────── */}
      <p className="dashboard-footer">
        SSE stream · 500ms server tick · 250ms client flush · {rows.length} assets tracked
      </p>
    </section>
  );
}
