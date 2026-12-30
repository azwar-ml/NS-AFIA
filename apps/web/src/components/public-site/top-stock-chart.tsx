'use client';

import { useEffect, useRef, useState } from 'react';
import { ColorType, CrosshairMode, createChart, type IChartApi } from 'lightweight-charts';
import type { TopStock } from './top-stocks-data';

/** Reads a colour token from the page so the chart follows the dark or light theme. */
function readToken(style: CSSStyleDeclaration, name: string, fallback: string): string {
  return style.getPropertyValue(name).trim() || fallback;
}

/** The chart library cannot read color-mix(), so a faint colour is built from the hex token. */
function withAlpha(hex: string, alpha: string): string {
  if (/^#[0-9a-f]{6}$/i.test(hex)) return hex + alpha;
  if (/^#[0-9a-f]{3}$/i.test(hex)) return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}${alpha}`;
  return hex;
}

/** Builds the chart in the container. Throws if the library or the data is unusable. */
function drawChart(container: HTMLElement, stock: TopStock, sample: boolean): IChartApi {
  const style = getComputedStyle(container);
  const accent = readToken(style, '--site-accent', '#8ef0aa');
  const muted = readToken(style, '--site-muted', '#a3b4aa');
  const border = readToken(style, '--site-border', withAlpha(muted, '40'));
  const ink = readToken(style, '--site-ink', '#f3f7ec');

  const chart = createChart(container, {
    width: container.clientWidth,
    height: container.clientHeight,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: muted,
      fontSize: 12,
      fontFamily: style.fontFamily,
      attributionLogo: false,
    },
    grid: { vertLines: { visible: false }, horzLines: { color: border } },
    rightPriceScale: { borderVisible: false },
    timeScale: { borderColor: border, fixLeftEdge: true, fixRightEdge: true },
    crosshair: {
      mode: CrosshairMode.Magnet,
      vertLine: { color: muted, labelBackgroundColor: '#0e201b' },
      horzLine: { color: muted, labelBackgroundColor: '#0e201b' },
    },
    // A read-only picture: a finger on the chart must still scroll the page.
    handleScroll: false,
    handleScale: false,
    localization: { locale: 'en-PK' },
    watermark: {
      visible: sample,
      text: 'Sample data',
      color: withAlpha(ink, '24'),
      fontSize: 28,
      fontFamily: style.fontFamily,
    },
  });

  try {
    const series = chart.addLineSeries({
      color: accent,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerRadius: 4,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    });
    series.setData(stock.history.map((point) => ({ time: point.date, value: point.close })));
  } catch (error) {
    chart.remove();
    throw error;
  }
  return chart;
}

/** The large line chart in the stock detail view. Loaded only after a visitor opens a stock. */
export function TopStockChart({ stock, sample = false }: { stock: TopStock; sample?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const hasHistory = stock.history.length > 0;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let chart: IChartApi | undefined;
    // The first report draws the chart, once the dialog has given the container a size. Later ones resize it.
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = container;
      if (width === 0 || height === 0) return;
      try {
        if (chart) chart.resize(width, height);
        else chart = drawChart(container, stock, sample);
        chart.timeScale().fitContent();
      } catch {
        observer.disconnect();
        chart?.remove();
        chart = undefined;
        setFailed(true);
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart?.remove();
    };
  }, [stock, sample]);

  if (!hasHistory) {
    return <p className="top-stocks-chart top-stocks-chart-note">There is no price history to draw for this stock.</p>;
  }
  if (failed) {
    return <p className="top-stocks-chart top-stocks-chart-note" role="alert">The chart did not load.</p>;
  }
  return (
    <div
      ref={containerRef}
      className="top-stocks-chart"
      role="img"
      aria-label={`Line chart of ${sample ? 'sample ' : ''}closing prices for ${stock.symbol}`}
    />
  );
}
