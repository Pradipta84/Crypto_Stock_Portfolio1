"use client";

import { useEffect, useRef, useMemo, useCallback } from "react";
import type { Candle } from "@/types/market";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function calcMA(candles: Candle[], period: number): (number | null)[] {
  return candles.map((_, i) => {
    if (i < period - 1) return null;
    return candles.slice(i - period + 1, i + 1).reduce((s, c) => s + c.close, 0) / period;
  });
}

function calcRSI(candles: Candle[], period = 14): (number | null)[] {
  return candles.map((_, i) => {
    if (i < period) return null;
    let gains = 0, losses = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - candles[j - 1].close;
      if (diff > 0) gains += diff; else losses -= diff;
    }
    const rs = losses === 0 ? 100 : gains / losses;
    return parseFloat((100 - 100 / (1 + rs)).toFixed(2));
  });
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface Props {
  candles: Candle[];
  currentPrice: number;
  symbol?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function CandlestickChart({
  candles,
  currentPrice,
  symbol = "BTC/USD",
}: Props) {
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const ma10 = useMemo(() => calcMA(candles, 10),  [candles]);
  const ma23 = useMemo(() => calcMA(candles, 23),  [candles]);
  const rsi  = useMemo(() => calcRSI(candles, 14), [candles]);

  const draw = useCallback(() => {
    const canvas    = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || candles.length === 0) return;

    const dpr   = window.devicePixelRatio || 1;
    const W     = container.clientWidth;
    const H     = container.clientHeight;
    canvas.width  = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width  = `${W}px`;
    canvas.style.height = `${H}px`;

    const maybeCtx = canvas.getContext("2d");
    if (!maybeCtx) return;
    const ctx: CanvasRenderingContext2D = maybeCtx;
    ctx.scale(dpr, dpr);

    // Layout splits
    const PAD_L  = 8;
    const PAD_R  = 68;
    const PAD_T  = 14;
    const chartW = W - PAD_L - PAD_R;

    const PRICE_H = H * 0.58;
    const RSI_H   = H * 0.20;
    const VOL_H   = H * 0.17;
    const GAP     = H * 0.025;

    const priceY = PAD_T;
    const rsiY   = priceY + PRICE_H + GAP;
    const volY   = rsiY + RSI_H + GAP;

    // ---------- Background ----------
    ctx.fillStyle = "#060b14";
    ctx.fillRect(0, 0, W, H);

    // ---------- Grid helper ----------
    function hGrid(y: number, h: number, lines: number, color = "#0e1e35") {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.5;
      for (let i = 0; i <= lines; i++) {
        const ly = y + (i / lines) * h;
        ctx.beginPath();
        ctx.moveTo(PAD_L, ly);
        ctx.lineTo(PAD_L + chartW, ly);
        ctx.stroke();
      }
    }

    const clamp = (v: number, mn: number, mx: number) =>
      Math.max(mn, Math.min(mx, v));

    // ── PRICE CHART ──────────────────────────────────────────────────────
    hGrid(priceY, PRICE_H, 5);

    const allPrices = candles.flatMap((c) => [c.high, c.low]);
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const pad    = (rawMax - rawMin) * 0.12;
    const pMin   = rawMin - pad;
    const pMax   = rawMax + pad;

    const toPrice = (p: number) =>
      clamp(priceY + (1 - (p - pMin) / (pMax - pMin)) * PRICE_H, priceY, priceY + PRICE_H);

    const candleW = chartW / candles.length;
    const bodyW   = Math.max(1, candleW * 0.62);

    // Candle bodies & wicks
    candles.forEach((c, i) => {
      const cx    = PAD_L + i * candleW + candleW / 2;
      const isUp  = c.close >= c.open;
      const color = isUp ? "#00e676" : "#ff3d57";

      // Wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, toPrice(c.high));
      ctx.lineTo(cx, toPrice(c.low));
      ctx.stroke();

      // Body
      const bTop = toPrice(Math.max(c.open, c.close));
      const bBot = toPrice(Math.min(c.open, c.close));
      const bH   = Math.max(1, bBot - bTop);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = color;
      ctx.fillRect(cx - bodyW / 2, bTop, bodyW, bH);
      ctx.globalAlpha = 1;
    });

    // MA10 — amber
    ctx.beginPath();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.3;
    let s10 = false;
    ma10.forEach((v, i) => {
      if (v === null) return;
      const x = PAD_L + i * candleW + candleW / 2;
      const y = toPrice(v);
      s10 ? ctx.lineTo(x, y) : (ctx.moveTo(x, y), (s10 = true));
    });
    ctx.stroke();

    // MA23 — blue
    ctx.beginPath();
    ctx.strokeStyle = "#60a5fa";
    ctx.lineWidth = 1.3;
    let s23 = false;
    ma23.forEach((v, i) => {
      if (v === null) return;
      const x = PAD_L + i * candleW + candleW / 2;
      const y = toPrice(v);
      s23 ? ctx.lineTo(x, y) : (ctx.moveTo(x, y), (s23 = true));
    });
    ctx.stroke();

    // Price Y-axis labels
    ctx.fillStyle = "#3d5268";
    ctx.font = `${10 * Math.min(dpr, 1.5)}px JetBrains Mono, monospace`;
    ctx.textAlign = "left";
    for (let i = 0; i <= 5; i++) {
      const p = pMin + (i / 5) * (pMax - pMin);
      const y = toPrice(p);
      ctx.fillText(p >= 100 ? p.toFixed(0) : p.toFixed(2), PAD_L + chartW + 4, y + 3);
    }

    // Current price dashed line + tag
    const lastC  = candles[candles.length - 1];
    const lastY  = toPrice(lastC.close);
    const priceUp = lastC.close >= lastC.open;
    const tagCol  = priceUp ? "#00e676" : "#ff3d57";

    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = tagCol;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(PAD_L, lastY);
    ctx.lineTo(PAD_L + chartW + 2, lastY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tag box
    ctx.fillStyle = tagCol;
    ctx.fillRect(PAD_L + chartW + 2, lastY - 10, PAD_R - 4, 20);
    ctx.fillStyle = "#000";
    ctx.font = `bold 10px JetBrains Mono, monospace`;
    ctx.textAlign = "center";
    ctx.fillText(
      lastC.close >= 100 ? lastC.close.toFixed(0) : lastC.close.toFixed(3),
      PAD_L + chartW + 2 + (PAD_R - 4) / 2,
      lastY + 4
    );
    ctx.textAlign = "left";

    // ── RSI PANEL ────────────────────────────────────────────────────────
    // Divider
    ctx.strokeStyle = "#0e1e35";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_L, rsiY - GAP / 2);
    ctx.lineTo(PAD_L + chartW, rsiY - GAP / 2);
    ctx.stroke();

    hGrid(rsiY, RSI_H, 2, "#0a1828");

    const toRSI = (v: number) =>
      clamp(rsiY + (1 - (v - 0) / 100) * RSI_H, rsiY, rsiY + RSI_H);

    // OB / OS lines
    [[70, "rgba(255,61,87,0.25)"], [30, "rgba(0,230,118,0.25)"]].forEach(([lv, col]) => {
      const ly = toRSI(lv as number);
      ctx.strokeStyle = col as string;
      ctx.lineWidth = 0.8;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(PAD_L, ly); ctx.lineTo(PAD_L + chartW, ly);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // RSI line
    ctx.beginPath();
    ctx.strokeStyle = "#a78bfa";
    ctx.lineWidth = 1.5;
    let rsiS = false;
    rsi.forEach((v, i) => {
      if (v === null) return;
      const x = PAD_L + i * candleW + candleW / 2;
      const y = toRSI(v);
      rsiS ? ctx.lineTo(x, y) : (ctx.moveTo(x, y), (rsiS = true));
    });
    ctx.stroke();

    const lastRSI = rsi.filter((v) => v !== null).pop();
    ctx.fillStyle = "#4a5568";
    ctx.font = "9px JetBrains Mono, monospace";
    ctx.fillText(`RSI(14)  ${lastRSI?.toFixed(1) ?? "—"}`, PAD_L + 4, rsiY + 11);

    // ── VOLUME PANEL ─────────────────────────────────────────────────────
    hGrid(volY, VOL_H, 2, "#0a1828");

    const maxVol = Math.max(...candles.map((c) => c.volume));

    candles.forEach((c, i) => {
      const x  = PAD_L + i * candleW;
      const bH = (c.volume / maxVol) * (VOL_H * 0.92);
      ctx.fillStyle = c.close >= c.open
        ? "rgba(0,230,118,0.45)"
        : "rgba(255,61,87,0.45)";
      ctx.fillRect(x + 1, volY + VOL_H - bH, candleW - 2, bH);
    });

    const lastVol = candles[candles.length - 1].volume;
    const volStr  = lastVol >= 1_000_000
      ? `${(lastVol / 1_000_000).toFixed(2)}M`
      : `${(lastVol / 1_000).toFixed(0)}K`;
    ctx.fillStyle = "#4a5568";
    ctx.font = "9px JetBrains Mono, monospace";
    ctx.fillText(`Volume  ${volStr}`, PAD_L + 4, volY + 11);
  }, [candles, ma10, ma23, rsi]);

  // Redraw on data change
  useEffect(() => { draw(); }, [draw]);

  // Redraw on resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(container);
    return () => ro.disconnect();
  }, [draw]);

  return (
    <div className="chart-wrap" ref={containerRef}>
      {/* Chart header */}
      <div className="chart-header">
        <div className="chart-pair-info">
          <span className="chart-dot" />
          <span className="chart-pair-name">{symbol}</span>
          <span className="chart-interval">1m</span>
          <span className="chart-indicator-badge">Indicator ↕</span>
        </div>
        <div className="chart-price-display">
          ${currentPrice.toLocaleString("en-US", {
            minimumFractionDigits: currentPrice < 10 ? 4 : 2,
            maximumFractionDigits: currentPrice < 10 ? 4 : 2,
          })}
        </div>
        <div className="chart-time-tabs">
          {["1m","5m","15m","1H","4H","1D","1W"].map((t) => (
            <button key={t} className={`chart-tab${t === "1m" ? " active" : ""}`}>{t}</button>
          ))}
        </div>
      </div>
      <canvas ref={canvasRef} className="chart-canvas" />
    </div>
  );
}
